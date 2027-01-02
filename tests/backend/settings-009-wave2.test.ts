import assert from "node:assert/strict";
import test from "node:test";
import { mockProvidersAllowed } from "../../packages/backend-platform/src/settings";
import { SETTINGS_REGISTRY } from "../../packages/backend-modules/src/groups/system/modules/platform-core/domain/settings-registry";
import { MockChannelPublisher } from "../../packages/backend-modules/src/groups/ecommerce/modules/product-pim/application/mock-channel-publisher";
import { MockDebtReminderNotifier } from "../../packages/backend-modules/src/groups/finance/modules/finance-receivables/application/debt-reminder-notifier";
import { InMemoryIntegrationsInvoicingStore } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing-store";
import { IntegrationsInvoicingService } from "../../packages/backend-modules/src/groups/finance/modules/integrations-invoicing/application/integrations-invoicing.service";

const ORG = "11111111-1111-4111-8111-111111111111";

function withEnv(env: Record<string, string | undefined>, fn: () => void) {
	const previous = { ...process.env };
	for (const [key, value] of Object.entries(env)) {
		if (value === undefined) delete process.env[key];
		else process.env[key] = value;
	}
	try {
		fn();
	} finally {
		process.env = previous;
	}
}

test("wave2 registry: loyalty/payroll/trade-in defaults preserve hardcodes", () => {
	const byKey = new Map(SETTINGS_REGISTRY.map((d) => [d.key, d]));
	assert.equal(byKey.get("loyalty.vndPerPoint")?.defaultValue, 10000);
	assert.equal(byKey.get("loyalty.pointExpiryMonths")?.defaultValue, 12);
	assert.deepEqual(byKey.get("tradeIn.conditionFactors")?.defaultValue, {
		A: 0.85,
		B: 0.7,
		C: 0.5,
		D: 0.3,
	});
	const payroll = byKey.get("payroll.config")?.defaultValue as {
		personalDeduction: number;
		standardWorkingDays: number;
	};
	assert.equal(payroll.personalDeduction, 11_000_000);
	assert.equal(payroll.standardWorkingDays, 26);
	assert.ok(SETTINGS_REGISTRY.length >= 30);
});

test("mock gate: production off, explicit env on, dev on", () => {
	assert.equal(mockProvidersAllowed({ NODE_ENV: "production" }), false);
	assert.equal(
		mockProvidersAllowed({
			NODE_ENV: "production",
			MER_ALLOW_MOCK_PROVIDERS: "on",
		}),
		true,
	);
	assert.equal(mockProvidersAllowed({ NODE_ENV: "development" }), true);
	assert.equal(mockProvidersAllowed({}), true);
});

test("mock gate: channel publisher and debt reminder fail closed in production", () => {
	withEnv({ NODE_ENV: "production", MER_ALLOW_MOCK_PROVIDERS: undefined }, () => {
		assert.throws(
			() =>
				new MockChannelPublisher().publish({
					channel: "shopee",
					sku: "SKU-1",
				} as never),
			/No real channel publisher/,
		);
		const result = new MockDebtReminderNotifier().send({
			channel: "sms",
			counterpartyId: "c1",
			message: "pay please",
		});
		assert.equal(result.delivered, false);
		assert.equal(result.detail, "provider-not-configured");
	});
	withEnv({ NODE_ENV: "development" }, () => {
		const result = new MockDebtReminderNotifier().send({
			channel: "sms",
			counterpartyId: "c1",
			message: "pay please",
		});
		assert.equal(result.delivered, true);
	});
});

test("mock gate: e-invoice issuance refuses the mock adapter in production", () => {
	withEnv({ NODE_ENV: "production", MER_ALLOW_MOCK_PROVIDERS: undefined }, () => {
		const service = new IntegrationsInvoicingService(
			new InMemoryIntegrationsInvoicingStore(),
		);
		const draft = service.createEInvoiceDraft(ORG, {
			sourceType: "pos-order",
			sourceId: "order-1",
			subtotal: 1_000_000,
			vatAmount: 100_000,
		} as never);
		assert.throws(
			() => service.issueEInvoice(ORG, draft.id),
			/No real e-invoice provider/,
		);
		// Draft stays draft: no fake provider id was allocated.
		assert.equal(service.getEInvoice(ORG, draft.id).status, "draft");
	});
});
