import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type TestActor,
	type TestApi,
} from "../../../support/api-harness";
import {
	assertEnvelope,
	runRouteMatrix,
} from "../../../support/route-matrix";

let api: TestApi;
let tenant: string;
let owner: TestActor;
let staff: TestActor;
let otherOwner: TestActor;
let approver: TestActor;
const base = () => `/orgs/${tenant}/documents`;
const libDoc: { id?: string; approvedId?: string } = {};

async function createDocument(title: string, content = "Amount 5.000.000 VND due 31/12/2026") {
	const res = await api.request("POST", base(), {
		token: owner.token,
		body: { title, documentType: "contract", content, actorId: "spoofed" },
	});
	assert.equal(res.status, 201, JSON.stringify(res.body));
	return res.body.data;
}

before(async () => {
	api = await bootTestApi();
	tenant = api.newTenant();
	owner = await api.createActor(tenant, "owner");
	staff = await api.createActor(tenant, "staff");
	approver = await api.createActor(tenant, "admin");
	otherOwner = await api.createActor(api.newTenant(), "owner");
});

after(async () => {
	await api.close();
});

test("route matrix: every documents-approvals route", async () => {
	const routes = await runRouteMatrix(api, "documents-approvals", {
		owner,
		staff,
		otherTenantOwner: otherOwner,
	});
	assert.equal(routes.length, 19);
});

test("document + version lifecycle with content hash", async () => {
	const doc = await createDocument("Contract A");
	assert.equal(doc.status, "draft");
	assert.equal(doc.currentVersion, 1);
	assert.equal(doc.createdBy, owner.accountId, "session actor wins over spoof");
	assert.equal(doc.tenantId, tenant);

	const versions = await api.request("GET", `${base()}/${doc.id}/versions`, {
		token: owner.token,
	});
	assert.equal(versions.body.data.length, 1);
	const expectedHash = createHash("sha256")
		.update("Amount 5.000.000 VND due 31/12/2026", "utf8")
		.digest("hex");
	assert.equal(versions.body.data[0].contentHash, expectedHash);

	const v2 = await api.request("POST", `${base()}/${doc.id}/versions`, {
		token: owner.token,
		body: { content: "Revised amount 6.000.000 VND" },
	});
	assert.equal(v2.status, 201);
	assert.equal(v2.body.data.version, 2);
	const gotV1 = await api.request("GET", `${base()}/${doc.id}/versions/1`, {
		token: owner.token,
	});
	assert.equal(gotV1.body.data.version, 1);
	const missingV = await api.request("GET", `${base()}/${doc.id}/versions/99`, {
		token: owner.token,
	});
	assert.equal(missingV.status, 404);
	const garbageV = await api.request("GET", `${base()}/${doc.id}/versions/abc`, {
		token: owner.token,
	});
	assert.equal(garbageV.status, 404);

	const list = await api.request(
		"GET",
		`${base()}?documentType=contract&status=draft&page=1&pageSize=10`,
		{ token: owner.token },
	);
	assert.ok(list.body.data.items.some((d: any) => d.id === doc.id));
	assert.ok(
		list.body.data.items[0].createdAt >=
			list.body.data.items[list.body.data.items.length - 1].createdAt,
	);
	libDoc.id = doc.id;
});

test("document validation boundaries", async () => {
	for (const body of [
		{},
		null,
		{ title: "", documentType: "x", content: "y" },
		{ title: 42, documentType: "x", content: "y" },
		{ title: "x", documentType: "x" },
		{ title: "x", documentType: "x", content: 42 },
		{ title: "x".repeat(301), documentType: "x", content: "y" },
		{ title: "x", documentType: "x", content: "y".repeat(1_000_001) },
	]) {
		const res = await api.request("POST", base(), {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)?.slice(0, 50)} -> ${res.status}`,
		);
		assertEnvelope(res.body, "document validation");
	}
	const missing = await api.request("GET", `${base()}/${randomUUID()}`, {
		token: owner.token,
	});
	assert.equal(missing.status, 404);
	assert.equal(missing.body.error.code, "DOCUMENT_NOT_FOUND");
	const cross = await api.request("GET", `${base()}/${libDoc.id}`, {
		token: otherOwner.token,
	});
	assert.equal(cross.status, 403);
});

test("sequential approval: inbox, wrong approver, one-tap, signature", async () => {
	const doc = await createDocument("Contract B");
	const started = await api.request("POST", `${base()}/${doc.id}/approvals`, {
		token: owner.token,
		body: {
			steps: [{ approverId: approver.accountId }, { approverId: owner.accountId }],
		},
	});
	assert.equal(started.status, 201, JSON.stringify(started.body));
	const workflowId = started.body.data.id;
	assert.equal(started.body.data.status, "in-progress");
	assert.equal(started.body.data.currentStep, 1);

	// Versions frozen while approval runs; second workflow conflicts.
	const frozen = await api.request("POST", `${base()}/${doc.id}/versions`, {
		token: owner.token,
		body: { content: "sneaky edit" },
	});
	assert.equal(frozen.status, 409);
	const second = await api.request("POST", `${base()}/${doc.id}/approvals`, {
		token: owner.token,
		body: { steps: [{ approverId: owner.accountId }] },
	});
	assert.equal(second.status, 409);

	// Inbox is session-bound: owner cannot enumerate approver's inbox.
	const approverInbox = await api.request("GET", `${base()}/approval-inbox`, {
		token: approver.token,
	});
	assert.equal(approverInbox.body.data.approverId, approver.accountId);
	assert.ok(
		approverInbox.body.data.items.some((i: any) => i.workflowId === workflowId),
	);
	const item = approverInbox.body.data.items.find(
		(i: any) => i.workflowId === workflowId,
	);
	assert.ok(item.context.amounts.includes(5_000_000));
	assert.ok(item.context.dates.includes("31/12/2026"));
	const ownerInboxSpoof = await api.request(
		"GET",
		`${base()}/approval-inbox?approverId=${approver.accountId}`,
		{ token: owner.token },
	);
	assert.equal(ownerInboxSpoof.body.data.approverId, owner.accountId);
	assert.ok(
		!ownerInboxSpoof.body.data.items.some(
			(i: any) => i.workflowId === workflowId,
		),
	);

	// Owner is not step-1 approver.
	const wrong = await api.request(
		"POST",
		`${base()}/approvals/${workflowId}/decide`,
		{ token: owner.token, body: { decision: "approved" } },
	);
	assert.equal(wrong.status, 403);
	assert.equal(wrong.body.error.code, "NOT_STEP_APPROVER");

	// Invalid decision never approves.
	const invalid = await api.request(
		"POST",
		`${base()}/approvals/${workflowId}/decide`,
		{ token: approver.token, body: { decision: "maybe" } },
	);
	assert.ok(invalid.status >= 400 && invalid.status < 500);

	const step1 = await api.request(
		"POST",
		`${base()}/approvals/${workflowId}/decide-one-tap`,
		{ token: approver.token, body: { decision: "approved", note: "ok" } },
	);
	assert.equal(step1.status, 201, JSON.stringify(step1.body));
	assert.equal(step1.body.data.currentStep, 2);
	assert.equal(step1.body.data.steps[0].decidedBy, approver.accountId);

	const step2 = await api.request(
		"POST",
		`${base()}/approvals/${workflowId}/decide`,
		{ token: owner.token, body: { decision: "approved" } },
	);
	assert.equal(step2.body.data.status, "approved");
	const docAfter = await api.request("GET", `${base()}/${doc.id}`, {
		token: owner.token,
	});
	assert.equal(docAfter.body.data.status, "approved");

	const signatures = await api.request(
		"GET",
		`${base()}/${doc.id}/signatures`,
		{ token: owner.token },
	);
	assert.equal(signatures.body.data.length, 1);
	assert.equal(signatures.body.data[0].signerId, owner.accountId);
	assert.equal(signatures.body.data[0].algorithm, "SHA-256");
	assert.match(signatures.body.data[0].contentHash, /^[0-9a-f]{64}$/);

	// Deciding a finished workflow conflicts; re-approval conflicts.
	const again = await api.request(
		"POST",
		`${base()}/approvals/${workflowId}/decide`,
		{ token: owner.token, body: { decision: "approved" } },
	);
	assert.equal(again.status, 409);
	const reapprove = await api.request("POST", `${base()}/${doc.id}/approvals`, {
		token: owner.token,
		body: { steps: [{ approverId: owner.accountId }] },
	});
	assert.equal(reapprove.status, 409);

	const workflows = await api.request(
		"GET",
		`${base()}/approvals?documentId=${doc.id}`,
		{ token: owner.token },
	);
	assert.equal(workflows.body.data.length, 1);
	const gotWorkflow = await api.request(
		"GET",
		`${base()}/approvals/${workflowId}`,
		{ token: owner.token },
	);
	assert.equal(gotWorkflow.body.data.status, "approved");
	libDoc.approvedId = doc.id;
});

test("rejection stops workflow; step validation", async () => {
	const doc = await createDocument("Contract C");
	for (const body of [{}, null, { steps: [] }, { steps: [{}] }, { steps: [null] }, { steps: [{ approverId: 42 }] }]) {
		const res = await api.request("POST", `${base()}/${doc.id}/approvals`, {
			token: owner.token,
			body,
		});
		assert.ok(
			res.status >= 400 && res.status < 500,
			`${JSON.stringify(body)} -> ${res.status}`,
		);
	}
	const started = await api.request("POST", `${base()}/${doc.id}/approvals`, {
		token: owner.token,
		body: { steps: [{ role: "manager" }, { approverId: owner.accountId }] },
	});
	assert.equal(started.status, 201);
	const rejected = await api.request(
		"POST",
		`${base()}/approvals/${started.body.data.id}/decide`,
		{ token: owner.token, body: { decision: "rejected", note: "no" } },
	);
	assert.equal(rejected.body.data.status, "rejected");
	const docAfter = await api.request("GET", `${base()}/${doc.id}`, {
		token: owner.token,
	});
	assert.equal(docAfter.body.data.status, "rejected");
	const signatures = await api.request(
		"GET",
		`${base()}/${doc.id}/signatures`,
		{ token: owner.token },
	);
	assert.equal(signatures.body.data.length, 0);
});

test("bulk signing + OCR provider seams complete only via callback", async () => {
	const approvedId = libDoc.approvedId!;
	const draft = await createDocument("Contract D");
	const notApproved = await api.request("POST", `${base()}/signing-batches`, {
		token: owner.token,
		body: { documentIds: [draft.id] },
	});
	assert.equal(notApproved.status, 409);
	for (const body of [{}, null, { documentIds: [] }, { documentIds: "x" }, { documentIds: [42] }]) {
		const res = await api.request("POST", `${base()}/signing-batches`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
	const batch = await api.request("POST", `${base()}/signing-batches`, {
		token: owner.token,
		body: { documentIds: [approvedId], provider: "remote-ca" },
	});
	assert.equal(batch.status, 201, JSON.stringify(batch.body));
	assert.equal(batch.body.data.status, "awaiting-provider");
	assert.equal(batch.body.data.createdBy, owner.accountId);
	assert.match(batch.body.data.items[0].contentHash, /^[0-9a-f]{64}$/);

	const batches = await api.request("GET", `${base()}/signing-batches`, {
		token: owner.token,
	});
	assert.ok(batches.body.data.some((b: any) => b.id === batch.body.data.id));

	const result = await api.request(
		"POST",
		`${base()}/signing-batches/${batch.body.data.id}/provider-result`,
		{
			token: owner.token,
			body: {
				results: [
					{ documentId: approvedId, signed: true, providerRef: "sig-1" },
				],
			},
		},
	);
	assert.equal(result.body.data.status, "completed");
	assert.equal(result.body.data.items[0].status, "signed");
	const replay = await api.request(
		"POST",
		`${base()}/signing-batches/${batch.body.data.id}/provider-result`,
		{ token: owner.token, body: { results: [] } },
	);
	assert.equal(replay.status, 409);
	const missingBatch = await api.request(
		"POST",
		`${base()}/signing-batches/${randomUUID()}/provider-result`,
		{ token: owner.token, body: { results: [] } },
	);
	assert.equal(missingBatch.status, 404);

	const ocr = await api.request("POST", `${base()}/ocr-jobs`, {
		token: owner.token,
		body: { documentType: "invoice", imageRef: "s3://img/1.png" },
	});
	assert.equal(ocr.status, 201);
	assert.equal(ocr.body.data.status, "awaiting-provider");
	for (const body of [{}, null, { documentType: "x" }, { documentType: 1, imageRef: "y" }]) {
		const res = await api.request("POST", `${base()}/ocr-jobs`, {
			token: owner.token,
			body,
		});
		assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
	}
	const ocrResult = await api.request(
		"POST",
		`${base()}/ocr-jobs/${ocr.body.data.id}/provider-result`,
		{
			token: owner.token,
			body: { extractedFields: { total: 1000, invoiceNo: "HD-1" } },
		},
	);
	assert.equal(ocrResult.body.data.status, "completed");
	assert.equal(ocrResult.body.data.extractedFields.invoiceNo, "HD-1");
	const ocrReplay = await api.request(
		"POST",
		`${base()}/ocr-jobs/${ocr.body.data.id}/provider-result`,
		{ token: owner.token, body: { failed: true } },
	);
	assert.equal(ocrReplay.status, 409);
	const jobs = await api.request("GET", `${base()}/ocr-jobs`, {
		token: owner.token,
	});
	assert.ok(jobs.body.data.some((j: any) => j.id === ocr.body.data.id));
});
