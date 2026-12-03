import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { OutboxStore } from "../../packages/backend-platform/src/events/outbox";
import { DocumentsApprovalsService } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals.service";
import { InMemoryDocumentsApprovalsStore } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/application/documents-approvals-store";
import { hashContent } from "../../packages/backend-modules/src/groups/operations/modules/documents-approvals/domain/documents-approvals";

const TENANT_A = "11111111-1111-4111-8111-111111111111";
const TENANT_B = "22222222-2222-4222-8222-222222222222";

function throwsCode(fn: () => unknown, code: string) {
    assert.throws(
        fn,
        (error: unknown) => error instanceof ApiError && error.code === code,
    );
}

function makeStack() {
    const audit = new AuditStore();
    const outbox = new OutboxStore();
    const documents = new DocumentsApprovalsService(
        new InMemoryDocumentsApprovalsStore(),
        { audit, outbox },
    );
    return { audit, outbox, documents };
}

function makeDocument(s: ReturnType<typeof makeStack>, title = "PO approval") {
    return s.documents.createDocument(TENANT_A, {
        title,
        documentType: "purchase-order-approval",
        sourceType: "purchase-order",
        sourceId: "PO-0001",
        content: "Approve PO-0001 for 100 units",
    });
}

test("documents: two-step approval completes in order and records a signature over the content hash", () => {
    const s = makeStack();
    const document = makeDocument(s);
    const versions = s.documents.listVersions(TENANT_A, document.id);
    assert.equal(versions.length, 1);
    assert.equal(
        versions[0]!.contentHash,
        hashContent("Approve PO-0001 for 100 units"),
    );

    const workflow = s.documents.startApproval(TENANT_A, document.id, {
        steps: [{ approverId: "lead-1" }, { approverId: "director-1" }],
    });
    assert.equal(
        s.documents.getDocument(TENANT_A, document.id).status,
        "in-approval",
    );

    // Only the named approver of the current step may decide it.
    throwsCode(
        () =>
            s.documents.decide(
                TENANT_A,
                workflow.id,
                { decision: "approved" },
                { actorId: "director-1" },
            ),
        "NOT_STEP_APPROVER",
    );

    const afterStep1 = s.documents.decide(
        TENANT_A,
        workflow.id,
        { decision: "approved" },
        { actorId: "lead-1" },
    );
    assert.equal(afterStep1.status, "in-progress");
    assert.equal(afterStep1.currentStep, 2);
    assert.equal(
        s.documents.listSignatures(TENANT_A, document.id).length,
        0,
        "no signature before the final step",
    );

    const finished = s.documents.decide(
        TENANT_A,
        workflow.id,
        { decision: "approved" },
        { actorId: "director-1" },
    );
    assert.equal(finished.status, "approved");
    assert.equal(
        s.documents.getDocument(TENANT_A, document.id).status,
        "approved",
    );

    // The signature record binds the final approver to the approved content.
    const signatures = s.documents.listSignatures(TENANT_A, document.id);
    assert.equal(signatures.length, 1);
    assert.equal(signatures[0]!.signerId, "director-1");
    assert.equal(signatures[0]!.algorithm, "SHA-256");
    assert.equal(signatures[0]!.contentHash, versions[0]!.contentHash);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "dms.approval-approved" }).length,
        1,
    );

    // A finished workflow cannot be decided again.
    throwsCode(
        () =>
            s.documents.decide(
                TENANT_A,
                workflow.id,
                { decision: "approved" },
                { actorId: "director-1" },
            ),
        "APPROVAL_ALREADY_DECIDED",
    );
});

test("documents: a rejection at step 2 stops the workflow and rejects the document", () => {
    const s = makeStack();
    const document = makeDocument(s, "Contract approval");
    const workflow = s.documents.startApproval(TENANT_A, document.id, {
        steps: [{ approverId: "lead-1" }, { approverId: "director-1" }],
    });
    s.documents.decide(
        TENANT_A,
        workflow.id,
        { decision: "approved" },
        { actorId: "lead-1" },
    );
    const rejected = s.documents.decide(
        TENANT_A,
        workflow.id,
        { decision: "rejected", note: "Price above budget" },
        { actorId: "director-1" },
    );
    assert.equal(rejected.status, "rejected");
    assert.equal(
        s.documents.getDocument(TENANT_A, document.id).status,
        "rejected",
    );
    assert.equal(s.documents.listSignatures(TENANT_A, document.id).length, 0);
    assert.equal(
        s.outbox.list(TENANT_A, { type: "dms.approval-rejected" }).length,
        1,
    );
});

test("documents: versions freeze while approval runs and tenants are isolated", () => {
    const s = makeStack();
    const document = makeDocument(s, "Policy draft");
    const v2 = s.documents.addVersion(TENANT_A, document.id, {
        content: "second draft",
    });
    assert.equal(v2.version, 2);
    s.documents.startApproval(TENANT_A, document.id, {
        steps: [{ role: "manager" }],
    });
    throwsCode(
        () =>
            s.documents.addVersion(TENANT_A, document.id, {
                content: "third draft",
            }),
        "DOCUMENT_IN_APPROVAL",
    );
    throwsCode(
        () => s.documents.getDocument(TENANT_B, document.id),
        "DOCUMENT_NOT_FOUND",
    );
    assert.equal(s.documents.listDocuments(TENANT_B).total, 0);
});
