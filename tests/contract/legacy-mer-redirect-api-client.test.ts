import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

/**
 * Backend <-> frontend connection round (01/01/2027):
 * - legacy /mer/<section> placeholder routes redirect to the real
 *   /modules/<slug>/<section> screens instead of ComingSoon;
 * - packages/api-client schema is regenerated from the current
 *   OpenAPI (admin cart/checkout CRUD routes included);
 * - accounting related selects auto-load with a seeded default
 *   account instead of an empty option.
 */

const read = (path: string) => readFileSync(path, "utf8")
const renderer = read("frontend/src/components/mer/MerSectionRenderer.tsx")
const entityPage = read(
	"frontend/src/app/(with-layout)/mer/[section]/[...entity]/page.tsx",
)
const menus = read("frontend/src/config/module-menus.ts")
const schema = read("packages/api-client/src/schema.ts")
const openapi = JSON.parse(read("packages/contracts/openapi/v1.json"))
const accounting = read(
	"frontend/src/components/mer/accounting/AccountingSection.tsx",
)

test("legacy /mer sections redirect to real module screens, no placeholder", () => {
	assert.ok(
		!renderer.includes('from "@/components/mer/ComingSoon"') &&
			!renderer.includes("<ComingSoon"),
		"no ComingSoon placeholder rendered",
	)
	assert.match(renderer, /redirect\(target\)/)
	assert.match(renderer, /notFound\(\)/)
	const pairs = [...renderer.matchAll(/"?([\w-]+)"?: "([\w-]+)",/g)].map(
		(m) => [m[1], m[2]] as const,
	)
	assert.ok(pairs.length >= 35, `legacy map covers ${pairs.length} sections`)
	for (const [section, slug] of pairs) {
		assert.ok(
			menus.includes(`"slug": "${slug}"`),
			`/mer/${section} -> module ${slug} exists in MODULE_MENUS`,
		)
		assert.ok(
			menus.includes(`"path": "/modules/${slug}/`),
			`module ${slug} has a real section path`,
		)
	}
	// Entity deep-links keep their segments through the redirect.
	assert.match(entityPage, /entity=\{entity\}/)
	assert.match(renderer, /encodeURIComponent/)
})

test("api-client schema matches current OpenAPI surface", () => {
	const paths = Object.keys(openapi.paths)
	assert.ok(paths.length > 1300, `openapi paths ${paths.length}`)
	for (const path of paths) {
		assert.ok(schema.includes(`"${path}"`), `schema has ${path}`)
	}
	for (const path of [
		"/api/v1/orgs/{orgId}/commerce-cart/admin/carts/{cartId}/clear",
		"/api/v1/orgs/{orgId}/commerce-checkout/admin/sessions/{sessionId}/cancel",
	]) {
		assert.ok(schema.includes(`"${path}"`), `schema has new ${path}`)
	}
})

test("accounting selects default to the first seeded account", () => {
	assert.match(accounting, /accountCode: active\[0\]\.code/)
	assert.match(accounting, /accounts\[0\]\?\.code \?\? ""/)
	assert.match(accounting, /prev \|\| r\.items\[0\]\?\.code/)
	assert.ok(
		!accounting.includes('setLines([...lines, { accountCode: ""'),
		"new journal line is never empty by default",
	)
})
