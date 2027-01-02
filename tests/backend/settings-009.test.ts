import assert from "node:assert/strict";
import test from "node:test";
import { AuditStore } from "../../packages/backend-platform/src/audit/audit-store";
import {
	getNumberSetting,
	registerSettingsReader,
} from "../../packages/backend-platform/src/settings";
import { InMemoryPlatformCoreStore } from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/platform-core-store";
import {
	SettingsService,
	type SettingChange,
} from "../../packages/backend-modules/src/groups/system/modules/platform-core/application/settings.service";
import { SETTINGS_REGISTRY } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/settings-registry";

const ORG = "11111111-1111-4111-8111-111111111111";
const ORG_B = "22222222-2222-4222-8222-222222222222";
const BRANCH = "33333333-3333-4333-8333-333333333333";

function makeStack() {
	const audit = new AuditStore();
	const mirrored: SettingChange[] = [];
	const service = new SettingsService(new InMemoryPlatformCoreStore(), {
		audit,
		mirror: (change) => mirrored.push(change),
	});
	return { audit, mirrored, service };
}

test("settings: registry defaults preserve former hard-coded values", () => {
	const { service } = makeStack();
	const vat = service.getEffective(ORG, "tax.defaultVatRate");
	assert.equal(vat.value, 0.1);
	assert.equal(vat.source, "default");
	assert.equal(
		service.getEffective(ORG, "checkout.sessionTtlMinutes").value,
		60,
	);
	assert.equal(service.getEffective(ORG, "pos.exchangeWindowDays").value, 30);
	assert.ok(SETTINGS_REGISTRY.length >= 16);
	// No duplicate keys, every default validates.
	assert.equal(
		new Set(SETTINGS_REGISTRY.map((d) => d.key)).size,
		SETTINGS_REGISTRY.length,
	);
});

test("settings: org override wins over default, other org untouched", () => {
	const { service, mirrored } = makeStack();
	const updated = service.setSetting(ORG, "tax.defaultVatRate", 0.08, {
		actorId: "admin-1",
	});
	assert.equal(updated.value, 0.08);
	assert.equal(updated.source, "org");
	assert.equal(updated.version, 1);
	assert.equal(service.getEffective(ORG_B, "tax.defaultVatRate").value, 0.1);
	assert.equal(mirrored.length, 1);
	assert.equal(mirrored[0]?.record?.value, 0.08);
	assert.equal(mirrored[0]?.history.before, null);
	assert.equal(mirrored[0]?.history.after, 0.08);
});

test("settings: branch override wins over org, reset falls back", () => {
	const { service } = makeStack();
	service.setSetting(ORG, "pos.exchangeWindowDays", 14);
	const branch = service.setSetting(ORG, "pos.exchangeWindowDays", 7, {
		branchId: BRANCH,
	});
	assert.equal(branch.value, 7);
	assert.equal(branch.source, "branch");
	assert.equal(service.getEffective(ORG, "pos.exchangeWindowDays").value, 14);
	const reset = service.resetSetting(ORG, "pos.exchangeWindowDays", {
		branchId: BRANCH,
	});
	assert.equal(reset.value, 14);
	assert.equal(reset.source, "org");
	const history = service.listHistory(ORG, {
		key: "pos.exchangeWindowDays",
	});
	assert.deepEqual(
		history.map((h) => h.action),
		["reset", "set", "set"],
	);
});

test("settings: validation refuses bad values and writes nothing", () => {
	const { service, mirrored } = makeStack();
	assert.throws(
		() => service.setSetting(ORG, "tax.defaultVatRate", 1.5),
		/must be <= 1/,
	);
	assert.throws(
		() => service.setSetting(ORG, "checkout.sessionTtlMinutes", 4.5),
		/must be an integer/,
	);
	assert.throws(
		() => service.setSetting(ORG, "tax.defaultVatRate", "10%"),
		/must be a finite number/,
	);
	assert.equal(service.getEffective(ORG, "tax.defaultVatRate").value, 0.1);
	assert.equal(mirrored.length, 0);
});

test("settings: undeclared and secret-shaped keys are refused", () => {
	const { service } = makeStack();
	assert.throws(
		() => service.setSetting(ORG, "tax.unknownRate", 0.1),
		/not declared/,
	);
	assert.throws(
		() => service.setSetting(ORG, "payment.apiSecret", "x"),
		/secrets are never settings/,
	);
	assert.throws(
		() => service.getEffective(ORG, "auth.sessionToken"),
		/secrets are never settings/,
	);
});

test("settings: scope wider than the definition is refused", () => {
	const { service } = makeStack();
	assert.throws(
		() =>
			service.setSetting(ORG, "tax.defaultVatRate", 0.08, {
				scope: "branch",
				branchId: BRANCH,
			}),
		/allows at most org scope/,
	);
	assert.throws(
		() =>
			service.setSetting(ORG, "pos.exchangeWindowDays", 7, {
				scope: "branch",
			}),
		/branchId is required/,
	);
});

test("settings: audit records before/after per key", () => {
	const { service, audit } = makeStack();
	service.setSetting(ORG, "b2b.quoteValidityDays", 30, {
		actorId: "admin-9",
	});
	service.setSetting(ORG, "b2b.quoteValidityDays", 45, {
		actorId: "admin-9",
	});
	const events = audit.query(ORG, {
		action: "platform.setting-updated",
	}).items;
	assert.equal(events.length, 2);
	const latest = events[0];
	assert.equal(latest?.objectId, "b2b.quoteValidityDays");
	assert.equal(
		(latest?.before as { value: unknown })?.value,
		30,
	);
	assert.equal((latest?.after as { value: unknown })?.value, 45);
});

test("settings: reader seam feeds getNumberSetting, fallback without it", () => {
	const { service } = makeStack();
	registerSettingsReader(null);
	assert.equal(getNumberSetting(ORG, "tax.defaultVatRate", 0.1), 0.1);
	registerSettingsReader(service.reader);
	try {
		assert.equal(getNumberSetting(ORG, "tax.defaultVatRate", 0.1), 0.1);
		service.setSetting(ORG, "tax.defaultVatRate", 0.05);
		assert.equal(getNumberSetting(ORG, "tax.defaultVatRate", 0.1), 0.05);
		assert.equal(getNumberSetting(ORG_B, "tax.defaultVatRate", 0.1), 0.1);
		assert.equal(getNumberSetting(ORG, "unknown.key", 42), 42);
	} finally {
		registerSettingsReader(null);
	}
});
