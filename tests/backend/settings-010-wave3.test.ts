import assert from "node:assert/strict";
import test from "node:test";
import {
	getNumberSetting,
	registerSettingsReader,
	validateSettingDefinition,
} from "../../packages/backend-platform/src/settings";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import { SettingsService } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/settings.service";
import { SETTINGS_REGISTRY } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/settings-registry";
import { HttpWebhookDispatcher } from "../../packages/backend-modules/src/groups/system/modules/automation-api/application/webhook-dispatcher";

const ORG = "11111111-1111-4111-8111-111111111111";

/** Wave 3 (010 work 004): key -> former hard-coded value. */
const WAVE3_DEFAULTS: Record<string, number> = {
	"reviews.compareMaxItems": 4,
	"projects.defaultTaskMinutes": 60,
	"projects.dailyCapacityMinutes": 480,
	"projects.atRiskThresholdDays": 2,
	"aiCopilot.lowConfidenceThreshold": 0.8,
	"growth.churnFlagThreshold": 0.7,
	"growth.forecastMapeThreshold": 0.35,
	"growth.benchmarkMinCohort": 5,
	"growth.transferCostPerUnitVnd": 2000,
	"growth.costPerKmVnd": 5000,
	"realEstate.listingDays": 30,
	"realEstate.featuredDays": 7,
	"crm.winbackExclusionDays": 7,
	"payroll.standardDayMinutes": 480,
	"inventory.replenishmentCoverDays": 14,
	"inventory.salesWindowDays": 28,
	"social.slaResponseMinutes": 60,
	"pim.dataQualityThreshold": 80,
	"marketing.cartReminderIdleMinutes": 30,
	"marketing.cartReminderMaxCount": 3,
	"marketing.cartReminderMinIntervalHours": 24,
	"einvoice.draftOverdueHours": 24,
	"einvoice.pendingPaymentOverdueMinutes": 30,
	"automation.webhookMaxAttempts": 3,
};

test("wave3 registry: 24 long-tail defaults preserve former hardcodes", () => {
	const byKey = new Map(SETTINGS_REGISTRY.map((d) => [d.key, d]));
	assert.ok(SETTINGS_REGISTRY.length >= 54);
	assert.equal(byKey.size, SETTINGS_REGISTRY.length, "no duplicate keys");
	for (const [key, expected] of Object.entries(WAVE3_DEFAULTS)) {
		const definition = byKey.get(key);
		assert.ok(definition, `${key} declared`);
		assert.equal(definition.defaultValue, expected, `${key} default`);
		assert.deepEqual(validateSettingDefinition(definition), [], key);
		assert.ok(definition.labelVi.length > 0, `${key} labelVi`);
		assert.ok(definition.labelEn.length > 0, `${key} labelEn`);
	}
});

test("wave3 validation: out-of-range and non-integer values refused", () => {
	const service = new SettingsService(new InMemoryPlatformCoreStore());
	assert.throws(
		() => service.setSetting(ORG, "reviews.compareMaxItems", 0),
		/must be >= 1/,
	);
	assert.throws(
		() => service.setSetting(ORG, "reviews.compareMaxItems", 2.5),
		/must be an integer/,
	);
	assert.throws(
		() => service.setSetting(ORG, "growth.churnFlagThreshold", 1.5),
		/must be <= 1/,
	);
	assert.throws(
		() => service.setSetting(ORG, "automation.webhookMaxAttempts", 21),
		/must be <= 20/,
	);
	// Nothing was written: defaults still effective.
	assert.equal(
		service.getEffective(ORG, "reviews.compareMaxItems").value,
		4,
	);
	assert.equal(
		service.getEffective(ORG, "automation.webhookMaxAttempts").value,
		3,
	);
});

test("wave3 override: stored value reaches getNumberSetting readers", () => {
	const service = new SettingsService(new InMemoryPlatformCoreStore());
	service.setSetting(ORG, "realEstate.listingDays", 45, {
		actorId: "admin-1",
	});
	registerSettingsReader((orgId, key, branchId) => {
		try {
			return service.getEffective(orgId, key, branchId);
		} catch {
			return undefined;
		}
	});
	try {
		assert.equal(getNumberSetting(ORG, "realEstate.listingDays", 30), 45);
		assert.equal(
			getNumberSetting(
				"22222222-2222-4222-8222-222222222222",
				"realEstate.listingDays",
				30,
			),
			30,
		);
	} finally {
		registerSettingsReader(null);
	}
	assert.equal(getNumberSetting(ORG, "realEstate.listingDays", 30), 30);
});

test("wave3 behaviour: webhook attempts follow the setting", async () => {
	let calls = 0;
	const dispatcher = new HttpWebhookDispatcher({
		allowPrivateHosts: true,
		sleep: async () => {},
		fetchImpl: (async () => {
			calls += 1;
			return new Response("nope", { status: 500 });
		}) as typeof fetch,
	});
	const input = {
		url: "http://127.0.0.1:9/hook",
		secret: "test-secret",
		deliveryId: "delivery-1",
		envelope: {
			id: "event-1",
			type: "test.event",
			tenantId: ORG,
			apiVersion: "v1" as const,
			createdAt: new Date(0).toISOString(),
			data: {},
		},
	};
	// Default: 3 attempts (former hard-code).
	const byDefault = await dispatcher.dispatch(input);
	assert.equal(byDefault.attempts, 3);
	assert.equal(calls, 3);
	// Override to 1 attempt through the settings reader seam.
	const service = new SettingsService(new InMemoryPlatformCoreStore());
	service.setSetting(ORG, "automation.webhookMaxAttempts", 1);
	registerSettingsReader((orgId, key, branchId) => {
		try {
			return service.getEffective(orgId, key, branchId);
		} catch {
			return undefined;
		}
	});
	try {
		calls = 0;
		const overridden = await dispatcher.dispatch(input);
		assert.equal(overridden.attempts, 1);
		assert.equal(calls, 1);
	} finally {
		registerSettingsReader(null);
	}
});
