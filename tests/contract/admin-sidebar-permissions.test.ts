import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	FORBIDDEN_MESSAGE,
	READ_ONLY_FORBIDDEN_MESSAGE,
	SessionGuard,
	isReadOnlyPermissions,
	isSuperAdminPermissions,
} from "../../apps/api/src/session.guard";
import { PUBLIC_ROUTE } from "../../packages/backend-platform/src/api-standard";

/**
 * Reform B — sidebar by daily retail work + permission model.
 *
 * Sidebar: eight groups (Tổng quan / Bán hàng / Kho & sản phẩm /
 * Khách hàng / Tài chính / Nhân sự / Website & nội dung / Hệ thống),
 * MER Platform pinned first in Website & nội dung, accent-insensitive
 * menu search, frequent/recent shortcuts, collapsible groups and
 * real API work badges (new orders, new inbox requests, low stock).
 *
 * Permissions: super admin (owner/admin) CRUDs everything in its
 * tenant; viewer/demo (only read-like permissions) reads only — the
 * API guard refuses POST/PUT/PATCH/DELETE with a clear bilingual
 * 403 before any handler runs, so bypassing the UI gains nothing.
 */

function read(path: string): string {
	return readFileSync(path, "utf8");
}

test("sidebar: search, shortcuts, collapse, badges, MER Platform pinned", () => {
	const menu = read("frontend/src/layouts/Layouts/LayoutMenuData.tsx");
	// Accent-insensitive search over module + section labels.
	assert.ok(menu.includes("matchesSearch"), "menu search must ignore accents");
	assert.ok(menu.includes("isMenuSearch"), "search box item missing");
	// Frequent/recent shortcuts persisted per browser.
	assert.ok(menu.includes("mer-menu-recent"), "recent tracking missing");
	assert.ok(menu.includes("mer-menu-usage"), "frequent tracking missing");
	assert.ok(menu.includes('"/modules/mer-platform/inbox"'), "inbox shortcut");
	// Collapsible groups, only overview + active group open by default.
	assert.ok(menu.includes("openGroups"), "group collapse missing");
	assert.ok(menu.includes('group === "overview"'), "overview default open");
	// MER Platform highlighted at the head of its group.
	assert.ok(menu.includes('mod.slug === "mer-platform"'), "MER Platform pin");
	assert.ok(menu.includes("highlight"), "MER Platform highlight missing");
	// Real badges, one per work queue.
	const badges = read("frontend/src/lib/mer/menuBadges.ts");
	assert.ok(badges.includes('status: "pending"'), "new-orders badge source");
	assert.ok(
		badges.includes("/mer-platform/submissions"),
		"inbox badge source",
	);
	assert.ok(badges.includes("lowStockThreshold"), "low-stock badge source");
	assert.ok(
		badges.includes("canAccessAny"),
		"badges must respect read permissions",
	);
	// Renderer supports the new item shapes.
	const vertical = read(
		"frontend/src/layouts/Layouts/VerticalLayouts/index.tsx",
	);
	assert.ok(vertical.includes("isMenuSearch"), "search renderer missing");
	assert.ok(vertical.includes("item.collapsed"), "collapse renderer missing");
});

test("sidebar: bilingual copy for menu + permission states", () => {
	const vi = JSON.parse(
		read("frontend/src/components/Common/locales/vi.json"),
	) as Record<string, string>;
	const en = JSON.parse(
		read("frontend/src/components/Common/locales/en.json"),
	) as Record<string, string>;
	assert.equal(vi["mer.menu.group.overview"], "Tổng quan");
	assert.equal(vi["mer.menu.group.finance"], "Tài chính");
	assert.equal(vi["mer.menu.group.website"], "Website & nội dung");
	assert.equal(en["mer.menu.group.website"], "Website & Content");
	for (const key of [
		"mer.menu.searchPlaceholder",
		"mer.menu.frequent",
		"mer.menu.badgeNewOrders",
		"mer.menu.badgeInboxNew",
		"mer.menu.badgeLowStock",
		"mer.permission.readOnly",
		"mer.permission.readOnlyBanner",
		"mer.permission.viewerBadge",
	]) {
		assert.ok(vi[key], `vi missing ${key}`);
		assert.ok(en[key], `en missing ${key}`);
	}
	assert.ok(vi["mer.error.forbidden"]?.includes("Bạn không có quyền"));
	assert.ok(en["mer.error.forbidden"]?.includes("You do not have permission"));
	assert.ok(READ_ONLY_FORBIDDEN_MESSAGE.includes("Bạn không có quyền"));
	assert.ok(READ_ONLY_FORBIDDEN_MESSAGE.includes("You do not have permission"));
	assert.ok(FORBIDDEN_MESSAGE.includes("Bạn không có quyền"));
	assert.ok(FORBIDDEN_MESSAGE.includes("You do not have permission"));
});

test("sidebar: Dev Console menu is platform-only", () => {
	const menusSource = read("frontend/src/config/module-menus.ts");
	const menus = JSON.parse(
		menusSource.match(
			/export const MODULE_MENUS[^=]*= (\[[\s\S]*\]);\n\nexport const findModuleMenu/,
		)?.[1] ?? "[]",
	) as {
		slug: string;
		group: string;
		icon: string;
		submenus: {
			id: string;
			path: string;
			inMenu: boolean;
			endpoints: { method: string; path: string; permission: string }[];
		}[];
	}[];
	const devConsole = menus.find((mod) => mod.slug === "dev-console");
	assert.ok(devConsole, "dev-console module menu missing");
	assert.equal(devConsole.group, "system");
	const item = devConsole.submenus.find((sub) => sub.inMenu);
	assert.ok(item, "dev-console sidebar item missing");
	assert.equal(item.path, "/dev-console");
	assert.ok(item.endpoints.length > 0);
	assert.ok(
		item.endpoints.every((e) => e.permission.startsWith("platform.")),
		"dev-console endpoints must stay platform-scoped",
	);
	assert.ok(
		item.endpoints.some(
			(e) =>
				e.method === "POST" &&
				e.path === "/platform/dev-console/restart" &&
				e.permission === "platform.tenants.manage",
		),
		"restart endpoint must be in the menu permission surface",
	);
	// The sidebar filter must not leak platform-only screens to
	// tenant full-access or unknown-permission sessions.
	const permissions = read("frontend/src/lib/mer/permissions.ts");
	assert.ok(permissions.includes("isPlatformOnlySubmenu"));
	assert.ok(permissions.includes('e.permission.startsWith("platform.")'));
	const vi = JSON.parse(
		read("frontend/src/components/Common/locales/vi.json"),
	) as Record<string, string>;
	const en = JSON.parse(
		read("frontend/src/components/Common/locales/en.json"),
	) as Record<string, string>;
	assert.equal(vi["mer.menu.module.dev-console"], "Dev Console");
	assert.equal(en["mer.menu.section.dev-console.console"], "Dev Console");
});

test("permissions: read-only and super-admin classification", () => {
	assert.equal(isSuperAdminPermissions(["user-accounts.manage"]), true);
	assert.equal(isSuperAdminPermissions(["pos-sales.manage"]), false);
	// Viewer: only read-like permissions.
	assert.equal(
		isReadOnlyPermissions(["pos-sales.read", "mer-platform.read"]),
		true,
	);
	assert.equal(isReadOnlyPermissions(["demo.readonly"]), true);
	assert.equal(isReadOnlyPermissions(["viewer.readonly"]), true);
	assert.equal(isReadOnlyPermissions([]), true);
	// Any write capability (or super admin) is not read-only.
	assert.equal(
		isReadOnlyPermissions(["pos-sales.read", "pos-sales.manage"]),
		false,
	);
	assert.equal(
		isReadOnlyPermissions(["user-accounts.manage", "pos-sales.read"]),
		false,
	);
	assert.equal(
		isReadOnlyPermissions(["notifications.read", "user-accounts.self.write"]),
		false,
	);
});

// ── Guard bypass attempts ────────────────────────────────────────────────

type GuardContext = Parameters<SessionGuard["canActivate"]>[0];

const TENANT = "11111111-1111-4111-8111-111111111111";
const OTHER_TENANT = "22222222-2222-4222-8222-222222222222";
const ACCOUNT = "33333333-3333-4333-8333-333333333333";

const handlerMeta = new Map<object, string>();
const readHandler = () => undefined;
handlerMeta.set(readHandler, "mer-platform.read");
const writeHandler = () => undefined;
handlerMeta.set(writeHandler, "mer-platform.manage");
// POST compute endpoint declared with a `.read` permission.
const computeHandler = () => undefined;
handlerMeta.set(computeHandler, "mer-platform.read");
const platformHandler = () => undefined;
handlerMeta.set(platformHandler, "platform.tenants.manage");

const reflectorStub = {
	get: (key: string, target: object) =>
		key === PUBLIC_ROUTE ? undefined : handlerMeta.get(target),
};

class FakeDb {
	readonly sessions = new Map<
		string,
		{ tenant_id: string; account_id: string; permissions: string[] }
	>();

	issue(tenantId: string, permissions: string[]): string {
		const token = `tok-${this.sessions.size}-${"x".repeat(40)}`;
		this.sessions.set(createHash("sha256").update(token).digest("hex"), {
			tenant_id: tenantId,
			account_id: ACCOUNT,
			permissions,
		});
		return `Bearer ${token}`;
	}

	async query(sql: string, params: unknown[] = []): Promise<unknown> {
		assert.ok(sql.startsWith("SELECT tenant_id, account_id, permissions"));
		const row = this.sessions.get(params[0] as string);
		return row ? [{ ...row, permissions: [...row.permissions] }] : [];
	}
}

function ctx(
	handler: object,
	input: { authorization: string; orgId: string; method: string; url: string },
): GuardContext {
	return {
		getClass: () => class AnonymousController {},
		getHandler: () => handler,
		switchToHttp: () => ({
			getRequest: () => ({
				headers: { authorization: input.authorization },
				params: { orgId: input.orgId },
				method: input.method,
				url: input.url,
				originalUrl: input.url,
			}),
		}),
	} as unknown as GuardContext;
}

function isBilingualForbidden(error: unknown): boolean {
	const e = error as { getStatus?: () => number; message?: string };
	return (
		e.getStatus?.() === 403 &&
		(e.message ?? "").includes("Bạn không có quyền") &&
		(e.message ?? "").includes("You do not have permission")
	);
}

test("guard: viewer/demo reads, every write refused 403 (bypass-proof)", async () => {
	const db = new FakeDb();
	const guard = new SessionGuard(db as never, reflectorStub as never);
	const viewer = db.issue(TENANT, [
		"mer-platform.read",
		"pos-sales.read",
		"catalog-inventory.read",
	]);
	const base = `/api/v1/orgs/${TENANT}/mer-platform`;
	assert.equal(
		await guard.canActivate(
			ctx(readHandler, {
				authorization: viewer,
				orgId: TENANT,
				method: "GET",
				url: `${base}/submissions`,
			}),
		),
		true,
	);
	for (const [handler, method, url] of [
		[writeHandler, "POST", `${base}/items`],
		[writeHandler, "PUT", `${base}/settings`],
		[writeHandler, "PATCH", `${base}/submissions/abc`],
		[writeHandler, "DELETE", `${base}/items/abc`],
		// Even a POST declared `.read` is a write by method.
		[computeHandler, "POST", `${base}/compute`],
	] as const) {
		await assert.rejects(
			guard.canActivate(
				ctx(handler, { authorization: viewer, orgId: TENANT, method, url }),
			),
			isBilingualForbidden,
			`${method} ${url} must be refused for viewer`,
		);
	}
	// Logout (own session) stays allowed.
	assert.equal(
		await guard.canActivate(
			ctx(writeHandler, {
				authorization: viewer,
				orgId: TENANT,
				method: "DELETE",
				url: `/api/v1/orgs/${TENANT}/user-accounts/${ACCOUNT}/sessions/44444444-4444-4444-8444-444444444444`,
			}),
		),
		true,
	);
});

test("guard: super admin CRUDs everything in own tenant only", async () => {
	const db = new FakeDb();
	const guard = new SessionGuard(db as never, reflectorStub as never);
	// Only the super-admin marker: no module permission at all, yet
	// CRUD passes (future modules included).
	const superAdmin = db.issue(TENANT, ["user-accounts.manage"]);
	const base = `/api/v1/orgs/${TENANT}/mer-platform`;
	for (const [handler, method, url] of [
		[readHandler, "GET", `${base}/submissions`],
		[writeHandler, "POST", `${base}/items`],
		[writeHandler, "PUT", `${base}/settings`],
		[writeHandler, "PATCH", `${base}/submissions/abc`],
		[writeHandler, "DELETE", `${base}/items/abc`],
	] as const) {
		assert.equal(
			await guard.canActivate(
				ctx(handler, {
					authorization: superAdmin,
					orgId: TENANT,
					method,
					url,
				}),
			),
			true,
			`${method} ${url} must pass for super admin`,
		);
	}
	// Cross-tenant and platform scope stay refused.
	await assert.rejects(
		guard.canActivate(
			ctx(writeHandler, {
				authorization: superAdmin,
				orgId: OTHER_TENANT,
				method: "POST",
				url: `/api/v1/orgs/${OTHER_TENANT}/mer-platform/items`,
			}),
		),
		isBilingualForbidden,
	);
	await assert.rejects(
		guard.canActivate(
			ctx(platformHandler, {
				authorization: superAdmin,
				orgId: TENANT,
				method: "POST",
				url: "/api/v1/platform/tenants",
			}),
		),
		isBilingualForbidden,
	);
	// Staff with one module permission cannot write another module.
	const staff = db.issue(TENANT, ["pos-sales.read", "pos-sales.manage"]);
	await assert.rejects(
		guard.canActivate(
			ctx(writeHandler, {
				authorization: staff,
				orgId: TENANT,
				method: "POST",
				url: `${base}/items`,
			}),
		),
		isBilingualForbidden,
	);
});

test("ui: write buttons lock for viewer, API client refuses writes", () => {
	const api = read("frontend/src/lib/mer/api.ts");
	assert.ok(api.includes("isReadOnlySession()"), "client write block missing");
	assert.ok(api.includes("readOnlyError"), "bilingual refusal missing");
	assert.ok(api.includes("isReadOnlyExemptWrite"), "login/logout exemption");
	const shared = read("frontend/src/components/mer/shared.tsx");
	assert.ok(shared.includes("WriteButton"), "WriteButton missing");
	assert.ok(
		shared.includes('t("mer.permission.noPermission")'),
		"permission tooltip missing",
	);
	assert.ok(shared.includes("ReadOnlyBanner"), "viewer banner missing");
	for (const file of [
		"frontend/src/components/mer/shared/CrudDataTable.tsx",
		"frontend/src/components/mer/shared/CrudFormModal.tsx",
		"frontend/src/components/mer/shared/DeleteConfirmModal.tsx",
		"frontend/src/components/mer/documents/bizKit.tsx",
		"frontend/src/components/mer/platform/MerPlatformSection.tsx",
	]) {
		assert.ok(read(file).includes("WriteButton"), `${file} must lock writes`);
	}
	const layout = read("frontend/src/layouts/Layouts/index.tsx");
	assert.ok(layout.includes("ReadOnlyBanner"), "banner not in shell");
});
