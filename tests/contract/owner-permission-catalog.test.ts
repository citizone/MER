import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import {
	ROLE_PERMISSIONS,
	TENANT_MODULE_PERMISSIONS,
	permissionsForAccount,
} from "../../packages/backend-modules/src/groups/system/modules/user-accounts/domain/account";
import { PLATFORM_PERMISSIONS } from "../../packages/backend-modules/src/groups/system/modules/platform-admin/domain/platform-admin";

// Drift guard: the tenant owner/admin must hold every tenant-scoped
// permission the module controllers declare, or the session guard
// forbids them from their own modules (the dashboard Forbidden
// banner: reporting/*, bi/kpis, executive/overview). Platform-scope
// permissions must never leak into the tenant catalog.

function controllerSources(dir: string): string[] {
	const files: string[] = [];
	for (const entry of readdirSync(dir)) {
		if (entry === "node_modules") continue;
		const path = join(dir, entry);
		if (statSync(path).isDirectory()) files.push(...controllerSources(path));
		else if (entry.endsWith(".controller.ts")) files.push(path);
	}
	return files;
}

test("owner/admin catalog covers every declared tenant permission", () => {
	const declared = new Set<string>();
	for (const root of ["packages", "apps"]) {
		for (const file of controllerSources(root)) {
			const source = readFileSync(file, "utf8");
			for (const match of source.matchAll(
				/SetMetadata\(\s*[A-Z0-9_]*PERMISSION\s*,\s*"([^"]+)"/g,
			)) {
				declared.add(match[1] ?? "");
			}
			// Custom decorators (platform-seo) declare the same
			// metadata through Require*Permission("...").
			for (const match of source.matchAll(
				/Require[A-Za-z]*Permission\(\s*"([^"]+)"/g,
			)) {
				declared.add(match[1] ?? "");
			}
		}
	}
	assert.ok(declared.size > 100, `scanned ${declared.size} permissions`);
	const catalog = new Set(TENANT_MODULE_PERMISSIONS);
	const missing = [...declared].filter(
		(permission) =>
			permission !== "public" &&
			!permission.startsWith("platform.") &&
			!catalog.has(permission),
	);
	assert.deepEqual(missing, []);
});

test("platform-scope permissions stay out of the tenant catalog", () => {
	for (const permission of Object.values(PLATFORM_PERMISSIONS)) {
		// Tenant-side platform-admin permissions (branding read,
		// support consent) are org-scoped and DO belong to the
		// catalog; true platform.* scope never does.
		if (permission.startsWith("platform."))
			assert.equal(TENANT_MODULE_PERMISSIONS.includes(permission), false);
	}
	assert.equal(TENANT_MODULE_PERMISSIONS.includes("public"), false);
});

test("owner and admin resolve the full catalog; staff/customer unchanged", () => {
	assert.deepEqual(ROLE_PERMISSIONS.owner, TENANT_MODULE_PERMISSIONS);
	assert.deepEqual(ROLE_PERMISSIONS.admin, TENANT_MODULE_PERMISSIONS);
	assert.deepEqual(ROLE_PERMISSIONS.customer, []);
	const owner = permissionsForAccount(["owner"], []);
	for (const permission of [
		"reporting.read",
		"reporting.act",
		"bi.read",
		"bi.run",
		"executive.read",
		"executive.act",
		"user-accounts.manage",
		// Regression: B2B_SALES_PERMISSION (digit in the constant
		// name) and platform-seo's Require*Permission decorator
		// escaped the original scan, leaving the owner Forbidden
		// on b2b-sales and every platform-seo route.
		"b2b-sales.read",
		"b2b-sales.manage",
		"platform-seo.read",
		"platform-seo.manage",
		"architecture-operations.read",
	]) {
		assert.ok(owner.includes(permission), permission);
	}
});
