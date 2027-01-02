import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { validateSettingDefinition } from "../../packages/backend-platform/src/settings";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { SettingsService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/settings.service";
import { SETTINGS_REGISTRY } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/settings-registry";

const ORG = "11111111-1111-4111-8111-111111111111";

/** Wave 4 (011 work 004): key -> former hard-coded value. */
const WAVE4_DEFAULTS: Record<string, number> = {
	"growth.forecastWindowDays": 28,
	"growth.forecastHorizonDays": 14,
	"growth.insightWindowDays": 180,
	"growth.transferWindowDays": 28,
	"growth.surplusCoverDays": 45,
	"growth.lowStockFallbackThreshold": 5,
	"growth.socialVariantCount": 3,
	"purchasing.defaultPaymentTermDays": 30,
	"crm.atRiskMinScore": 50,
	"assets.maintenanceDueWithinDays": 30,
	"assets.idleDays": 90,
	"hrm.attendanceSiteRadiusMeters": 200,
	"marketing.personalOfferValidDays": 14,
};

test("wave4 registry: 13 defaults preserve former hardcodes, registry now 67", () => {
	const byKey = new Map(SETTINGS_REGISTRY.map((d) => [d.key, d]));
	assert.equal(SETTINGS_REGISTRY.length, 67);
	assert.equal(byKey.size, SETTINGS_REGISTRY.length, "no duplicate keys");
	for (const [key, expected] of Object.entries(WAVE4_DEFAULTS)) {
		const definition = byKey.get(key);
		assert.ok(definition, `${key} declared`);
		assert.equal(definition.defaultValue, expected, `${key} default`);
		assert.deepEqual(validateSettingDefinition(definition), [], key);
		assert.ok(definition.labelVi.length > 0, `${key} labelVi`);
		assert.ok(definition.labelEn.length > 0, `${key} labelEn`);
	}
});

test("wave4 validation: out-of-range and non-integer values refused", () => {
	const service = new SettingsService(new InMemoryPlatformCoreStore());
	assert.throws(
		() => service.setSetting(ORG, "growth.forecastWindowDays", 6),
		/must be >= 7/,
	);
	assert.throws(
		() => service.setSetting(ORG, "crm.atRiskMinScore", 101),
		/must be <= 100/,
	);
	assert.throws(
		() => service.setSetting(ORG, "hrm.attendanceSiteRadiusMeters", 200.5),
		/must be an integer/,
	);
	assert.equal(
		service.getEffective(ORG, "growth.forecastWindowDays").value,
		28,
	);
});

test("no orphan registry keys: every key has a reader outside the registry", () => {
	const roots = ["packages/backend-modules/src", "apps"];
	const sources: string[] = [];
	const walk = (dir: string) => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			if (entry.name === "node_modules") continue;
			const path = join(dir, entry.name);
			if (entry.isDirectory()) walk(path);
			else if (entry.name.endsWith(".ts")) sources.push(path);
		}
	};
	for (const root of roots) walk(root);
	const corpus = sources
		.filter((path) => !path.endsWith("settings-registry.ts"))
		.map((path) => readFileSync(path, "utf8"))
		.join("\n");
	for (const definition of SETTINGS_REGISTRY) {
		assert.ok(
			corpus.includes(`"${definition.key}"`),
			`${definition.key} has a reader`,
		);
	}
});
