import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import { wireFrontendClient } from "../../../support/frontend-harness";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let lib: typeof import("../../../../frontend/src/lib/mer/documents.js");
const state: { docId?: string; workflowId?: string } = {};

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	wireFrontendClient(api, owner);
	lib = await import("../../../../frontend/src/lib/mer/documents.js");
});

after(async () => {
	await api.close();
});

test("document CRUD + versions through frontend client", async () => {
	assert.equal(lib.docOrgId(), tenant);
	const doc = await lib.createDocument(tenant, {
		title: "FE Contract",
		documentType: "contract",
		content: "Total 9.000.000 VND",
		sourceType: "order",
		sourceId: "ord-1",
	});
	state.docId = doc.id;
	assert.equal(doc.status, "draft");
	const got = await lib.getDocument(tenant, doc.id);
	assert.equal(got.title, "FE Contract");
	const page = await lib.listDocuments(
		tenant,
		{ documentType: "contract", status: "draft" },
		1,
		10,
	);
	assert.ok(page.items.some((d) => d.id === doc.id));
	const v2 = await lib.addVersion(tenant, doc.id, { content: "Total 10.000.000 VND" });
	assert.equal(v2.version, 2);
	const versions = await lib.listVersions(tenant, doc.id);
	assert.equal(versions.length, 2);
	assert.match(versions[1]!.contentHash, /^[0-9a-f]{64}$/);
	await assert.rejects(
		() => lib.getDocument(tenant, randomUUID()),
		(err: any) => err.status === 404,
	);
	await assert.rejects(
		() =>
			lib.createDocument(tenant, {
				title: "",
				documentType: "x",
				content: "y",
			}),
		(err: any) => err.status >= 400 && err.status < 500,
	);
});

test("approval workflow, inbox, one-tap, signatures through frontend client", async () => {
	const docId = state.docId!;
	const workflow = await lib.startApproval(tenant, docId, [
		{ approverId: owner.accountId },
	]);
	state.workflowId = workflow.id;
	assert.equal(workflow.status, "in-progress");
	const workflows = await lib.listWorkflows(tenant, { documentId: docId });
	assert.equal(workflows.length, 1);
	const got = await lib.getWorkflow(tenant, workflow.id);
	assert.equal(got.currentStep, 1);

	const inbox = await lib.getApprovalInbox(tenant);
	assert.equal(inbox.approverId, owner.accountId);
	assert.ok(inbox.items.some((i) => i.workflowId === workflow.id));
	assert.ok(inbox.pendingCount >= 1);

	const decided = await lib.decideOneTap(tenant, workflow.id, {
		decision: "approved",
		note: "ok",
	});
	assert.equal(decided.status, "approved");
	const signatures = await lib.listSignatures(tenant, docId);
	assert.equal(signatures.length, 1);
	assert.equal(signatures[0]!.signerId, owner.accountId);

	// decideWorkflow on a fresh document (rejection path).
	const doc2 = await lib.createDocument(tenant, {
		title: "FE Reject",
		documentType: "memo",
		content: "please reject",
	});
	const wf2 = await lib.startApproval(tenant, doc2.id, [{ role: "manager" }]);
	const rejected = await lib.decideWorkflow(tenant, wf2.id, {
		decision: "rejected",
	});
	assert.equal(rejected.status, "rejected");
});

test("bulk signing + OCR queues through frontend client (provider seams)", async () => {
	const batch = await lib.requestBulkSigning(tenant, {
		documentIds: [state.docId!],
		provider: "remote-ca",
	});
	assert.equal(batch.status, "awaiting-provider");
	assert.equal(batch.items[0]!.documentId, state.docId);
	const batches = await lib.listSigningBatches(tenant);
	assert.ok(batches.some((b) => b.id === batch.id));

	const job = await lib.requestOcr(tenant, {
		documentType: "invoice",
		imageRef: "s3://img/fe.png",
	});
	assert.equal(job.status, "awaiting-provider");
	const jobs = await lib.listOcrJobs(tenant);
	assert.ok(jobs.some((j) => j.id === job.id));
	await assert.rejects(
		() => lib.requestOcr(tenant, { documentType: "", imageRef: "" }),
		(err: any) => err.status >= 400 && err.status < 500,
	);
});
