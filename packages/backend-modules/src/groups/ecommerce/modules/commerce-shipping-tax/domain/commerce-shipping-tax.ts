/**
 * Commerce shipping & tax domain (Botble-style shipping/tax settings).
 *
 * A shipping zone groups the provinces a set of shipping methods
 * serves; a method with `zoneId: null` is nationwide. Methods price an
 * order four ways: flat rate, free shipping above a subtotal
 * threshold, by weight (base + per-kg), or by order value band. Any
 * method may also carry `freeAboveVnd`, which zeroes its fee once the
 * subtotal reaches the threshold (the classic "free shipping over X"
 * rule). Tax classes carry a default rate plus optional per-province
 * overrides; tax is computed inclusive or exclusive of the price.
 *
 * All money is integer VND. Timestamps are epoch milliseconds.
 */

export const SHIPPING_METHOD_KINDS = [
	"flat",
	"free",
	"weight",
	"order-value",
] as const;
export type ShippingMethodKind = (typeof SHIPPING_METHOD_KINDS)[number];

export interface ShippingZone {
	id: string;
	tenantId: string;
	name: string;
	/** Province/city names this zone serves (display names, matched
	 *  diacritic-insensitively at quote time). Empty = not yet mapped. */
	provinces: string[];
	active: boolean;
	sortOrder: number;
	createdAt: number;
	updatedAt: number;
}

export interface ShippingMethod {
	id: string;
	tenantId: string;
	/** Null = nationwide method, quoted for every province. */
	zoneId: string | null;
	name: string;
	kind: ShippingMethodKind;
	/** Flat fee; base fee for weight methods; band fee for order-value. */
	baseFeeVnd: number;
	/** Fee becomes 0 at/above this subtotal. Required for kind "free". */
	freeAboveVnd: number | null;
	/** Per started kilogram, kind "weight" only. */
	perKgFeeVnd: number | null;
	/** Order-value band, kind "order-value" only (null = unbounded). */
	minSubtotalVnd: number | null;
	maxSubtotalVnd: number | null;
	estimatedDaysMin: number | null;
	estimatedDaysMax: number | null;
	active: boolean;
	sortOrder: number;
	createdAt: number;
	updatedAt: number;
}

export interface TaxProvinceRate {
	province: string;
	ratePercent: number;
}

export interface TaxClass {
	id: string;
	tenantId: string;
	name: string;
	/** Default rate in percent, e.g. 10 for 10% VAT. */
	ratePercent: number;
	provinceRates: TaxProvinceRate[];
	active: boolean;
	sortOrder: number;
	createdAt: number;
	updatedAt: number;
}

export interface ShippingQuoteInput {
	subtotalVnd: number;
	weightGram?: number;
	province?: string;
}

export interface ShippingQuoteOption {
	methodId: string;
	zoneId: string | null;
	name: string;
	kind: ShippingMethodKind;
	feeVnd: number;
	/** True when freeAboveVnd zeroed the fee for this subtotal. */
	freeApplied: boolean;
	estimatedDaysMin: number | null;
	estimatedDaysMax: number | null;
}

export interface ShippingQuote {
	subtotalVnd: number;
	weightGram: number;
	province: string | null;
	options: ShippingQuoteOption[];
}

export interface TaxCalculationInput {
	taxClassId: string;
	amountVnd: number;
	province?: string;
	/** True when amountVnd already includes tax. */
	priceIncludesTax?: boolean;
}

export interface TaxCalculation {
	taxClassId: string;
	ratePercent: number;
	/** Province whose override rate was applied, if any. */
	matchedProvince: string | null;
	priceIncludesTax: boolean;
	netVnd: number;
	taxVnd: number;
	grossVnd: number;
}

export interface ShippingTaxDashboard {
	zones: number;
	activeZones: number;
	methods: number;
	activeMethods: number;
	freeShippingMethods: number;
	taxClasses: number;
	activeTaxClasses: number;
}
