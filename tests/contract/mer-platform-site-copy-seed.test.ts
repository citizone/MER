import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
	InMemoryMerPlatformStore,
	MerPlatformService,
} from "../../packages/backend-modules/src/groups/system/modules/mer-platform/public";
import { SITE_COPY_LANDING_DEFAULT_DATA } from "../../packages/backend-modules/src/groups/system/modules/mer-platform/domain/site-copy-default";
import { landingText } from "../../apps/web/components/landing/locales";
import {
	MODULE_COUNT,
	formatRouteCount,
} from "../../apps/web/components/site/platform-stats";
import { resolveLandingCopy } from "../../apps/web/components/site/mer-platform";

/**
 * MER-010 site-copy seed: seedDefaults creates + publishes the
 * site-copy item (slug "landing", vi + en) with exactly the shipped
 * landing dictionary, so the public landing reads from the database.
 * Module/route counts stay {{moduleCount}}/{{routeCount}} tokens
 * resolved at render time. Idempotent; admin edits never overwritten;
 * invalid trees rejected; unpublished/missing content falls back to
 * the built-in dictionary field by field.
 */

function service() {
	return new MerPlatformService(new InMemoryMerPlatformStore());
}

test("backend seed default equals the shipped landing dictionary (counts as tokens)", () => {
	for (const locale of ["vi", "en"] as const) {
		const seeded = SITE_COPY_LANDING_DEFAULT_DATA[locale].copy.landing;
		assert.equal(
			Object.keys(seeded).length,
			Object.keys(landingText[locale]).length,
			`${locale} key count`,
		);
		for (const [key, value] of Object.entries(landingText[locale])) {
			const suffix = key.slice("mer.landing.".length);
			const expected = value
				.split(formatRouteCount(locale))
				.join("{{routeCount}}")
				.replace(new RegExp(`\\b${MODULE_COUNT}\\b`, "g"), "{{moduleCount}}");
			assert.equal(seeded[suffix], expected, `${locale} ${key}`);
		}
		// No baked counts anywhere in the seed.
		const serialized = JSON.stringify(seeded);
		assert.ok(!serialized.includes(formatRouteCount(locale)));
		assert.ok(!new RegExp(`\\b${MODULE_COUNT} module`).test(serialized));
	}
});

test("seedDefaults publishes landing vi+en and web copy resolves from DB", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });

	for (const locale of ["vi", "en"] as const) {
		const content = svc.publicContent("mercms", locale);
		const items = content.items["site-copy"];
		const landing = items.find((item) => item.slug === "landing");
		assert.ok(landing, `${locale} landing site-copy published`);
		assert.equal(landing.status, "published");
		const resolved = resolveLandingCopy(content as never, locale);
		assert.deepEqual(resolved, { ...landingText[locale] });
	}

	assert.equal(svc.seedDefaults(org).created, 0, "idempotent re-seed");
});

test("admin-edited landing copy is never overwritten by re-seed", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const items = svc.listItems(org, { kind: "site-copy" } as never) as {
		items?: { id: string; locale: string }[];
	};
	const vi = (items.items ?? []).find(
		(item) => item.locale === "vi" && (item as { slug?: string }).slug === "landing",
	);
	assert.ok(vi, "seeded vi item listed for admin");

	const edited = structuredClone(SITE_COPY_LANDING_DEFAULT_DATA.vi) as {
		version: number;
		copy: { landing: Record<string, string> };
	};
	edited.copy.landing.heroTitleA = "Tiêu đề admin đã sửa —";
	svc.updateItem(org, vi.id, { data: edited } as never, {
		actorId: "owner-1",
	});
	svc.seedDefaults(org, { actorId: "mer-platform-bootstrap" });

	const resolved = resolveLandingCopy(
		svc.publicContent("mercms", "vi") as never,
		"vi",
	);
	assert.equal(resolved["mer.landing.heroTitleA"], "Tiêu đề admin đã sửa —");
	// Untouched fields still resolve from the seeded tree.
	assert.equal(
		resolved["mer.landing.heroTitleB"],
		landingText.vi["mer.landing.heroTitleB"],
	);
});

test("validation rejects script, dangerous keys, non-text leaves and unknown fields", () => {
	const svc = service();
	const org = randomUUID();
	svc.seedDefaults(org, { actorId: "owner-1" });
	const base = {
		kind: "site-copy",
		slug: "landing-copy-test",
		locale: "vi",
		title: "Test",
	};
	const bad: Record<string, unknown>[] = [
		{ version: 1, copy: { landing: { heroTitleA: "<script>alert(1)</script>" } } },
		{ version: 1, copy: { landing: { ["__proto__"]: "x" } } },
		{ version: 1, copy: { landing: { heroTitleA: 42 } } },
		{ version: 1, copy: { landing: { heroTitleA: null } } },
		{ version: 1, copy: { "bad key!": { a: "x" } } },
		{ version: 1, copy: { landing: { heroTitleA: "x".repeat(4_001) } } },
		{ version: 1, copy: { landing: { a: { b: { c: { d: { e: { f: { g: "deep" } } } } } } } } },
		{ version: 1, copy: { landing: { heroTitleA: "ok" } }, evil: "field" },
		{ version: 1 },
		{ copy: "not-a-tree" },
	];
	for (const data of bad) {
		assert.throws(
			() => svc.createItem(org, { ...base, data } as never, { actorId: "owner-1" }),
			undefined,
			`rejects ${JSON.stringify(data).slice(0, 80)}`,
		);
	}
	// A small valid tree is accepted.
	const ok = svc.createItem(
		org,
		{
			...base,
			slug: "landing-copy-ok",
			data: { version: 1, copy: { landing: { heroTitleA: "Ổn —" }, list: ["a", "b"] } },
		} as never,
		{ actorId: "owner-1" },
	) as { id: string };
	assert.ok(ok.id);
});

test("fallback: unpublished/missing/invalid content renders built-in copy", () => {
	assert.deepEqual(resolveLandingCopy(null, "vi"), { ...landingText.vi });
	assert.deepEqual(resolveLandingCopy(undefined, "en"), { ...landingText.en });
	const invalid = {
		items: {
			"site-copy": [
				{
					slug: "landing",
					locale: "vi",
					data: {
						copy: {
							landing: {
								heroTitleA: "",
								heroTitleB: 123,
								unknownKey: "không được hiện",
							},
						},
					},
				},
			],
		},
	};
	assert.deepEqual(
		resolveLandingCopy(invalid as never, "vi"),
		{ ...landingText.vi },
		"empty/non-string/unknown fields keep fallback",
	);
});
