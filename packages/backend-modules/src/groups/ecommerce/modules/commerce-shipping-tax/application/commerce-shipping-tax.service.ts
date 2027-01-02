import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertBoolean,
	assertEnum,
	assertNonEmptyString,
	assertNumber,
	assertString,
	divideTo,
	normalizeSearchText,
	percentOf,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import {
	SHIPPING_METHOD_KINDS,
	type ShippingMethod,
	type ShippingMethodKind,
	type ShippingQuote,
	type ShippingQuoteInput,
	type ShippingQuoteOption,
	type ShippingTaxDashboard,
	type ShippingZone,
	type TaxCalculation,
	type TaxCalculationInput,
	type TaxClass,
	type TaxProvinceRate,
} from "../domain/commerce-shipping-tax";
import type { CommerceShippingTaxStore } from "./commerce-shipping-tax-store";

export interface CommerceShippingTaxServiceDeps {
	audit?: AuditStore;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit emission. */
	emitSideEffects?: boolean;
}

export interface ShippingZoneInput {
	name: string;
	provinces?: string[];
	active?: boolean;
	sortOrder?: number;
}

export interface ShippingMethodInput {
	zoneId?: string | null;
	name: string;
	kind: ShippingMethodKind;
	baseFeeVnd?: number;
	freeAboveVnd?: number | null;
	perKgFeeVnd?: number | null;
	minSubtotalVnd?: number | null;
	maxSubtotalVnd?: number | null;
	estimatedDaysMin?: number | null;
	estimatedDaysMax?: number | null;
	active?: boolean;
	sortOrder?: number;
}

export interface TaxClassInput {
	name: string;
	ratePercent: number;
	provinceRates?: TaxProvinceRate[];
	active?: boolean;
	sortOrder?: number;
}

const MAX_MONEY_VND = 1_000_000_000_000;
const MAX_WEIGHT_GRAM = 10_000_000;

function tenantKey(tenantId: string): string {
	return assertNonEmptyString(tenantId, "orgId").toLowerCase();
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Optional integer-VND field; null/undefined stay null, errors collect. */
function moneyField(
	v: FieldValidator,
	value: unknown,
	field: string,
): number | null {
	if (value === undefined || value === null) return null;
	let parsed: number | null = null;
	v.check(() => {
		parsed = assertNumber(value, field, {
			min: 0,
			max: MAX_MONEY_VND,
			integer: true,
		});
	});
	return parsed;
}

function sortOrderField(v: FieldValidator, value: unknown): number {
	if (value === undefined) return 0;
	let parsed = 0;
	v.check(() => {
		parsed = assertNumber(value, "sortOrder", {
			min: -100_000,
			max: 100_000,
			integer: true,
		});
	});
	return parsed;
}

function activeField(v: FieldValidator, value: unknown): boolean {
	if (value === undefined) return true;
	let parsed = true;
	v.check(() => {
		parsed = assertBoolean(value, "active");
	});
	return parsed;
}

function provincesField(v: FieldValidator, value: unknown): string[] {
	if (value === undefined) return [];
	if (!Array.isArray(value)) {
		v.add("provinces", "INVALID_TYPE", "provinces must be an array");
		return [];
	}
	if (value.length > 100) {
		v.add("provinces", "TOO_MANY", "provinces accepts at most 100 entries");
	}
	const seen = new Set<string>();
	const provinces: string[] = [];
	value.forEach((entry, index) => {
		v.check(() => {
			const province = assertString(entry, `provinces[${index}]`, {
				maxLength: 120,
			});
			const key = normalizeSearchText(province);
			if (!seen.has(key)) {
				seen.add(key);
				provinces.push(province);
			}
		});
	});
	return provinces;
}

/** Enum field collected through the validator; returns the fallback on error. */
function enumField<T extends string>(
	v: FieldValidator,
	value: unknown,
	field: string,
	allowed: readonly T[],
	fallback: T,
): T {
	let parsed: T = fallback;
	v.check(() => {
		parsed = assertEnum(value, field, allowed);
	});
	return parsed;
}

function bySortThenNewest<T extends { sortOrder: number; createdAt: number }>(
	a: T,
	b: T,
): number {
	return a.sortOrder - b.sortOrder || b.createdAt - a.createdAt;
}

/**
 * Commerce shipping & tax service: zone/method/tax-class CRUD plus the
 * two checkout-facing computations — shipping quote (which methods
 * serve this province/subtotal/weight, at what fee) and tax
 * calculation (inclusive or exclusive, province override aware).
 * Every write is validated as a whole (all field errors at once),
 * tenant-scoped, and audited.
 */
export class CommerceShippingTaxService {
	constructor(
		private readonly store: CommerceShippingTaxStore,
		private readonly deps: CommerceShippingTaxServiceDeps = {},
	) {}

	// ── Dashboard ─────────────────────────────────────────────────────

	dashboard(tenantId: string): ShippingTaxDashboard {
		const tenant = tenantKey(tenantId);
		const zones = this.store.listZones(tenant);
		const methods = this.store.listMethods(tenant);
		const taxClasses = this.store.listTaxClasses(tenant);
		return {
			zones: zones.length,
			activeZones: zones.filter((zone) => zone.active).length,
			methods: methods.length,
			activeMethods: methods.filter((method) => method.active).length,
			freeShippingMethods: methods.filter(
				(method) => method.active && method.freeAboveVnd !== null,
			).length,
			taxClasses: taxClasses.length,
			activeTaxClasses: taxClasses.filter((tax) => tax.active).length,
		};
	}

	// ── Shipping zones ────────────────────────────────────────────────

	createZone(
		tenantId: string,
		input: ShippingZoneInput,
		options: CallOptions = {},
	): ShippingZone {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseZoneInput(input);
		const now = Date.now();
		const zone: ShippingZone = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertZone(zone);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.zone-created",
			"shipping-zone",
			zone.id,
			this.zoneSnapshot(zone),
		);
		return zone;
	}

	listZones(
		tenantId: string,
		query: { search?: string } = {},
	): ShippingZone[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listZones(tenant)
			.filter(
				(zone) =>
					!search ||
					normalizeSearchText(zone.name).includes(search) ||
					zone.provinces.some((province) =>
						normalizeSearchText(province).includes(search),
					),
			)
			.sort(bySortThenNewest);
	}

	getZone(tenantId: string, zoneId: string): ShippingZone {
		const zone = this.store.getZone(tenantKey(tenantId), zoneId);
		if (!zone)
			throw new ApiError(
				"SHIPPING_ZONE_NOT_FOUND",
				"Shipping zone not found",
				404,
			);
		return zone;
	}

	updateZone(
		tenantId: string,
		zoneId: string,
		input: Partial<ShippingZoneInput>,
		options: CallOptions = {},
	): ShippingZone {
		const tenant = tenantKey(tenantId);
		const existing = this.getZone(tenant, zoneId);
		const parsed = this.parseZoneInput({ ...existing, ...input });
		const zone: ShippingZone = {
			...existing,
			...parsed,
			updatedAt: Date.now(),
		};
		this.store.updateZone(zone);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.zone-updated",
			"shipping-zone",
			zone.id,
			this.zoneSnapshot(zone),
			this.zoneSnapshot(existing),
		);
		return zone;
	}

	deleteZone(
		tenantId: string,
		zoneId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getZone(tenant, zoneId);
		const inUse = this.store
			.listMethods(tenant)
			.some((method) => method.zoneId === zoneId);
		if (inUse)
			throw new ApiError(
				"SHIPPING_ZONE_IN_USE",
				"Shipping zone still has methods; move or delete them first",
				409,
			);
		this.store.removeZone(tenant, zoneId);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.zone-deleted",
			"shipping-zone",
			zoneId,
			{ name: existing.name, deleted: true },
			this.zoneSnapshot(existing),
		);
		return { id: zoneId, deleted: true };
	}

	private parseZoneInput(
		input: ShippingZoneInput,
	): Omit<ShippingZone, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let name = "";
		v.check(() => {
			name = assertString(source.name, "name", { maxLength: 160 });
		});
		const provinces = provincesField(v, source.provinces);
		const active = activeField(v, source.active);
		const sortOrder = sortOrderField(v, source.sortOrder);
		v.throwIfInvalid();
		return { name, provinces, active, sortOrder };
	}

	// ── Shipping methods ──────────────────────────────────────────────

	createMethod(
		tenantId: string,
		input: ShippingMethodInput,
		options: CallOptions = {},
	): ShippingMethod {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseMethodInput(tenant, input);
		const now = Date.now();
		const method: ShippingMethod = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertMethod(method);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.method-created",
			"shipping-method",
			method.id,
			this.methodSnapshot(method),
		);
		return method;
	}

	listMethods(
		tenantId: string,
		query: { search?: string; zoneId?: string } = {},
	): ShippingMethod[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listMethods(tenant)
			.filter((method) => !query.zoneId || method.zoneId === query.zoneId)
			.filter(
				(method) =>
					!search ||
					normalizeSearchText(method.name).includes(search),
			)
			.sort(bySortThenNewest);
	}

	getMethod(tenantId: string, methodId: string): ShippingMethod {
		const method = this.store.getMethod(tenantKey(tenantId), methodId);
		if (!method)
			throw new ApiError(
				"SHIPPING_METHOD_NOT_FOUND",
				"Shipping method not found",
				404,
			);
		return method;
	}

	updateMethod(
		tenantId: string,
		methodId: string,
		input: Partial<ShippingMethodInput>,
		options: CallOptions = {},
	): ShippingMethod {
		const tenant = tenantKey(tenantId);
		const existing = this.getMethod(tenant, methodId);
		const parsed = this.parseMethodInput(tenant, { ...existing, ...input });
		const method: ShippingMethod = {
			...existing,
			...parsed,
			updatedAt: Date.now(),
		};
		this.store.updateMethod(method);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.method-updated",
			"shipping-method",
			method.id,
			this.methodSnapshot(method),
			this.methodSnapshot(existing),
		);
		return method;
	}

	deleteMethod(
		tenantId: string,
		methodId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getMethod(tenant, methodId);
		this.store.removeMethod(tenant, methodId);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.method-deleted",
			"shipping-method",
			methodId,
			{ name: existing.name, deleted: true },
			this.methodSnapshot(existing),
		);
		return { id: methodId, deleted: true };
	}

	private parseMethodInput(
		tenant: string,
		input: ShippingMethodInput,
	): Omit<ShippingMethod, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let name = "";
		v.check(() => {
			name = assertString(source.name, "name", { maxLength: 160 });
		});
		const kind = enumField(
			v,
			source.kind,
			"kind",
			SHIPPING_METHOD_KINDS,
			"flat",
		);
		let zoneId: string | null = null;
		if (source.zoneId !== undefined && source.zoneId !== null) {
			v.check(() => {
				zoneId = assertString(source.zoneId, "zoneId", {
					maxLength: 64,
				});
			});
			if (zoneId && !this.store.getZone(tenant, zoneId))
				v.add(
					"zoneId",
					"NOT_FOUND",
					"zoneId does not match a shipping zone",
				);
		}
		const baseFeeVnd = moneyField(v, source.baseFeeVnd, "baseFeeVnd") ?? 0;
		const freeAboveVnd = moneyField(v, source.freeAboveVnd, "freeAboveVnd");
		const perKgFeeVnd = moneyField(v, source.perKgFeeVnd, "perKgFeeVnd");
		const minSubtotalVnd = moneyField(
			v,
			source.minSubtotalVnd,
			"minSubtotalVnd",
		);
		const maxSubtotalVnd = moneyField(
			v,
			source.maxSubtotalVnd,
			"maxSubtotalVnd",
		);
		if (kind === "free" && freeAboveVnd === null)
			v.add(
				"freeAboveVnd",
				"REQUIRED",
				"freeAboveVnd is required for a free shipping method",
			);
		if (kind === "weight" && perKgFeeVnd === null)
			v.add(
				"perKgFeeVnd",
				"REQUIRED",
				"perKgFeeVnd is required for a weight-based method",
			);
		if (
			minSubtotalVnd !== null &&
			maxSubtotalVnd !== null &&
			maxSubtotalVnd < minSubtotalVnd
		)
			v.add(
				"maxSubtotalVnd",
				"OUT_OF_RANGE",
				"maxSubtotalVnd must be greater than or equal to minSubtotalVnd",
			);
		let estimatedDaysMin: number | null = null;
		let estimatedDaysMax: number | null = null;
		if (
			source.estimatedDaysMin !== undefined &&
			source.estimatedDaysMin !== null
		)
			v.check(() => {
				estimatedDaysMin = assertNumber(
					source.estimatedDaysMin,
					"estimatedDaysMin",
					{
						min: 0,
						max: 365,
						integer: true,
					},
				);
			});
		if (
			source.estimatedDaysMax !== undefined &&
			source.estimatedDaysMax !== null
		)
			v.check(() => {
				estimatedDaysMax = assertNumber(
					source.estimatedDaysMax,
					"estimatedDaysMax",
					{
						min: 0,
						max: 365,
						integer: true,
					},
				);
			});
		if (
			estimatedDaysMin !== null &&
			estimatedDaysMax !== null &&
			estimatedDaysMax < estimatedDaysMin
		)
			v.add(
				"estimatedDaysMax",
				"OUT_OF_RANGE",
				"estimatedDaysMax must be greater than or equal to estimatedDaysMin",
			);
		const active = activeField(v, source.active);
		const sortOrder = sortOrderField(v, source.sortOrder);
		v.throwIfInvalid();
		return {
			zoneId,
			name,
			kind,
			baseFeeVnd,
			freeAboveVnd,
			perKgFeeVnd,
			minSubtotalVnd,
			maxSubtotalVnd,
			estimatedDaysMin,
			estimatedDaysMax,
			active,
			sortOrder,
		};
	}

	// ── Shipping quote ────────────────────────────────────────────────

	/**
	 * Methods available for this order, cheapest first. Nationwide
	 * methods always quote; zoned methods quote only when the province
	 * matches an active zone (diacritic-insensitive). A "free" method
	 * below its threshold and an "order-value" method outside its band
	 * are not offered at all, mirroring Botble checkout behaviour.
	 */
	quoteShipping(tenantId: string, input: ShippingQuoteInput): ShippingQuote {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let subtotalVnd = 0;
		let weightGram = 0;
		let province: string | null = null;
		v.check(() => {
			subtotalVnd = assertNumber(source.subtotalVnd, "subtotalVnd", {
				min: 0,
				max: MAX_MONEY_VND,
				integer: true,
			});
		});
		if (source.weightGram !== undefined)
			v.check(() => {
				weightGram = assertNumber(source.weightGram, "weightGram", {
					min: 0,
					max: MAX_WEIGHT_GRAM,
					integer: true,
				});
			});
		if (source.province !== undefined && source.province !== null)
			v.check(() => {
				province = assertString(source.province, "province", {
					maxLength: 120,
				});
			});
		v.throwIfInvalid();

		const provinceKey = province ? normalizeSearchText(province) : null;
		const matchingZoneIds = new Set(
			this.store
				.listZones(tenant)
				.filter(
					(zone) =>
						zone.active &&
						provinceKey !== null &&
						zone.provinces.some(
							(entry) =>
								normalizeSearchText(entry) === provinceKey,
						),
				)
				.map((zone) => zone.id),
		);

		const options: ShippingQuoteOption[] = [];
		for (const method of this.store.listMethods(tenant)) {
			if (!method.active) continue;
			if (method.zoneId !== null && !matchingZoneIds.has(method.zoneId))
				continue;
			const fee = this.methodFee(method, subtotalVnd, weightGram);
			if (fee === null) continue;
			options.push({
				methodId: method.id,
				zoneId: method.zoneId,
				name: method.name,
				kind: method.kind,
				feeVnd: fee.feeVnd,
				freeApplied: fee.freeApplied,
				estimatedDaysMin: method.estimatedDaysMin,
				estimatedDaysMax: method.estimatedDaysMax,
			});
		}
		const sortOrderById = new Map(
			this.store
				.listMethods(tenant)
				.map((method) => [method.id, method.sortOrder]),
		);
		options.sort(
			(a, b) =>
				a.feeVnd - b.feeVnd ||
				(sortOrderById.get(a.methodId) ?? 0) -
					(sortOrderById.get(b.methodId) ?? 0) ||
				a.name.localeCompare(b.name),
		);
		return { subtotalVnd, weightGram, province, options };
	}

	/** Null when the method does not apply to this order at all. */
	private methodFee(
		method: ShippingMethod,
		subtotalVnd: number,
		weightGram: number,
	): { feeVnd: number; freeApplied: boolean } | null {
		if (method.freeAboveVnd !== null && subtotalVnd >= method.freeAboveVnd)
			return { feeVnd: 0, freeApplied: true };
		switch (method.kind) {
			case "free":
				return null;
			case "flat":
				return { feeVnd: method.baseFeeVnd, freeApplied: false };
			case "weight": {
				const kilograms = Math.ceil(weightGram / 1000);
				return {
					feeVnd:
						method.baseFeeVnd +
						kilograms * (method.perKgFeeVnd ?? 0),
					freeApplied: false,
				};
			}
			case "order-value": {
				if (
					method.minSubtotalVnd !== null &&
					subtotalVnd < method.minSubtotalVnd
				)
					return null;
				if (
					method.maxSubtotalVnd !== null &&
					subtotalVnd > method.maxSubtotalVnd
				)
					return null;
				return { feeVnd: method.baseFeeVnd, freeApplied: false };
			}
		}
	}

	// ── Tax classes ───────────────────────────────────────────────────

	createTaxClass(
		tenantId: string,
		input: TaxClassInput,
		options: CallOptions = {},
	): TaxClass {
		const tenant = tenantKey(tenantId);
		const parsed = this.parseTaxClassInput(input);
		const now = Date.now();
		const taxClass: TaxClass = {
			id: randomUUID(),
			tenantId: tenant,
			...parsed,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertTaxClass(taxClass);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.tax-class-created",
			"tax-class",
			taxClass.id,
			this.taxClassSnapshot(taxClass),
		);
		return taxClass;
	}

	listTaxClasses(
		tenantId: string,
		query: { search?: string } = {},
	): TaxClass[] {
		const tenant = tenantKey(tenantId);
		const search = normalizeSearchText(query.search ?? "");
		return this.store
			.listTaxClasses(tenant)
			.filter(
				(taxClass) =>
					!search ||
					normalizeSearchText(taxClass.name).includes(search),
			)
			.sort(bySortThenNewest);
	}

	getTaxClass(tenantId: string, taxClassId: string): TaxClass {
		const taxClass = this.store.getTaxClass(
			tenantKey(tenantId),
			taxClassId,
		);
		if (!taxClass)
			throw new ApiError(
				"TAX_CLASS_NOT_FOUND",
				"Tax class not found",
				404,
			);
		return taxClass;
	}

	updateTaxClass(
		tenantId: string,
		taxClassId: string,
		input: Partial<TaxClassInput>,
		options: CallOptions = {},
	): TaxClass {
		const tenant = tenantKey(tenantId);
		const existing = this.getTaxClass(tenant, taxClassId);
		const parsed = this.parseTaxClassInput({ ...existing, ...input });
		const taxClass: TaxClass = {
			...existing,
			...parsed,
			updatedAt: Date.now(),
		};
		this.store.updateTaxClass(taxClass);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.tax-class-updated",
			"tax-class",
			taxClass.id,
			this.taxClassSnapshot(taxClass),
			this.taxClassSnapshot(existing),
		);
		return taxClass;
	}

	deleteTaxClass(
		tenantId: string,
		taxClassId: string,
		options: CallOptions = {},
	): { id: string; deleted: true } {
		const tenant = tenantKey(tenantId);
		const existing = this.getTaxClass(tenant, taxClassId);
		this.store.removeTaxClass(tenant, taxClassId);
		this.audit(
			options,
			tenant,
			"commerce-shipping-tax.tax-class-deleted",
			"tax-class",
			taxClassId,
			{ name: existing.name, deleted: true },
			this.taxClassSnapshot(existing),
		);
		return { id: taxClassId, deleted: true };
	}

	private parseTaxClassInput(
		input: TaxClassInput,
	): Omit<TaxClass, "id" | "tenantId" | "createdAt" | "updatedAt"> {
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let name = "";
		let ratePercent = 0;
		v.check(() => {
			name = assertString(source.name, "name", { maxLength: 160 });
		});
		v.check(() => {
			ratePercent = assertNumber(source.ratePercent, "ratePercent", {
				min: 0,
				max: 100,
			});
		});
		const provinceRates: TaxProvinceRate[] = [];
		if (source.provinceRates !== undefined) {
			if (!Array.isArray(source.provinceRates)) {
				v.add(
					"provinceRates",
					"INVALID_TYPE",
					"provinceRates must be an array",
				);
			} else {
				if (source.provinceRates.length > 100)
					v.add(
						"provinceRates",
						"TOO_MANY",
						"provinceRates accepts at most 100 entries",
					);
				const seen = new Set<string>();
				source.provinceRates.forEach((entry, index) => {
					if (!isRecord(entry)) {
						v.add(
							`provinceRates[${index}]`,
							"INVALID_TYPE",
							"province rate must be an object",
						);
						return;
					}
					v.check(() => {
						const province = assertString(
							entry.province,
							`provinceRates[${index}].province`,
							{ maxLength: 120 },
						);
						const rate = assertNumber(
							entry.ratePercent,
							`provinceRates[${index}].ratePercent`,
							{ min: 0, max: 100 },
						);
						const key = normalizeSearchText(province);
						if (seen.has(key)) {
							v.add(
								`provinceRates[${index}].province`,
								"DUPLICATE",
								"province appears more than once",
							);
							return;
						}
						seen.add(key);
						provinceRates.push({ province, ratePercent: rate });
					});
				});
			}
		}
		const active = activeField(v, source.active);
		const sortOrder = sortOrderField(v, source.sortOrder);
		v.throwIfInvalid();
		return { name, ratePercent, provinceRates, active, sortOrder };
	}

	// ── Tax calculation ───────────────────────────────────────────────

	calculateTax(tenantId: string, input: TaxCalculationInput): TaxCalculation {
		const tenant = tenantKey(tenantId);
		const source: Record<string, unknown> = isRecord(input)
			? (input as Record<string, unknown>)
			: {};
		const v = new FieldValidator();
		let taxClassId = "";
		let amountVnd = 0;
		let province: string | null = null;
		let priceIncludesTax = false;
		v.check(() => {
			taxClassId = assertString(source.taxClassId, "taxClassId", {
				maxLength: 64,
			});
		});
		v.check(() => {
			amountVnd = assertNumber(source.amountVnd, "amountVnd", {
				min: 0,
				max: MAX_MONEY_VND,
				integer: true,
			});
		});
		if (source.province !== undefined && source.province !== null)
			v.check(() => {
				province = assertString(source.province, "province", {
					maxLength: 120,
				});
			});
		if (source.priceIncludesTax !== undefined)
			v.check(() => {
				priceIncludesTax = assertBoolean(
					source.priceIncludesTax,
					"priceIncludesTax",
				);
			});
		v.throwIfInvalid();

		const taxClass = this.getTaxClass(tenant, taxClassId);
		if (!taxClass.active)
			throw new ApiError(
				"TAX_CLASS_INACTIVE",
				"Tax class is inactive",
				422,
			);
		const provinceKey = province ? normalizeSearchText(province) : null;
		const override =
			provinceKey === null
				? undefined
				: taxClass.provinceRates.find(
						(entry) =>
							normalizeSearchText(entry.province) === provinceKey,
					);
		const ratePercent = override?.ratePercent ?? taxClass.ratePercent;
		let netVnd: number;
		let taxVnd: number;
		let grossVnd: number;
		if (priceIncludesTax) {
			grossVnd = amountVnd;
			netVnd = divideTo(amountVnd * 100, 100 + ratePercent);
			taxVnd = grossVnd - netVnd;
		} else {
			netVnd = amountVnd;
			taxVnd = percentOf(amountVnd, ratePercent);
			grossVnd = netVnd + taxVnd;
		}
		return {
			taxClassId,
			ratePercent,
			matchedProvince: override?.province ?? null,
			priceIncludesTax,
			netVnd,
			taxVnd,
			grossVnd,
		};
	}

	/** Allowlist snapshots for the audit trail (no tenant/timestamps). */
	private zoneSnapshot(zone: ShippingZone): Record<string, unknown> {
		return {
			name: zone.name,
			provinces: [...zone.provinces],
			active: zone.active,
			sortOrder: zone.sortOrder,
		};
	}

	private methodSnapshot(
		method: ShippingMethod,
	): Record<string, unknown> {
		return {
			name: method.name,
			kind: method.kind,
			zoneId: method.zoneId,
			baseFeeVnd: method.baseFeeVnd,
			freeAboveVnd: method.freeAboveVnd,
			perKgFeeVnd: method.perKgFeeVnd,
			minSubtotalVnd: method.minSubtotalVnd,
			maxSubtotalVnd: method.maxSubtotalVnd,
			estimatedDaysMin: method.estimatedDaysMin,
			estimatedDaysMax: method.estimatedDaysMax,
			active: method.active,
			sortOrder: method.sortOrder,
		};
	}

	private taxClassSnapshot(
		taxClass: TaxClass,
	): Record<string, unknown> {
		return {
			name: taxClass.name,
			ratePercent: taxClass.ratePercent,
			provinceRates: taxClass.provinceRates.map((rate) => ({
				province: rate.province,
				ratePercent: rate.ratePercent,
			})),
			active: taxClass.active,
			sortOrder: taxClass.sortOrder,
		};
	}

	private audit(
		options: CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after?: Record<string, unknown>,
		before?: Record<string, unknown>,
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId,
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "commerce-shipping-tax",
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
