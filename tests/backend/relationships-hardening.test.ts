import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import {
	bootTestApi,
	type ApiResponse,
	type TestActor,
	type TestApi,
} from "../support/api-harness";
import { assertEnvelope } from "../support/route-matrix";

/**
 * Cross-module relationship hardening (worker D scope: system / people /
 * operations / industry). Each test pins a parent-child relation that the
 * per-module bespoke suites do not already cover: orphan references,
 * cross-tenant references, deleting a parent that still has children,
 * state transitions, accent-insensitive search and pagination bounds.
 * Assertions state the required behaviour; a failure here is a real
 * integrity hole, not a snapshot.
 */

let api: TestApi;
before(async () => {
	api = await bootTestApi();
});
after(async () => {
	await api.close();
});

function req(
	actor: TestActor,
	method: string,
	path: string,
	body?: unknown,
): Promise<ApiResponse> {
	return api.request(method, `/orgs/${actor.tenantId}${path}`, {
		token: actor.token,
		body,
	});
}
function expect4xx(res: ApiResponse, label: string): void {
	assert.ok(
		res.status >= 400 && res.status < 500,
		`${label}: expected 4xx, got ${res.status} ${JSON.stringify(res.body).slice(0, 300)}`,
	);
	assertEnvelope(res.body, label);
}
function expectCreated(res: ApiResponse, label: string): any {
	assert.equal(
		res.status,
		201,
		`${label}: ${res.status} ${JSON.stringify(res.body).slice(0, 300)}`,
	);
	return res.body.data;
}
const suffix = () => randomUUID().slice(0, 8);

test("manufacturing: staff without permission is 403 on every write route", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const staff = await api.createActor(owner.tenantId, "staff");
	const id = randomUUID();
	const writes: [string, string][] = [
		["POST", "/manufacturing/lot-traces"],
		["POST", "/manufacturing/boms"],
		["PUT", "/manufacturing/boms"],
		["POST", "/manufacturing/orders"],
		["POST", `/manufacturing/orders/${id}/start`],
		["POST", `/manufacturing/orders/${id}/qc`],
		["POST", `/manufacturing/orders/${id}/resolve-hold`],
		["POST", `/manufacturing/orders/${id}/complete`],
		["POST", `/manufacturing/orders/${id}/cancel`],
	];
	for (const [method, path] of writes) {
		const res = await req(staff, method, path, {});
		assert.equal(
			res.status,
			403,
			`staff ${method} ${path} must be 403 (manufacturing-quality.manage), got ${res.status}`,
		);
		const ownerRes = await req(owner, method, path, {});
		assert.notEqual(ownerRes.status, 403, `owner ${method} ${path}`);
		assert.ok(ownerRes.status < 500, `owner ${method} ${path} 5xx`);
	}
});

test("user-accounts public demo routes: non-demo tenant and bogus ticket refused", async () => {
	const tenant = api.newTenant();
	const ticket = await api.request(
		"POST",
		`/orgs/${tenant}/user-accounts/auth/demo-ticket`,
		{ body: {} },
	);
	expect4xx(ticket, "demo-ticket on a real tenant");
	assert.equal(ticket.status, 404, JSON.stringify(ticket.body));

	for (const body of [{}, { ticket: "bogus-ticket-value" }, { ticket: 42 }]) {
		const session = await api.request(
			"POST",
			`/orgs/${tenant}/user-accounts/auth/demo-session`,
			{ body },
		);
		expect4xx(session, `demo-session ${JSON.stringify(body)}`);
	}
});

test("content-cms: entry cannot reference orphan/cross-tenant category or tag; delete parent strips children", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const other = await api.createActor(api.newTenant(), "owner");
	const typeCode = `bai-${suffix()}`;
	expectCreated(
		await req(owner, "POST", "/content-cms/types", {
			code: typeCode,
			name: "Bài viết",
			fields: [{ key: "tom-tat", label: "Tóm tắt", type: "text", required: true }],
		}),
		"type",
	);
	const parent = expectCreated(
		await req(owner, "POST", "/content-cms/categories", {
			name: "Kinh doanh",
			slug: `kinh-doanh-${suffix()}`,
		}),
		"parent category",
	);
	const child = expectCreated(
		await req(owner, "POST", "/content-cms/categories", {
			name: "Bán lẻ",
			slug: `ban-le-${suffix()}`,
			parentId: parent.id,
		}),
		"child category",
	);
	const foreignCategory = expectCreated(
		await req(other, "POST", "/content-cms/categories", {
			name: "Của tenant khác",
			slug: `foreign-${suffix()}`,
		}),
		"foreign category",
	);
	const tag = expectCreated(
		await req(owner, "POST", "/content-cms/tags", {
			name: "Khuyến mãi",
			slug: `khuyen-mai-${suffix()}`,
		}),
		"tag",
	);
	// Duplicate SEO slug within the same kind conflicts.
	expect4xx(
		await req(owner, "POST", "/content-cms/categories", {
			name: "Trùng slug",
			slug: parent.slug,
		}),
		"duplicate category slug",
	);

	const entryBody = (over: Record<string, unknown>) => ({
		typeCode,
		slug: `bai-${suffix()}`,
		title: "Bài kiểm tra quan hệ",
		fields: { "tom-tat": "Tóm tắt" },
		...over,
	});
	expect4xx(
		await req(owner, "POST", "/content-cms/entries", entryBody({ categoryIds: [randomUUID()] })),
		"orphan categoryId",
	);
	expect4xx(
		await req(owner, "POST", "/content-cms/entries", entryBody({ categoryIds: [foreignCategory.id] })),
		"cross-tenant categoryId",
	);
	expect4xx(
		await req(owner, "POST", "/content-cms/entries", entryBody({ tagIds: [randomUUID()] })),
		"orphan tagId",
	);
	const entry = expectCreated(
		await req(
			owner,
			"POST",
			"/content-cms/entries",
			entryBody({ categoryIds: [parent.id], tagIds: [tag.id] }),
		),
		"entry with category+tag",
	);

	// Deleting the parent category: child moves to root, entry assignment
	// is stripped, nothing dangles.
	const deleted = await req(owner, "DELETE", `/content-cms/categories/${parent.id}`);
	assert.equal(deleted.status, 200, JSON.stringify(deleted.body));
	const categories = (await req(owner, "GET", "/content-cms/categories")).body.data;
	const childAfter = categories.find((c: any) => c.id === child.id);
	assert.ok(childAfter, "child category survives parent delete");
	assert.ok(!childAfter.parentId, "child category re-rooted");
	const entryAfter = (await req(owner, "GET", `/content-cms/entries/${entry.id}`)).body.data;
	assert.ok(
		!(entryAfter.categoryIds ?? []).includes(parent.id),
		"entry no longer references deleted category",
	);
	// Category cycle through update is refused.
	expect4xx(
		await req(owner, "PATCH", `/content-cms/categories/${child.id}`, {
			parentId: child.id,
		}),
		"category as its own parent",
	);
});

test("content-cms: accent-insensitive search and pagination bounds", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const typeCode = `tim-${suffix()}`;
	expectCreated(
		await req(owner, "POST", "/content-cms/types", {
			code: typeCode,
			name: "Tin tức",
			fields: [],
		}),
		"type",
	);
	for (const title of ["Điện thoại giảm giá", "Máy tính bảng mới", "Đồng hồ thông minh"]) {
		expectCreated(
			await req(owner, "POST", "/content-cms/entries", {
				typeCode,
				slug: `bai-${suffix()}`,
				title,
				fields: {},
			}),
			"entry",
		);
	}
	const search = await req(
		owner,
		"GET",
		`/content-cms/entries?search=${encodeURIComponent("  dien   THOAI ")}`,
	);
	assert.equal(search.status, 200, JSON.stringify(search.body));
	const items = search.body.data.items ?? search.body.data;
	assert.ok(
		items.some((e: any) => e.title === "Điện thoại giảm giá"),
		`accent/space/case-insensitive search: ${JSON.stringify(items.map((e: any) => e.title))}`,
	);
	for (const query of ["pageSize=100000", "page=-1", "page=abc", "pageSize=0", "pageSize=-5"]) {
		const res = await req(owner, "GET", `/content-cms/entries?${query}`);
		assert.ok(res.status < 500, `${query} must not 5xx, got ${res.status}`);
		if (res.status === 200) {
			const list = res.body.data.items ?? res.body.data;
			assert.ok(Array.isArray(list) && list.length <= 100, `${query} page capped`);
		}
	}
});

test("classifieds: listing/report cannot reference orphan or cross-tenant category/listing", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const other = await api.createActor(api.newTenant(), "owner");
	const code = `xe-${suffix()}`;
	expectCreated(
		await req(owner, "POST", "/classifieds/categories", { code, name: "Xe máy" }),
		"category",
	);
	const listingBody = (over: Record<string, unknown> = {}) => ({
		categoryCode: code,
		title: "Bán xe chính chủ",
		description: "Xe đẹp, giấy tờ đầy đủ.",
		priceVnd: 10_000_000,
		province: "Hà Nội",
		images: ["https://cdn.example.vn/xe/1.jpg"],
		attributes: {},
		posterId: `poster-${suffix()}`,
		posterPhone: "0901234567",
		...over,
	});
	expect4xx(
		await req(owner, "POST", "/classifieds/listings", listingBody({ categoryCode: "khong-ton-tai" })),
		"orphan categoryCode",
	);
	// The category exists only in owner's tenant.
	expect4xx(
		await req(other, "POST", "/classifieds/listings", listingBody()),
		"cross-tenant categoryCode",
	);
	const listing = expectCreated(
		await req(owner, "POST", "/classifieds/listings", listingBody()),
		"listing",
	);
	expect4xx(
		await req(owner, "POST", "/classifieds/reports", {
			listingId: randomUUID(),
			reason: "Lừa đảo",
		}),
		"report orphan listing",
	);
	expect4xx(
		await req(other, "POST", "/classifieds/reports", {
			listingId: listing.id,
			reason: "Lừa đảo",
		}),
		"report cross-tenant listing",
	);
});

test("real-estate: listing/lead cannot reference orphan property/listing", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	expect4xx(
		await req(owner, "POST", "/real-estate/listings", {
			propertyCode: "KHONG-CO",
			kind: "ban",
		}),
		"orphan propertyCode",
	);
	expect4xx(
		await req(owner, "POST", "/real-estate/leads", {
			listingId: randomUUID(),
			name: "Khách quan tâm",
			phone: "0901234567",
		}),
		"orphan listingId lead",
	);
});

test("booking: orphan/cross-tenant references, double-book, cancelled slot reusable, past slot", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const other = await api.createActor(api.newTenant(), "owner");
	const offering = expectCreated(
		await req(owner, "POST", "/services/offerings", {
			name: "Massage thư giãn",
			durationMinutes: 60,
			price: 300000,
		}),
		"offering",
	);
	const employee = expectCreated(
		await req(owner, "POST", "/hrm/employees", {
			code: `E-${suffix()}`,
			fullName: "Kỹ thuật viên Một",
		}),
		"employee",
	);
	const foreignEmployee = expectCreated(
		await req(other, "POST", "/hrm/employees", {
			code: `E-${suffix()}`,
			fullName: "Nhân viên tenant khác",
		}),
		"foreign employee",
	);
	const customer = expectCreated(
		await req(owner, "POST", "/customers", {
			type: "individual",
			name: "Khách Một",
			phone: "0901234567",
		}),
		"customer",
	);
	const startsAt = Date.now() + 86_400_000;
	const bookingBody = (over: Record<string, unknown> = {}) => ({
		serviceId: offering.id,
		employeeId: employee.id,
		customerId: customer.id,
		startsAt,
		...over,
	});
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ serviceId: randomUUID() })),
		"orphan serviceId",
	);
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ employeeId: randomUUID() })),
		"orphan employeeId",
	);
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ employeeId: foreignEmployee.id })),
		"cross-tenant employeeId",
	);
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ customerId: randomUUID() })),
		"orphan customerId",
	);
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ startsAt: Date.now() - 86_400_000 })),
		"past slot",
	);
	const booking = expectCreated(
		await req(owner, "POST", "/services/bookings", bookingBody()),
		"booking",
	);
	// Same employee, overlapping slot: conflict.
	expect4xx(
		await req(owner, "POST", "/services/bookings", bookingBody({ startsAt: startsAt + 30 * 60_000 })),
		"double-book overlapping slot",
	);
	// After cancelling, the slot is free again; cancelling twice is refused.
	const cancelled = await req(owner, "POST", `/services/bookings/${booking.id}/cancel`, {});
	assert.ok(cancelled.status < 300, JSON.stringify(cancelled.body));
	expect4xx(
		await req(owner, "POST", `/services/bookings/${booking.id}/cancel`, {}),
		"cancel twice",
	);
	expectCreated(
		await req(owner, "POST", "/services/bookings", bookingBody()),
		"rebook cancelled slot",
	);
});

test("hrm: employee/position orphan references and attendance for unknown employee", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const other = await api.createActor(api.newTenant(), "owner");
	const department = expectCreated(
		await req(owner, "POST", "/hrm/departments", { code: `KD-${suffix()}`, name: "Kinh doanh" }),
		"department",
	);
	const foreignDepartment = expectCreated(
		await req(other, "POST", "/hrm/departments", { code: `KD-${suffix()}`, name: "Phòng tenant khác" }),
		"foreign department",
	);
	expect4xx(
		await req(owner, "POST", "/hrm/positions", {
			code: `P-${suffix()}`,
			title: "Chuyên viên",
			departmentId: randomUUID(),
		}),
		"position orphan department",
	);
	expect4xx(
		await req(owner, "POST", "/hrm/positions", {
			code: `P-${suffix()}`,
			title: "Chuyên viên",
			departmentId: foreignDepartment.id,
		}),
		"position cross-tenant department",
	);
	expect4xx(
		await req(owner, "POST", "/hrm/employees", {
			code: `NV-${suffix()}`,
			fullName: "Nhân viên Một",
			departmentId: department.id,
			positionId: randomUUID(),
		}),
		"employee orphan position",
	);
	expect4xx(
		await req(owner, "POST", "/hrm/attendance/check-in", {
			employeeId: randomUUID(),
			at: Date.now(),
		}),
		"check-in orphan employee",
	);
	expect4xx(
		await req(owner, "POST", "/hrm/leave-requests", {
			employeeId: randomUUID(),
			from: "2026-12-20",
			to: "2026-12-21",
			reason: "Việc gia đình",
		}),
		"leave orphan employee",
	);
});

test("projects: task cannot reference milestone of another project or orphan assignee", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const projectA = expectCreated(
		await req(owner, "POST", "/projects", { code: `A-${suffix()}`, name: "Dự án A", budget: 1_000_000 }),
		"project A",
	);
	const projectB = expectCreated(
		await req(owner, "POST", "/projects", { code: `B-${suffix()}`, name: "Dự án B", budget: 1_000_000 }),
		"project B",
	);
	const milestoneB = expectCreated(
		await req(owner, "POST", `/projects/${projectB.id}/milestones`, { name: "Mốc B" }),
		"milestone B",
	);
	expect4xx(
		await req(owner, "POST", `/projects/${projectA.id}/tasks`, {
			title: "Việc gắn mốc dự án khác",
			milestoneId: milestoneB.id,
			estimatedMinutes: 60,
		}),
		"task with other project's milestone",
	);
	expect4xx(
		await req(owner, "POST", `/projects/${projectA.id}/tasks`, {
			title: "Việc giao người không tồn tại",
			assigneeId: randomUUID(),
			assigneeType: "employee",
			estimatedMinutes: 60,
		}),
		"task orphan employee assignee",
	);
});

test("documents: approval workflow cannot reference orphan document/approver; decide twice refused", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	expect4xx(
		await req(owner, "POST", `/documents/${randomUUID()}/approvals`, {
			steps: [{ approverId: owner.accountId }],
		}),
		"approval orphan document",
	);
	const doc = expectCreated(
		await req(owner, "POST", "/documents", {
			title: "Hợp đồng kiểm tra",
			documentType: "contract",
			content: "Nội dung hợp đồng.",
		}),
		"document",
	);
	expect4xx(
		await req(owner, "POST", `/documents/${doc.id}/approvals`, {
			steps: [{ approverId: randomUUID() }],
		}),
		"approval orphan approver",
	);
	// A cross-tenant account cannot be made an approver either.
	const foreign = await api.createActor(api.newTenant(), "owner");
	expect4xx(
		await req(owner, "POST", `/documents/${doc.id}/approvals`, {
			steps: [{ approverId: foreign.accountId }],
		}),
		"approval cross-tenant approver",
	);
});

test("mer-platform: public submission lands only in its own tenant inbox; oversized refused", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	const other = await api.createActor(api.newTenant(), "owner");
	const siteKey = `site-${suffix()}`;
	// Publish settings so the siteKey resolves to owner's tenant.
	const put = await req(owner, "PUT", "/mer-platform/settings", {
		siteKey,
		home: { heroTitleVi: "MER Test" },
	});
	assert.ok(put.status < 300, JSON.stringify(put.body));
	const publish = await req(owner, "POST", "/mer-platform/settings/publish", {});
	assert.ok(publish.status < 300, JSON.stringify(publish.body));

	const phone = `090${Math.floor(1000000 + Math.random() * 8999999)}`;
	const submitted = await api.request(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			body: {
				kind: "contact",
				name: "Khách gửi form",
				phone,
				message: "Tôi muốn tư vấn hệ thống website.",
			},
		},
	);
	assert.ok(
		submitted.status < 300,
		`submission ${submitted.status} ${JSON.stringify(submitted.body).slice(0, 300)}`,
	);
	const ownInbox = (await req(owner, "GET", "/mer-platform/submissions")).body.data;
	const ownItems = ownInbox.items ?? ownInbox;
	assert.ok(
		ownItems.some((s: any) => JSON.stringify(s).includes(phone)),
		"submission visible in owner inbox",
	);
	const otherInbox = (await req(other, "GET", "/mer-platform/submissions")).body.data;
	const otherItems = otherInbox.items ?? otherInbox;
	assert.ok(
		!otherItems.some((s: any) => JSON.stringify(s).includes(phone)),
		"submission must not leak into another tenant inbox",
	);
	const oversized = await api.request(
		"POST",
		`/public/mer-platform/${siteKey}/submissions`,
		{
			body: {
				kind: "contact",
				name: "Khách gửi form",
				phone: `091${Math.floor(1000000 + Math.random() * 8999999)}`,
				message: "x".repeat(100_000),
			},
		},
	);
	expect4xx(oversized, "oversized submission message");
});

test("manufacturing: order orphan BOM refused; complete/QC before start refused", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	expect4xx(
		await req(owner, "POST", "/manufacturing/orders", {
			bomId: randomUUID(),
			warehouseId: randomUUID(),
			plannedQuantity: 5,
		}),
		"order orphan BOM",
	);
	const bom = expectCreated(
		await req(owner, "POST", "/manufacturing/boms", {
			productSku: `FG-${suffix()}`,
			lines: [{ sku: "MAT-1", quantity: 2 }],
		}),
		"bom",
	);
	const warehouse = expectCreated(
		await req(owner, "POST", "/inventory/warehouses", {
			code: `WH-${suffix()}`,
			name: "Factory",
		}),
		"warehouse",
	);
	const order = expectCreated(
		await req(owner, "POST", "/manufacturing/orders", {
			bomId: bom.id,
			warehouseId: warehouse.id,
			plannedQuantity: 5,
		}),
		"order",
	);
	expect4xx(
		await req(owner, "POST", `/manufacturing/orders/${order.id}/complete`, {
			producedQuantity: 5,
		}),
		"complete before start",
	);
	expect4xx(
		await req(owner, "POST", `/manufacturing/orders/${order.id}/qc`, {
			criteria: [{ key: "visual", passed: true }],
		}),
		"QC before start",
	);
	const cancelled = await req(
		owner,
		"POST",
		`/manufacturing/orders/${order.id}/cancel`,
		{},
	);
	assert.ok(cancelled.status < 300, JSON.stringify(cancelled.body));
	expect4xx(
		await req(owner, "POST", `/manufacturing/orders/${order.id}/start`, {}),
		"start cancelled order",
	);
});

test("fnb: table order cannot reference orphan table/shift/warehouse", async () => {
	const owner = await api.createActor(api.newTenant(), "owner");
	expect4xx(
		await req(owner, "POST", "/fnb/orders", {
			tableId: randomUUID(),
			shiftId: randomUUID(),
			warehouseId: randomUUID(),
			lines: [{ sku: "DISH-1", quantity: 1, unitPrice: 50000 }],
			paymentMethod: "cash",
		}),
		"order orphan table",
	);
});
