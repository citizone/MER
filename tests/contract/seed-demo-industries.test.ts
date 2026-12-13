import assert from "node:assert/strict";
import test from "node:test";
import {
	DEMO_INDUSTRIES,
	computeSeedAggregates,
	generateSeedDataset,
	orderIssuesStock,
	orderRecognizesRevenue,
} from "../../apps/api/src/seed/generator";

/**
 * Industry demo pack gate: every demo industry (retail, fashion,
 * appliances, cosmetics, furniture, F&B, real estate, services, auto,
 * construction) must have a multi-level category tree, labelled demo
 * products/services with price + cost, demo customers and orders in
 * every lifecycle/payment state — with order totals reconciling to
 * line sums and stock plans never going negative. The pack is
 * additive: core natural keys keep their pre-pack shape so re-seeding
 * an existing org only adds the new industries.
 */

const ANCHOR = Date.UTC(2026, 11, 11);

test("industry pack: taxonomy, products and customers per industry", () => {
	for (const profile of ["small", "large"] as const) {
		const dataset = generateSeedDataset(profile, ANCHOR);
		assert.deepEqual(
			dataset.industries.map((i) => i.key),
			DEMO_INDUSTRIES.map((i) => i.key),
		);
		// Multi-level tree: roots, children and grandchildren per industry.
		const bySlug = new Map(dataset.categories.map((c) => [c.slug, c]));
		const depth = (slug: string): number => {
			let result = 0;
			let current = bySlug.get(slug);
			while (current?.parentSlug) {
				result += 1;
				current = bySlug.get(current.parentSlug);
			}
			return result;
		};
		for (const industry of DEMO_INDUSTRIES) {
			const categories = dataset.categories.filter(
				(c) => c.industryKey === industry.key,
			);
			assert.ok(
				categories.length >= 7,
				`${profile}/${industry.key}: only ${categories.length} categories`,
			);
			assert.ok(
				Math.max(...categories.map((c) => depth(c.slug))) >= 2,
				`${profile}/${industry.key}: category tree is not multi-level`,
			);
			const products = dataset.products.filter(
				(p) => p.industryKey === industry.key,
			);
			assert.ok(
				products.length >= 6,
				`${profile}/${industry.key}: only ${products.length} products`,
			);
			for (const product of products) {
				assert.ok(bySlug.has(product.categorySlug), product.sku);
				assert.ok(product.variants.length >= 1, product.sku);
				for (const variant of product.variants) {
					assert.ok(variant.price > 0, variant.sku);
					if (product.isIndustryDemo) {
						// Demo pack is always costed: profit reports reconcile.
						assert.ok(variant.costPrice !== null, variant.sku);
						assert.ok(
							(variant.costPrice as number) < variant.price,
							variant.sku,
						);
					}
				}
			}
		}
		// Demo-labelled pack: names, tags, attributes, customers.
		const demoProducts = dataset.products.filter((p) => p.isIndustryDemo);
		assert.ok(demoProducts.length >= 78, `${profile}: demo products`);
		for (const product of demoProducts) {
			assert.ok(product.sku.startsWith("MER-DEMO-"), product.sku);
			assert.ok(product.name.startsWith("[Demo]"), product.name);
			assert.ok(product.tags.includes("demo-nganh-hang"), product.sku);
			assert.equal(product.attributeValues.demo, "true", product.sku);
			assert.ok(product.description.includes("demo"), product.sku);
		}
		const demoCustomers = dataset.customers.filter((c) =>
			c.key.startsWith("cus-demo-"),
		);
		assert.equal(demoCustomers.length, dataset.config.industryCustomers);
		assert.ok(
			demoCustomers.every((c) => c.segment === "Khách demo đa ngành"),
		);
		// Natural keys are unique across core + demo slices.
		const skus = dataset.products.flatMap((p) => [
			p.sku,
			...p.variants.map((v) => v.sku),
		]);
		assert.equal(
			new Set(skus).size,
			skus.length,
			`${profile}: duplicate SKU`,
		);
		const phones = dataset.customers.map((c) => c.phone);
		assert.equal(
			new Set(phones).size,
			phones.length,
			`${profile}: duplicate customer phone`,
		);
		const slugs = dataset.categories.map((c) => c.slug);
		assert.equal(
			new Set(slugs).size,
			slugs.length,
			`${profile}: duplicate slug`,
		);
	}
});

test("industry pack: orders cover states and totals reconcile", () => {
	for (const profile of ["small", "large"] as const) {
		const dataset = generateSeedDataset(profile, ANCHOR);
		const demoOrders = dataset.orders.filter((o) =>
			o.key.startsWith("seed-demo-"),
		);
		assert.equal(demoOrders.length, dataset.config.industryOrders);
		const statuses = new Set(demoOrders.map((o) => o.status));
		for (const status of [
			"pending",
			"confirmed",
			"shipping",
			"delivered",
			"completed",
			"cancelled",
			"returned",
			"refunded",
			"partially-returned",
			"invoiced",
		] as const) {
			assert.ok(
				statuses.has(status),
				`${profile}: missing status ${status}`,
			);
		}
		const paymentStates = new Set(demoOrders.map((o) => o.paymentState));
		for (const state of ["paid", "unpaid", "partial", "overdue"] as const) {
			assert.ok(
				paymentStates.has(state),
				`${profile}: missing payment ${state}`,
			);
		}
		const channels = new Set(demoOrders.map((o) => o.channel));
		assert.deepEqual([...channels].sort(), [
			"b2b",
			"marketplace",
			"pos",
			"social",
			"web",
		]);
		// Every industry family sells: demo order lines touch every
		// industry that has demo products.
		const industryBySku = new Map(
			dataset.products.flatMap((p) =>
				p.variants.map((v) => [v.sku, p.industryKey] as const),
			),
		);
		const soldIndustries = new Set(
			demoOrders.flatMap((o) =>
				o.lines.map((l) => industryBySku.get(l.sku)),
			),
		);
		for (const industry of [
			"my-pham",
			"noi-that",
			"fnb",
			"bat-dong-san",
			"dich-vu",
			"o-to-xe-may",
			"xay-dung",
			"thoi-trang",
		]) {
			assert.ok(
				soldIndustries.has(industry),
				`${profile}: no ${industry} orders`,
			);
		}
		// Totals = line sums; POS discount allocated per line.
		for (const order of dataset.orders) {
			const lineSum = order.lines.reduce(
				(s, l) => s + l.quantity * l.unitPrice,
				0,
			);
			assert.equal(order.subtotal, lineSum, order.key);
			if (order.channel === "pos") {
				const lineDiscount = order.lines.reduce(
					(s, l) => s + l.discountAmount,
					0,
				);
				assert.equal(lineDiscount, order.discountTotal, order.key);
				assert.equal(
					order.total,
					order.subtotal - order.discountTotal,
					order.key,
				);
			} else {
				assert.equal(order.total, order.subtotal, order.key);
			}
			assert.ok(order.total > 0, order.key);
			assert.ok(
				order.refundAmount >= 0 && order.refundAmount <= order.total,
				order.key,
			);
		}
		// Revenue/profit aggregates stay plausible: COGS below net revenue.
		const aggregates = computeSeedAggregates(dataset.orders);
		assert.ok(aggregates.netRevenue > 0);
		assert.ok(aggregates.cogsKnown > 0);
		assert.ok(aggregates.cogsKnown < aggregates.netRevenue);
		const grossMargin =
			(aggregates.netRevenue - aggregates.cogsKnown) /
			aggregates.netRevenue;
		assert.ok(
			grossMargin > 0.05 && grossMargin < 0.6,
			`${profile}: gross margin ${grossMargin}`,
		);
	}
});

test("industry pack: stock plan covers demo SKUs, never negative", () => {
	const dataset = generateSeedDataset("small", ANCHOR);
	const demoSkus = new Set(
		dataset.products
			.filter((p) => p.isIndustryDemo)
			.flatMap((p) => p.variants.map((v) => v.sku)),
	);
	const demoStock = dataset.stockPlan.filter((e) => demoSkus.has(e.sku));
	// Multi-branch stock: every demo variant stocked somewhere, most in
	// at least two warehouses (primary + secondary or demand warehouse).
	const warehousesBySku = new Map<string, Set<string>>();
	for (const entry of demoStock) {
		assert.ok(entry.openingQty >= 0, entry.sku);
		assert.ok(entry.finalOnHand >= 0, entry.sku);
		assert.ok(entry.reserveQty <= entry.finalOnHand, entry.sku);
		const set = warehousesBySku.get(entry.sku) ?? new Set<string>();
		set.add(entry.warehouseCode);
		warehousesBySku.set(entry.sku, set);
	}
	assert.equal(warehousesBySku.size, demoSkus.size);
	const multiBranch = [...warehousesBySku.values()].filter(
		(s) => s.size >= 2,
	).length;
	assert.ok(
		multiBranch >= demoSkus.size * 0.8,
		`multi-branch ${multiBranch}`,
	);
	// Opening + replenishment - damaged - net issued = final on hand.
	const netIssued = new Map<string, number>();
	const central = dataset.warehouses[0]?.code;
	for (const order of dataset.orders) {
		if (!orderIssuesStock(order)) continue;
		const warehouseCode =
			order.channel === "pos" || order.channel === "b2b"
				? order.warehouseCode
				: central;
		for (const line of order.lines) {
			const key = `${warehouseCode}|${line.sku}`;
			netIssued.set(key, (netIssued.get(key) ?? 0) + line.quantity);
		}
		for (const line of order.returnLines) {
			const key = `${warehouseCode}|${line.sku}`;
			netIssued.set(key, (netIssued.get(key) ?? 0) - line.quantity);
		}
	}
	for (const entry of dataset.stockPlan) {
		const issued =
			netIssued.get(`${entry.warehouseCode}|${entry.sku}`) ?? 0;
		assert.equal(
			entry.openingQty +
				entry.replenishmentQty -
				entry.damagedQty -
				issued,
			entry.finalOnHand,
			`${entry.warehouseCode}|${entry.sku}`,
		);
	}
	// Demo purchase orders exist with their own key space and suppliers.
	const demoPos = dataset.purchaseOrders.filter((po) =>
		po.key.startsWith("seed-demo-po-"),
	);
	assert.ok(demoPos.length >= 8, `demo POs ${demoPos.length}`);
	assert.ok(demoPos.every((po) => po.status === "received"));
	const supplierCodes = new Set(dataset.suppliers.map((s) => s.code));
	for (const po of dataset.purchaseOrders) {
		assert.ok(supplierCodes.has(po.supplierCode), po.key);
		assert.ok(po.lines.length > 0, po.key);
	}
	// Recognized-revenue sanity per demo order (no phantom revenue).
	for (const order of dataset.orders) {
		if (order.status === "cancelled" || order.status === "pending") {
			assert.equal(orderRecognizesRevenue(order), false, order.key);
		}
	}
});

test("industry pack: additive keys keep core slice prefix-stable", () => {
	const small = generateSeedDataset("small", ANCHOR);
	const large = generateSeedDataset("large", ANCHOR);
	// Core products/customers/orders keep pre-pack key shapes and counts.
	assert.equal(
		small.products.filter((p) => !p.isIndustryDemo && !p.sku.startsWith("MER-REAL-")).length,
		small.config.products,
	);
	assert.equal(
		small.orders.filter((o) => o.key.startsWith("seed-rich-")).length,
		small.config.orders,
	);
	assert.equal(
		small.customers.filter((c) => c.key.startsWith("cus-rich-")).length,
		small.config.customers,
	);
	// Small demo slice is a subset of large by natural key.
	const largeDemoSkus = new Set(
		large.products.filter((p) => p.isIndustryDemo).map((p) => p.sku),
	);
	for (const product of small.products.filter((p) => p.isIndustryDemo)) {
		assert.ok(largeDemoSkus.has(product.sku), product.sku);
	}
	const largeDemoCustomers = new Set(
		large.customers
			.filter((c) => c.key.startsWith("cus-demo-"))
			.map((c) => c.key),
	);
	for (const customer of small.customers.filter((c) =>
		c.key.startsWith("cus-demo-"),
	)) {
		assert.ok(largeDemoCustomers.has(customer.key), customer.key);
	}
	// Deterministic across runs.
	const again = generateSeedDataset("small", ANCHOR);
	assert.deepEqual(again.orders, small.orders);
	assert.deepEqual(again.stockPlan, small.stockPlan);
	assert.deepEqual(again.purchaseOrders, small.purchaseOrders);
});
