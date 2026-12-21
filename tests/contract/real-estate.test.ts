import assert from "node:assert/strict";
import test from "node:test";
import { ApiError } from "../../packages/backend-platform/src/api-standard";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import { InMemoryRealEstateStore } from "../../packages/backend-modules/src/groups/system/modules/real-estate/application/real-estate-store";
import { RealEstateService } from "../../packages/backend-modules/src/groups/system/modules/real-estate/application/real-estate.service";
import { REAL_ESTATE_BLUEPRINT } from "../../packages/backend-modules/src/groups/system/modules/real-estate/domain/real-estate";
import { WebsitePacksService } from "../../packages/backend-modules/src/groups/system/modules/website-packs/application/website-packs.service";
import { BUILT_IN_BLUEPRINTS } from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/website-packs";
import { BLUEPRINT_LIBRARY } from "../../packages/backend-modules/src/groups/system/modules/website-packs/domain/blueprint-library";
import { MODULE_CATALOG } from "../../packages/backend-modules/src/module-catalog";

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const DAY = 24 * 60 * 60 * 1000;

function makeService(start = Date.UTC(2026, 0, 1)) {
	const audit = new AuditStore();
	let now = start;
	const service = new RealEstateService(new InMemoryRealEstateStore(), {
		audit,
		now: () => now,
	});
	return {
		audit,
		service,
		advance: (ms: number) => {
			now += ms;
		},
		now: () => now,
	};
}

function throwsCode(fn: () => unknown, code: string): ApiError {
	try {
		fn();
	} catch (error) {
		assert.ok(error instanceof ApiError, `expected ApiError, got ${error}`);
		assert.equal((error as ApiError).code, code);
		return error as ApiError;
	}
	assert.fail(`expected ${code} to be thrown`);
}

function fieldsOf(error: ApiError): string[] {
	const details = error.details as { fields: { field: string }[] };
	return details.fields.map((f) => f.field);
}

function seedProperty(
	service: RealEstateService,
	overrides: Record<string, unknown> = {},
) {
	return service.createProperty(TENANT, {
		code: "CH-001",
		title: "Căn hộ 2PN view sông",
		type: "can-ho",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
		ward: "Thảo Điền",
		lat: 10.8,
		lng: 106.73,
		areaM2: 72,
		bedrooms: 2,
		bathrooms: 2,
		legalStatus: "so-hong",
		direction: "dong-nam",
		media: ["https://cdn.example.vn/ch-001/1.jpg"],
		priceVnd: 4_500_000_000,
		...overrides,
	});
}

function approvedListing(
	service: RealEstateService,
	propertyCode: string,
	overrides: Record<string, unknown> = {},
) {
	const listing = service.createListing(TENANT, {
		propertyCode,
		kind: "ban",
		status: "pending",
		...overrides,
	});
	return service.approveListing(TENANT, listing.id, { actorId: "admin-1" });
}

test("RE-01: project + property happy path, duplicates and unknown project refused", () => {
	const { service } = makeService();
	const project = service.createProject(TENANT, {
		code: "DA-01",
		name: "Khu đô thị ven sông",
		developer: "Chủ đầu tư mẫu",
		province: "Hồ Chí Minh",
		district: "Thủ Đức",
	});
	assert.equal(project.status, "dang-mo-ban");
	assert.equal(service.getProject(TENANT, "DA-01").name, project.name);
	assert.equal(service.listProjects(TENANT).length, 1);
	throwsCode(
		() =>
			service.createProject(TENANT, {
				code: "DA-01",
				name: "Trùng",
				province: "Hồ Chí Minh",
				district: "Thủ Đức",
			}),
		"PROJECT_EXISTS",
	);

	const property = seedProperty(service, { projectCode: "DA-01" });
	assert.equal(property.projectCode, "DA-01");
	assert.equal(service.getProperty(TENANT, "CH-001").title, property.title);
	throwsCode(() => seedProperty(service), "PROPERTY_EXISTS");
	throwsCode(
		() =>
			seedProperty(service, { code: "CH-002", projectCode: "KHONG-CO" }),
		"PROJECT_NOT_FOUND",
	);
	const listed = service.listProperties(TENANT, { type: "can-ho" });
	assert.equal(listed.total, 1);
	assert.equal(listed.items[0]?.code, "CH-001");
});

test("RE-01: property validation reports every bad field at once", () => {
	const { service } = makeService();
	const error = throwsCode(
		() =>
			service.createProperty(TENANT, {
				code: "mã sai!",
				title: "",
				type: "lau-dai",
				province: "Hồ Chí Minh",
				// district missing
				lat: 91,
				// lng missing while lat present
				areaM2: 0,
				bedrooms: -1,
				bathrooms: 1.5,
				legalStatus: "giay-tay",
				direction: "tren-troi",
				media: ["khong-phai-url", 42],
				priceVnd: -100,
			}),
		"VALIDATION_FAILED",
	);
	const fields = fieldsOf(error);
	for (const expected of [
		"code",
		"title",
		"type",
		"district",
		"lat",
		"lng",
		"areaM2",
		"bedrooms",
		"bathrooms",
		"legalStatus",
		"direction",
		"media[0]",
		"media[1]",
		"priceVnd",
	]) {
		assert.ok(
			fields.includes(expected),
			`missing field error: ${expected}`,
		);
	}
	// Nothing was stored.
	assert.equal(service.listProperties(TENANT).total, 0);
});

test("RE-02: listing moderation, reject reason, featured package, hide/unhide", () => {
	const { service, now } = makeService();
	seedProperty(service);
	const listing = service.createListing(TENANT, {
		propertyCode: "CH-001",
		kind: "ban",
	});
	assert.equal(listing.status, "draft");
	assert.equal(listing.priceVnd, 4_500_000_000); // defaults to property price
	assert.equal(listing.expiresAt, now() + 30 * DAY);
	throwsCode(
		() =>
			service.createListing(TENANT, {
				propertyCode: "CH-001",
				kind: "ban",
				status: "approved",
			}),
		"VALIDATION_FAILED",
	);
	throwsCode(
		() =>
			service.createListing(TENANT, {
				propertyCode: "KHONG-CO",
				kind: "ban",
			}),
		"PROPERTY_NOT_FOUND",
	);
	throwsCode(
		() => service.approveListing(TENANT, listing.id),
		"INVALID_TRANSITION",
	);

	service.submitListing(TENANT, listing.id);
	const noReason = throwsCode(
		() => service.rejectListing(TENANT, listing.id, {}),
		"VALIDATION_FAILED",
	);
	assert.deepEqual(fieldsOf(noReason), ["rejectReason"]);
	const rejected = service.rejectListing(TENANT, listing.id, {
		rejectReason: "Ảnh mờ, thiếu pháp lý",
	});
	assert.equal(rejected.status, "rejected");
	assert.equal(rejected.rejectReason, "Ảnh mờ, thiếu pháp lý");

	service.submitListing(TENANT, listing.id);
	const approved = service.approveListing(TENANT, listing.id, {
		actorId: "admin-1",
	});
	assert.equal(approved.status, "approved");
	assert.equal(approved.approvedBy, "admin-1");
	assert.equal(approved.rejectReason, undefined);

	const featured = service.setFeatured(TENANT, listing.id, { days: 7 });
	assert.equal(featured.featuredUntil, now() + 7 * DAY);
	const cleared = service.setFeatured(TENANT, listing.id, {
		featuredUntil: null,
	});
	assert.equal(cleared.featuredUntil, undefined);

	assert.equal(service.hideListing(TENANT, listing.id).status, "hidden");
	assert.equal(service.unhideListing(TENANT, listing.id).status, "approved");
});

test("RE-02/03: expiry is auto-detected, renewal restores, search filters + featured first", () => {
	const { service, advance, now } = makeService();
	seedProperty(service);
	seedProperty(service, {
		code: "CH-002",
		title: "Căn hộ 3PN",
		areaM2: 95,
		bedrooms: 3,
		priceVnd: 6_000_000_000,
	});
	seedProperty(service, {
		code: "NP-001",
		title: "Nhà phố quận 7",
		type: "nha-pho",
		district: "Quận 7",
		areaM2: 80,
		bedrooms: 4,
		priceVnd: 9_000_000_000,
	});

	const older = approvedListing(service, "CH-001", {
		expiresAt: now() + 10 * DAY,
	});
	advance(1000);
	const newer = approvedListing(service, "CH-002");
	advance(1000);
	const featured = approvedListing(service, "NP-001");
	service.setFeatured(TENANT, featured.id, { days: 3 });
	// Draft + rent listings must not appear in a sale search.
	service.createListing(TENANT, { propertyCode: "CH-001", kind: "ban" });
	approvedListing(service, "CH-002", {
		kind: "cho-thue",
		priceVnd: 15_000_000,
	});

	let result = service.searchListings(TENANT, { kind: "ban" });
	assert.deepEqual(
		result.items.map((i) => i.id),
		[featured.id, newer.id, older.id],
	);
	assert.equal(result.items[0]?.featured, true);
	assert.equal(result.items[0]?.property.code, "NP-001");

	// Filters: district / type / price / area / bedrooms (query strings).
	result = service.searchListings(TENANT, {
		province: "hồ chí minh",
		district: "Thủ Đức",
		type: "can-ho",
		kind: "ban",
		priceMin: "5000000000",
		areaMin: "90",
		bedrooms: "3",
	});
	assert.deepEqual(
		result.items.map((i) => i.propertyCode),
		["CH-002"],
	);
	const badRange = throwsCode(
		() =>
			service.searchListings(TENANT, {
				priceMin: "abc",
				priceMax: 1,
				areaMin: 100,
				areaMax: 10,
			}),
		"VALIDATION_FAILED",
	);
	assert.ok(fieldsOf(badRange).includes("priceMin"));
	assert.ok(fieldsOf(badRange).includes("areaMin"));

	// Pagination.
	const page1 = service.searchListings(TENANT, {
		kind: "ban",
		page: 1,
		pageSize: 2,
	});
	assert.equal(page1.total, 3);
	assert.equal(page1.items.length, 2);
	assert.equal(page1.totalPages, 2);

	// Past expiry: excluded from search, reads as expired in list/get.
	advance(11 * DAY);
	result = service.searchListings(TENANT, { kind: "ban" });
	assert.ok(!result.items.some((i) => i.id === older.id));
	assert.equal(service.getListing(TENANT, older.id).status, "expired");
	assert.equal(
		service.listListings(TENANT, { status: "expired" }).items[0]?.id,
		older.id,
	);

	// Renewal restores the pre-expiry approved state with a future expiry.
	const renewed = service.renewListing(TENANT, older.id, { days: 30 });
	assert.equal(renewed.status, "approved");
	assert.ok(renewed.expiresAt > now());
	assert.ok(
		service
			.searchListings(TENANT, { kind: "ban" })
			.items.some((i) => i.id === older.id),
	);
});

test("RE-05: lead capture validates phone/email, workflow and CRM seam", () => {
	const { service } = makeService();
	seedProperty(service);
	const listing = approvedListing(service, "CH-001");

	const lead = service.createLead(TENANT, {
		listingId: listing.id,
		name: "Nguyễn Văn A",
		phone: "+84 901 234 567",
		email: "A@Example.vn",
		message: "Muốn xem nhà cuối tuần",
	});
	assert.equal(lead.phone, "0901234567");
	assert.equal(lead.email, "a@example.vn");
	assert.equal(lead.propertyCode, "CH-001");
	assert.equal(lead.status, "new");

	const invalid = throwsCode(
		() =>
			service.createLead(TENANT, {
				name: "",
				phone: "12345",
				email: "khong-phai-email",
			}),
		"VALIDATION_FAILED",
	);
	const fields = fieldsOf(invalid);
	for (const expected of ["listingId", "name", "phone", "email"]) {
		assert.ok(
			fields.includes(expected),
			`missing field error: ${expected}`,
		);
	}
	throwsCode(
		() =>
			service.createLead(TENANT, {
				listingId: listing.id,
				propertyCode: "CH-999",
				name: "Trần B",
				phone: "0901234567",
			}),
		"VALIDATION_FAILED",
	);

	// Care workflow: valid path, invalid jumps refused.
	throwsCode(
		() => service.transitionLead(TENANT, lead.id, "closed"),
		"INVALID_TRANSITION",
	);
	service.transitionLead(TENANT, lead.id, "contacted");
	service.transitionLead(TENANT, lead.id, "viewing");
	service.transitionLead(TENANT, lead.id, "negotiating");
	assert.equal(
		service.transitionLead(TENANT, lead.id, "closed").status,
		"closed",
	);
	throwsCode(
		() => service.transitionLead(TENANT, lead.id, "new"),
		"INVALID_TRANSITION",
	);

	// CRM seam: link then unlink, stored on the lead only.
	const linked = service.updateLead(TENANT, lead.id, {
		crmLeadId: "crm-123",
	});
	assert.equal(linked.crmLeadId, "crm-123");
	assert.equal(
		service.updateLead(TENANT, lead.id, { crmLeadId: null }).crmLeadId,
		undefined,
	);
	assert.equal(service.listLeads(TENANT, { status: "closed" }).total, 1);
});

test("tenant isolation: other tenant sees nothing", () => {
	const { service } = makeService();
	service.createProject(TENANT, {
		code: "DA-01",
		name: "Dự án",
		province: "Hà Nội",
		district: "Cầu Giấy",
	});
	seedProperty(service, { projectCode: "DA-01" });
	const listing = approvedListing(service, "CH-001");
	const lead = service.createLead(TENANT, {
		propertyCode: "CH-001",
		name: "Lê C",
		phone: "0912345678",
	});

	throwsCode(() => service.getProject(OTHER, "DA-01"), "PROJECT_NOT_FOUND");
	throwsCode(
		() => service.getProperty(OTHER, "CH-001"),
		"PROPERTY_NOT_FOUND",
	);
	throwsCode(
		() => service.getListing(OTHER, listing.id),
		"LISTING_NOT_FOUND",
	);
	throwsCode(() => service.getLead(OTHER, lead.id), "LEAD_NOT_FOUND");
	assert.equal(service.listProjects(OTHER).length, 0);
	assert.equal(service.searchListings(OTHER).total, 0);
	// Same codes are free in the other tenant.
	assert.throws(() => seedProperty(service)); // duplicate in TENANT
	const otherProperty = service.createProperty(OTHER, {
		code: "CH-001",
		title: "Căn hộ tenant khác",
		type: "can-ho",
		province: "Hà Nội",
		district: "Cầu Giấy",
		areaM2: 60,
		legalStatus: "so-do",
		priceVnd: 3_000_000_000,
	});
	assert.equal(otherProperty.tenantId, OTHER);
});

test("RE-07: blueprint shape and registration into WebsitePacksService", () => {
	assert.equal(REAL_ESTATE_BLUEPRINT.code, "real-estate");
	for (const slug of [
		"platform-core",
		"site-builder",
		"content-cms",
		"headless-api",
		"real-estate",
		"customer-crm",
		"platform-seo",
	]) {
		assert.ok(
			REAL_ESTATE_BLUEPRINT.modules.includes(slug),
			`blueprint modules include ${slug}`,
		);
	}
	assert.deepEqual(
		REAL_ESTATE_BLUEPRINT.contentTypes.map((t) => t.code),
		["trang-tinh", "bai-viet", "du-an-noi-bat"],
	);
	assert.ok(REAL_ESTATE_BLUEPRINT.roles.some((r) => r.code === "moi-gioi"));
	assert.ok(REAL_ESTATE_BLUEPRINT.menu.length > 0);
	assert.ok(REAL_ESTATE_BLUEPRINT.sampleEntries.length > 0);

	const manifestSlugs = MODULE_CATALOG.map((entry) => entry.slug);
	const packs = new WebsitePacksService({ manifestSlugs });
	const service = new RealEstateService(new InMemoryRealEstateStore(), {
		websitePacks: packs,
	});
	assert.equal(service.blueprintRegistration.status, "registered");
	assert.equal(
		packs.getBlueprint("real-estate").name,
		REAL_ESTATE_BLUEPRINT.name,
	);
	assert.deepEqual(
		packs.listBlueprints().map((b) => b.code),
		[
			...BUILT_IN_BLUEPRINTS.map((b) => b.code),
			...BLUEPRINT_LIBRARY.map((b) => b.code),
			"real-estate",
		].sort(),
	);

	// Second registration is skipped, not an error.
	const again = new RealEstateService(new InMemoryRealEstateStore(), {
		websitePacks: packs,
	});
	assert.equal(again.blueprintRegistration.status, "already-registered");

	// Without website-packs injected the module still works standalone.
	const standalone = new RealEstateService(new InMemoryRealEstateStore());
	assert.equal(standalone.blueprintRegistration.status, "not-wired");
	assert.equal(standalone.getBlueprint().blueprint.code, "real-estate");
});
