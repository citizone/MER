import { randomUUID } from "node:crypto";
import {
	getNumberSetting,
	ApiError,
	assertNonEmptyString,
	createCorrelationId,
	paginate,
	parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import type { DomainEventEnvelope } from "@mer/backend-platform/src/events/event-registry";
import { CustomerCrmService } from "../../customer-crm/public";
import type {
	BasketLine,
	CampaignStatus,
	CampaignType,
	CartReminder,
	CartSession,
	CartSessionStatus,
	DiscountLine,
	FlashReservation,
	FlashSaleItem,
	GiftLine,
	PromoCampaign,
	PromoRule,
	PromotionEvaluation,
	PromotionUsage,
	Voucher,
	VoucherRedemption,
} from "../domain/marketing-automation";
import type { MarketingAutomationStore } from "./marketing-automation-store";

export interface MarketingAutomationServiceDeps {
	audit?: AuditStore;
	outbox?: OutboxStore;
	crm?: CustomerCrmService;
}

export interface CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit + event emission. */
	emitSideEffects?: boolean;
}

export interface EvaluateContext {
	channel?: string;
	paymentMethod?: string;
	customerId?: string;
	/** CRM segments of the customer; resolved via CRM when omitted. */
	customerSegmentIds?: string[];
	voucherCode?: string;
	/** Evaluation instant (epoch ms); defaults to now. */
	at?: number;
}

function assertMoney(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isInteger(value) ||
		value < 0 ||
		value > 999_999_999_999
	) {
		throw new ApiError(
			"INVALID_AMOUNT",
			`${field} must be a non-negative integer amount (VND)`,
			400,
		);
	}
	return value;
}

function assertPositiveInt(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
		throw new ApiError(
			"INVALID_QUANTITY",
			`${field} must be a positive integer`,
			400,
		);
	}
	return value;
}

function assertPercent(value: unknown, field: string): number {
	if (
		typeof value !== "number" ||
		!Number.isFinite(value) ||
		value <= 0 ||
		value > 100
	) {
		throw new ApiError(
			"INVALID_PERCENT",
			`${field} must be a percent between 0 (exclusive) and 100`,
			400,
		);
	}
	return value;
}

function assertTimestamp(value: unknown, field: string): number {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
		throw new ApiError(
			"INVALID_TIMESTAMP",
			`${field} must be epoch milliseconds`,
			400,
		);
	}
	return value;
}

function lineSubtotal(line: BasketLine): number {
	return line.quantity * line.unitPrice;
}

function scopedSubtotal(lines: BasketLine[], skus?: string[]): number {
	return lines
		.filter(
			(line) =>
				skus === undefined ||
				skus.length === 0 ||
				skus.includes(line.sku),
		)
		.reduce((sum, line) => sum + lineSubtotal(line), 0);
}

/**
 * Marketing automation application service (MKT): the promotion and
 * voucher engine (GAP-04) plus flash-sale campaigns with slot quotas
 * (GAP-07).
 *
 * The engine is deliberately a calculator, not a cashier: POS and
 * omnichannel hand it a basket and a context, it answers with the
 * ordered discount lines, the gifts earned and the payable amount, and
 * the sale itself stays with the caller. Stacking order is fixed and
 * documented — campaigns evaluate in priority order against the
 * remaining amount, a non-stackable campaign blocks every later
 * campaign once it has granted a discount, and a voucher always
 * evaluates last on what is left. Every discount is capped twice: by
 * its own rule cap and by the remaining basket amount.
 */
const registeredOutboxes = new WeakSet<OutboxStore>();

export class MarketingAutomationService {
	constructor(
		private readonly store: MarketingAutomationStore,
		private readonly deps: MarketingAutomationServiceDeps = {},
	) {}

	/**
	 * Subscribes the purchase handlers of the abandoned-cart journey
	 * (MKT-ABANDON-01): a completed POS order or an imported
	 * omnichannel order converts the customer's open carts, which
	 * stops their reminders. Registration is idempotent per outbox
	 * instance (the shared-backbone pattern).
	 */
	registerOutboxHandlers(outbox: OutboxStore): void {
		if (registeredOutboxes.has(outbox)) return;
		registeredOutboxes.add(outbox);
		outbox.subscribe("pos.order-completed", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"pos.order-completed">
			).payload;
			this.convertOpenCarts(envelope.tenantId, {
				customerId: payload.customerId,
				orderReference: payload.orderId,
			});
		});
		outbox.subscribe("omni.order-imported", (envelope) => {
			const payload = (
				envelope as DomainEventEnvelope<"omni.order-imported">
			).payload;
			this.convertOpenCarts(envelope.tenantId, {
				customerId: payload.customerId,
				orderReference: payload.orderId,
			});
		});
	}

	// ── Campaigns ───────────────────────────────────────────────────────

	createCampaign(
		tenantId: string,
		input: {
			name: string;
			type?: CampaignType;
			channels?: string[];
			startsAt: number;
			endsAt: number;
			priority?: number;
			stackable?: boolean;
			budgetCap?: number;
			rules: PromoRule[];
		},
		options: CallOptions = {},
	): PromoCampaign {
		const name = assertNonEmptyString(input.name, "name");
		const startsAt = assertTimestamp(input.startsAt, "startsAt");
		const endsAt = assertTimestamp(input.endsAt, "endsAt");
		if (endsAt <= startsAt) {
			throw new ApiError(
				"INVALID_CAMPAIGN_WINDOW",
				"endsAt must be after startsAt",
				400,
			);
		}
		if (!Array.isArray(input.rules) || input.rules.length === 0) {
			throw new ApiError(
				"CAMPAIGN_RULES_REQUIRED",
				"A campaign needs at least one promotion rule",
				400,
			);
		}
		for (const rule of input.rules) this.assertRule(rule);
		const now = Date.now();
		const campaign: PromoCampaign = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			name,
			type: input.type ?? "promotion",
			channels: input.channels ?? [],
			status: "draft",
			startsAt,
			endsAt,
			priority: input.priority ?? 100,
			stackable: input.stackable ?? true,
			budgetCap:
				input.budgetCap !== undefined
					? assertMoney(input.budgetCap, "budgetCap")
					: undefined,
			budgetSpent: 0,
			rules: input.rules,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertCampaign(campaign);
		this.audit(
			tenantId,
			options,
			"marketing-automation.campaign-created",
			campaign.id,
			this.snapshot(campaign),
		);
		return campaign;
	}

	listCampaigns(
		tenantId: string,
		filter: { status?: CampaignStatus; type?: CampaignType } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<PromoCampaign> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCampaigns(tenantId)
			.filter((campaign) => {
				if (
					filter.status !== undefined &&
					campaign.status !== filter.status
				)
					return false;
				if (filter.type !== undefined && campaign.type !== filter.type)
					return false;
				return true;
			})
			.reverse() // same-ms rows: latest inserted first
			.sort((a, b) => b.createdAt - a.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getCampaign(tenantId: string, campaignId: string): PromoCampaign {
		const campaign = this.store.findCampaign(tenantId, campaignId);
		if (!campaign) {
			throw new ApiError("CAMPAIGN_NOT_FOUND", "Campaign not found", 404);
		}
		return campaign;
	}

	updateCampaign(
		tenantId: string,
		campaignId: string,
		patch: {
			name?: string;
			channels?: string[];
			startsAt?: number;
			endsAt?: number;
			priority?: number;
			stackable?: boolean;
			budgetCap?: number;
			rules?: PromoRule[];
		},
		options: CallOptions = {},
	): PromoCampaign {
		const campaign = this.getCampaign(tenantId, campaignId);
		if (campaign.status === "ended") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.campaign-updated",
				campaign.id,
				{ ...patch, reasonCode: "CAMPAIGN_ENDED" },
				this.snapshot(campaign),
				"denied",
			);
			throw new ApiError(
				"CAMPAIGN_ENDED",
				"An ended campaign can no longer be changed",
				409,
				{ campaignId },
			);
		}
		if (patch.rules !== undefined) {
			if (patch.rules.length === 0) {
				throw new ApiError(
					"CAMPAIGN_RULES_REQUIRED",
					"A campaign needs at least one promotion rule",
					400,
				);
			}
			for (const rule of patch.rules) this.assertRule(rule);
		}
		const startsAt =
			patch.startsAt !== undefined
				? assertTimestamp(patch.startsAt, "startsAt")
				: campaign.startsAt;
		const endsAt =
			patch.endsAt !== undefined
				? assertTimestamp(patch.endsAt, "endsAt")
				: campaign.endsAt;
		if (endsAt <= startsAt) {
			throw new ApiError(
				"INVALID_CAMPAIGN_WINDOW",
				"endsAt must be after startsAt",
				400,
			);
		}
		const updated: PromoCampaign = {
			...campaign,
			name:
				patch.name !== undefined
					? assertNonEmptyString(patch.name, "name")
					: campaign.name,
			channels: patch.channels ?? campaign.channels,
			startsAt,
			endsAt,
			priority: patch.priority ?? campaign.priority,
			stackable: patch.stackable ?? campaign.stackable,
			budgetCap:
				patch.budgetCap !== undefined
					? assertMoney(patch.budgetCap, "budgetCap")
					: campaign.budgetCap,
			rules: patch.rules ?? campaign.rules,
			updatedAt: Date.now(),
		};
		this.store.updateCampaign(updated);
		this.audit(
			tenantId,
			options,
			"marketing-automation.campaign-updated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(campaign),
		);
		return updated;
	}

	activateCampaign(
		tenantId: string,
		campaignId: string,
		options: CallOptions = {},
	): PromoCampaign {
		const campaign = this.getCampaign(tenantId, campaignId);
		if (campaign.status === "ended") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.campaign-activated",
				campaign.id,
				{ status: "active", reasonCode: "CAMPAIGN_ENDED" },
				this.snapshot(campaign),
				"denied",
			);
			throw new ApiError(
				"CAMPAIGN_ENDED",
				"An ended campaign cannot be activated",
				409,
				{ campaignId },
			);
		}
		if (campaign.status === "active") return campaign;
		const updated: PromoCampaign = {
			...campaign,
			status: "active",
			updatedAt: Date.now(),
		};
		this.store.updateCampaign(updated);
		const correlationId = options.correlationId ?? createCorrelationId();
		this.audit(
			tenantId,
			options,
			"marketing-automation.campaign-activated",
			updated.id,
			this.snapshot(updated),
			this.snapshot(campaign),
		);
		if (options.emitSideEffects !== false) {
			this.deps.outbox?.append({
				eventId: `mkt.campaign-activated:${updated.id}`,
				type: "mkt.campaign-activated",
				tenantId: updated.tenantId,
				correlationId,
				actorId: options.actorId,
				payload: {
					campaignId: updated.id,
					name: updated.name,
					campaignType: updated.type,
				},
			});
		}
		return updated;
	}

	pauseCampaign(
		tenantId: string,
		campaignId: string,
		options: CallOptions = {},
	): PromoCampaign {
		return this.transitionCampaign(tenantId, campaignId, "paused", options);
	}

	endCampaign(
		tenantId: string,
		campaignId: string,
		options: CallOptions = {},
	): PromoCampaign {
		return this.transitionCampaign(tenantId, campaignId, "ended", options);
	}

	// ── Vouchers ────────────────────────────────────────────────────────

	createVoucher(
		tenantId: string,
		input: {
			code: string;
			campaignId?: string;
			discountKind: "percent" | "fixed";
			percentOff?: number;
			fixedOff?: number;
			maxDiscount?: number;
			minSubtotal?: number;
			maxUses: number;
			perCustomerLimit?: number;
			startsAt?: number;
			endsAt?: number;
		},
		options: CallOptions = {},
	): Voucher {
		const code = assertNonEmptyString(input.code, "code")
			.trim()
			.toUpperCase();
		const existingVoucher = this.store.findVoucherByCode(tenantId, code);
		if (existingVoucher) {
			this.audit(
				tenantId,
				options,
				"marketing-automation.voucher-created",
				existingVoucher.id,
				{
					codeLast4: code.slice(-4),
					discountKind: input.discountKind,
					reasonCode: "VOUCHER_CODE_TAKEN",
				},
				this.snapshot(existingVoucher),
				"denied",
			);
			throw new ApiError(
				"VOUCHER_CODE_TAKEN",
				`Voucher code ${code} already exists for this tenant`,
				409,
				{ code },
			);
		}
		if (input.campaignId) this.getCampaign(tenantId, input.campaignId);
		if (input.discountKind === "percent") {
			assertPercent(input.percentOff, "percentOff");
		} else {
			assertMoney(input.fixedOff, "fixedOff");
			if (input.fixedOff === 0) {
				throw new ApiError(
					"INVALID_AMOUNT",
					"fixedOff must be greater than zero",
					400,
				);
			}
		}
		const now = Date.now();
		const voucher: Voucher = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			code,
			campaignId: input.campaignId,
			discountKind: input.discountKind,
			percentOff: input.percentOff,
			fixedOff: input.fixedOff,
			maxDiscount:
				input.maxDiscount !== undefined
					? assertMoney(input.maxDiscount, "maxDiscount")
					: undefined,
			minSubtotal:
				input.minSubtotal !== undefined
					? assertMoney(input.minSubtotal, "minSubtotal")
					: undefined,
			maxUses: assertPositiveInt(input.maxUses, "maxUses"),
			usedCount: 0,
			perCustomerLimit:
				input.perCustomerLimit !== undefined
					? assertPositiveInt(
							input.perCustomerLimit,
							"perCustomerLimit",
						)
					: 1,
			startsAt:
				input.startsAt !== undefined
					? assertTimestamp(input.startsAt, "startsAt")
					: undefined,
			endsAt:
				input.endsAt !== undefined
					? assertTimestamp(input.endsAt, "endsAt")
					: undefined,
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertVoucher(voucher);
		this.audit(
			tenantId,
			options,
			"marketing-automation.voucher-created",
			voucher.id,
			this.snapshot(voucher),
		);
		return voucher;
	}

	listVouchers(
		tenantId: string,
		filter: { status?: Voucher["status"] } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<Voucher> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listVouchers(tenantId)
			.filter(
				(voucher) =>
					filter.status === undefined ||
					voucher.status === filter.status,
			)
			.sort((a, b) => a.createdAt - b.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	getVoucher(tenantId: string, voucherId: string): Voucher {
		const voucher = this.store.findVoucher(tenantId, voucherId);
		if (!voucher) {
			throw new ApiError("VOUCHER_NOT_FOUND", "Voucher not found", 404);
		}
		return voucher;
	}

	disableVoucher(
		tenantId: string,
		voucherId: string,
		options: CallOptions = {},
	): Voucher {
		const voucher = this.getVoucher(tenantId, voucherId);
		if (voucher.status === "disabled") return voucher;
		const updated: Voucher = {
			...voucher,
			status: "disabled",
			updatedAt: Date.now(),
		};
		this.store.updateVoucher(updated);
		this.audit(
			tenantId,
			options,
			"marketing-automation.voucher-disabled",
			updated.id,
			this.snapshot(updated),
			this.snapshot(voucher),
		);
		return updated;
	}

	/**
	 * Records a voucher redemption against a finished sale. Idempotent
	 * by (voucher, orderReference): retrying the same sale returns the
	 * original redemption and never double-counts usage.
	 */
	redeemVoucher(
		tenantId: string,
		input: {
			code: string;
			customerId?: string;
			orderReference: string;
			discount: number;
			at?: number;
		},
		options: CallOptions = {},
	): VoucherRedemption {
		const code = assertNonEmptyString(input.code, "code");
		assertNonEmptyString(input.orderReference, "orderReference");
		const voucher = this.store.findVoucherByCode(tenantId, code);
		if (!voucher) {
			throw new ApiError("VOUCHER_NOT_FOUND", "Voucher not found", 404);
		}
		const existing = this.store
			.listRedemptions(tenantId)
			.find(
				(redemption) =>
					redemption.voucherId === voucher.id &&
					redemption.orderReference === input.orderReference,
			);
		if (existing) return existing;
		const at = input.at ?? Date.now();
		this.assertVoucherUsable(
			tenantId,
			voucher,
			input.customerId,
			at,
			options,
			input.orderReference,
			input.discount,
		);
		const discount = assertMoney(input.discount, "discount");
		const redemption: VoucherRedemption = {
			id: randomUUID(),
			tenantId: voucher.tenantId,
			voucherId: voucher.id,
			customerId: input.customerId,
			orderReference: assertNonEmptyString(
				input.orderReference,
				"orderReference",
			),
			discount,
			redeemedAt: at,
		};
		this.store.insertRedemption(redemption);
		this.store.updateVoucher({
			...voucher,
			usedCount: voucher.usedCount + 1,
			updatedAt: Date.now(),
		});
		this.audit(
			tenantId,
			options,
			"marketing-automation.voucher-redeemed",
			voucher.id,
			{
				...this.snapshot(redemption),
				voucher: {
					...this.snapshot(voucher),
					usedCount: voucher.usedCount + 1,
				},
			},
			this.snapshot(voucher),
		);
		return redemption;
	}

	listRedemptions(
		tenantId: string,
		filter: { voucherId?: string; customerId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<VoucherRedemption> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listRedemptions(tenantId)
			.filter((redemption) => {
				if (
					filter.voucherId !== undefined &&
					redemption.voucherId !== filter.voucherId
				)
					return false;
				if (
					filter.customerId !== undefined &&
					redemption.customerId !== filter.customerId
				)
					return false;
				return true;
			})
			.sort((a, b) => a.redeemedAt - b.redeemedAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	// ── Flash sales (GAP-07) ────────────────────────────────────────────

	createFlashSaleItem(
		tenantId: string,
		input: {
			campaignId: string;
			sku: string;
			campaignPrice: number;
			quota: number;
		},
		options: CallOptions = {},
	): FlashSaleItem {
		const campaign = this.getCampaign(tenantId, input.campaignId);
		if (campaign.type !== "flash-sale") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-item-created",
				campaign.id,
				{
					sku: input.sku,
					campaignPrice: input.campaignPrice,
					quota: input.quota,
					reasonCode: "CAMPAIGN_NOT_FLASH_SALE",
				},
				this.snapshot(campaign),
				"denied",
			);
			throw new ApiError(
				"CAMPAIGN_NOT_FLASH_SALE",
				"Flash sale items belong to a flash-sale campaign",
				400,
				{ campaignId: campaign.id },
			);
		}
		const sku = assertNonEmptyString(input.sku, "sku");
		const duplicate = this.store
			.listFlashItems(tenantId)
			.find(
				(item) => item.campaignId === campaign.id && item.sku === sku,
			);
		if (duplicate) {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-item-created",
				duplicate.id,
				{
					campaignId: campaign.id,
					sku,
					campaignPrice: input.campaignPrice,
					quota: input.quota,
					reasonCode: "FLASH_ITEM_EXISTS",
				},
				this.snapshot(duplicate),
				"denied",
			);
			throw new ApiError(
				"FLASH_ITEM_EXISTS",
				"This campaign already has a flash item for the SKU",
				409,
				{ campaignId: campaign.id, sku },
			);
		}
		const now = Date.now();
		const item: FlashSaleItem = {
			id: randomUUID(),
			tenantId: campaign.tenantId,
			campaignId: campaign.id,
			sku,
			campaignPrice: assertMoney(input.campaignPrice, "campaignPrice"),
			quota: assertPositiveInt(input.quota, "quota"),
			reserved: 0,
			sold: 0,
			soldOutNotified: false,
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertFlashItem(item);
		this.audit(
			tenantId,
			options,
			"marketing-automation.flash-item-created",
			item.id,
			this.snapshot(item),
			this.snapshot(campaign),
		);
		return item;
	}

	listFlashSaleItems(
		tenantId: string,
		filter: { campaignId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<FlashSaleItem & { remaining: number }> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listFlashItems(tenantId)
			.filter(
				(item) =>
					filter.campaignId === undefined ||
					item.campaignId === filter.campaignId,
			)
			.sort((a, b) => a.createdAt - b.createdAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize).map((item) => ({
				...item,
				remaining: item.quota - item.sold - item.reserved,
			})),
			matched.length,
			query,
		);
	}

	getFlashSaleItem(tenantId: string, itemId: string): FlashSaleItem {
		const item = this.store.findFlashItem(tenantId, itemId);
		if (!item) {
			throw new ApiError(
				"FLASH_ITEM_NOT_FOUND",
				"Flash sale item not found",
				404,
			);
		}
		return item;
	}

	/**
	 * Holds slots for an in-flight checkout. Idempotent by
	 * (item, orderReference): the same checkout asking twice gets its
	 * original reservation back instead of eating the quota twice.
	 */
	reserveFlashSale(
		tenantId: string,
		itemId: string,
		input: { quantity: number; orderReference: string },
		options: CallOptions = {},
	): FlashReservation {
		const item = this.getFlashSaleItem(tenantId, itemId);
		const orderReference = assertNonEmptyString(
			input.orderReference,
			"orderReference",
		);
		const existing = this.store
			.listReservations(tenantId)
			.find(
				(reservation) =>
					reservation.itemId === item.id &&
					reservation.orderReference === orderReference &&
					reservation.status === "reserved",
			);
		if (existing) return existing;
		const campaign = this.getCampaign(tenantId, item.campaignId);
		if (campaign.status !== "active") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-reserved",
				item.id,
				{
					orderReference,
					quantity: input.quantity,
					campaignStatus: campaign.status,
					reasonCode: "FLASH_SALE_NOT_ACTIVE",
				},
				this.snapshot(item),
				"denied",
			);
			throw new ApiError(
				"FLASH_SALE_NOT_ACTIVE",
				"The flash sale campaign is not active",
				409,
				{ campaignId: campaign.id, status: campaign.status },
			);
		}
		const quantity = assertPositiveInt(input.quantity, "quantity");
		const remaining = item.quota - item.sold - item.reserved;
		if (quantity > remaining) {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-reserved",
				item.id,
				{
					orderReference,
					quantity,
					remaining,
					reasonCode: "FLASH_SALE_SOLD_OUT",
				},
				this.snapshot(item),
				"denied",
			);
			throw new ApiError(
				"FLASH_SALE_SOLD_OUT",
				"Not enough flash sale slots left",
				409,
				{ itemId: item.id, remaining },
			);
		}
		const now = Date.now();
		const reservation: FlashReservation = {
			id: randomUUID(),
			tenantId: item.tenantId,
			itemId: item.id,
			quantity,
			orderReference,
			status: "reserved",
			createdAt: now,
			updatedAt: now,
		};
		this.store.insertReservation(reservation);
		this.store.updateFlashItem({
			...item,
			reserved: item.reserved + quantity,
			updatedAt: now,
		});
		this.audit(
			tenantId,
			options,
			"marketing-automation.flash-reserved",
			item.id,
			{
				...this.snapshot(reservation),
				item: {
					...this.snapshot(item),
					reserved: item.reserved + quantity,
				},
			},
			this.snapshot(item),
		);
		return reservation;
	}

	/** Converts a reservation into sold slots; emits sold-out once. */
	confirmFlashSaleReservation(
		tenantId: string,
		reservationId: string,
		options: CallOptions = {},
	): FlashReservation {
		const reservation = this.getReservation(tenantId, reservationId);
		if (reservation.status === "confirmed") return reservation;
		if (reservation.status !== "reserved") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-confirmed",
				reservation.itemId,
				{
					reservationId,
					status: "confirmed",
					reasonCode: "RESERVATION_NOT_CONFIRMABLE",
				},
				this.snapshot(reservation),
				"denied",
			);
			throw new ApiError(
				"RESERVATION_NOT_CONFIRMABLE",
				`Reservation in status ${reservation.status} cannot be confirmed`,
				409,
				{ reservationId, status: reservation.status },
			);
		}
		const item = this.getFlashSaleItem(tenantId, reservation.itemId);
		const updatedItem: FlashSaleItem = {
			...item,
			reserved: item.reserved - reservation.quantity,
			sold: item.sold + reservation.quantity,
			updatedAt: Date.now(),
		};
		const confirmed: FlashReservation = {
			...reservation,
			status: "confirmed",
			updatedAt: Date.now(),
		};
		this.store.updateReservation(confirmed);
		const correlationId = options.correlationId ?? createCorrelationId();
		if (
			updatedItem.sold >= updatedItem.quota &&
			!updatedItem.soldOutNotified
		) {
			updatedItem.soldOutNotified = true;
			if (options.emitSideEffects !== false) {
				this.deps.outbox?.append({
					eventId: `mkt.flash-sale-sold-out:${updatedItem.id}`,
					type: "mkt.flash-sale-sold-out",
					tenantId: updatedItem.tenantId,
					correlationId,
					actorId: options.actorId,
					payload: {
						campaignId: updatedItem.campaignId,
						itemId: updatedItem.id,
						sku: updatedItem.sku,
						quota: updatedItem.quota,
						sold: updatedItem.sold,
					},
				});
			}
		}
		this.store.updateFlashItem(updatedItem);
		this.audit(
			tenantId,
			options,
			"marketing-automation.flash-confirmed",
			item.id,
			{ ...this.snapshot(confirmed), item: this.snapshot(updatedItem) },
			{ ...this.snapshot(reservation), item: this.snapshot(item) },
		);
		return confirmed;
	}

	/** Releases held slots back to the campaign (abandoned checkout). */
	releaseFlashSaleReservation(
		tenantId: string,
		reservationId: string,
		options: CallOptions = {},
	): FlashReservation {
		const reservation = this.getReservation(tenantId, reservationId);
		if (reservation.status === "released") return reservation;
		if (reservation.status !== "reserved") {
			this.audit(
				tenantId,
				options,
				"marketing-automation.flash-released",
				reservation.itemId,
				{
					reservationId,
					status: "released",
					reasonCode: "RESERVATION_NOT_RELEASABLE",
				},
				this.snapshot(reservation),
				"denied",
			);
			throw new ApiError(
				"RESERVATION_NOT_RELEASABLE",
				`Reservation in status ${reservation.status} cannot be released`,
				409,
				{ reservationId, status: reservation.status },
			);
		}
		const item = this.getFlashSaleItem(tenantId, reservation.itemId);
		this.store.updateFlashItem({
			...item,
			reserved: item.reserved - reservation.quantity,
			updatedAt: Date.now(),
		});
		const released: FlashReservation = {
			...reservation,
			status: "released",
			updatedAt: Date.now(),
		};
		this.store.updateReservation(released);
		this.audit(
			tenantId,
			options,
			"marketing-automation.flash-released",
			item.id,
			{
				...this.snapshot(released),
				item: {
					...this.snapshot(item),
					reserved: item.reserved - reservation.quantity,
				},
			},
			{ ...this.snapshot(reservation), item: this.snapshot(item) },
		);
		return released;
	}

	// ── Promotion engine (GAP-04) ───────────────────────────────────────

	/**
	 * Evaluates a basket against every active campaign and, last, the
	 * voucher in the context. Pure: it never mutates usage counters —
	 * the caller records the redemption with `redeemVoucher` once the
	 * sale is final.
	 */
	evaluatePromotions(
		tenantId: string,
		lines: BasketLine[],
		context: EvaluateContext = {},
	): PromotionEvaluation {
		if (!Array.isArray(lines) || lines.length === 0) {
			throw new ApiError(
				"BASKET_EMPTY",
				"Cannot evaluate promotions for an empty basket",
				400,
			);
		}
		for (const line of lines) {
			if (!line || typeof line !== "object") {
				throw new ApiError(
					"INVALID_LINE",
					"Each basket line must be an object",
					400,
				);
			}
			assertNonEmptyString(line.sku, "sku");
			assertPositiveInt(line.quantity, "quantity");
			assertMoney(line.unitPrice, "unitPrice");
		}
		const at = context.at ?? Date.now();
		const subtotal = lines.reduce(
			(sum, line) => sum + lineSubtotal(line),
			0,
		);
		const segmentIds = this.resolveSegmentIds(tenantId, context);
		const discounts: DiscountLine[] = [];
		const gifts: GiftLine[] = [];
		let remaining = subtotal;
		let blockedByNonStackable = false;

		const campaigns = this.store
			.listCampaigns(tenantId)
			.filter((campaign) => {
				if (campaign.type !== "promotion") return false;
				if (campaign.status !== "active") return false;
				if (
					campaign.budgetCap !== undefined &&
					campaign.budgetSpent >= campaign.budgetCap
				)
					return false;
				if (at < campaign.startsAt || at > campaign.endsAt)
					return false;
				if (
					campaign.channels.length > 0 &&
					(context.channel === undefined ||
						!campaign.channels.includes(context.channel))
				)
					return false;
				return true;
			})
			.sort(
				(a, b) => a.priority - b.priority || a.createdAt - b.createdAt,
			);

		for (const campaign of campaigns) {
			if (blockedByNonStackable) break;
			let campaignDiscount = 0;
			for (const rule of campaign.rules) {
				const outcome = this.evaluateRule(rule, {
					lines,
					subtotal,
					remaining,
					paymentMethod: context.paymentMethod,
					segmentIds,
				});
				if (outcome.gift) {
					gifts.push({ ...outcome.gift, campaignId: campaign.id });
				}
				let amount = outcome.amount;
				if (campaign.budgetCap !== undefined) {
					// MKT-PROMO-01: never grant past the campaign's
					// remaining budget, even mid-basket.
					const budgetLeft =
						campaign.budgetCap -
						campaign.budgetSpent -
						campaignDiscount;
					amount = Math.min(amount, Math.max(budgetLeft, 0));
				}
				if (amount > 0) {
					discounts.push({
						source: "campaign",
						campaignId: campaign.id,
						ruleKind: rule.kind,
						description: `${campaign.name} (${rule.kind})`,
						descriptionKey: "mer.system.marketing.campaignDiscount",
						descriptionParams: { v0: campaign.name },
						descriptionRuleKindKey: `mer.system.marketing.ruleKind.${rule.kind}`,
						amount,
					});
					remaining -= amount;
					campaignDiscount += amount;
				}
			}
			if (campaignDiscount > 0 && !campaign.stackable) {
				blockedByNonStackable = true;
			}
		}

		if (context.voucherCode) {
			const voucher = this.store.findVoucherByCode(
				tenantId,
				context.voucherCode,
			);
			if (voucher) {
				const usable = this.tryVoucherUsable(
					tenantId,
					voucher,
					context.customerId,
					at,
				);
				if (
					usable &&
					(voucher.minSubtotal === undefined ||
						subtotal >= voucher.minSubtotal)
				) {
					let amount =
						voucher.discountKind === "percent"
							? Math.floor(
									(remaining * (voucher.percentOff ?? 0)) /
										100,
								)
							: (voucher.fixedOff ?? 0);
					if (voucher.maxDiscount !== undefined) {
						amount = Math.min(amount, voucher.maxDiscount);
					}
					amount = Math.min(amount, remaining);
					if (amount > 0) {
						discounts.push({
							source: "voucher",
							voucherId: voucher.id,
							ruleKind: "voucher",
							description: `Voucher ${voucher.code}`,
							descriptionKey:
								"mer.system.marketing.voucherDiscount",
							descriptionParams: { v0: voucher.code },
							amount,
						});
						remaining -= amount;
					}
				}
			}
		}

		const totalDiscount = subtotal - remaining;
		return {
			subtotal,
			discounts,
			gifts,
			totalDiscount,
			payable: remaining,
		};
	}

	// ── Internals ───────────────────────────────────────────────────────

	private evaluateRule(
		rule: PromoRule,
		basket: {
			lines: BasketLine[];
			subtotal: number;
			remaining: number;
			paymentMethod?: string;
			segmentIds: string[];
		},
	): { amount: number; gift?: GiftLine } {
		if (
			rule.segmentId !== undefined &&
			!basket.segmentIds.includes(rule.segmentId)
		) {
			return { amount: 0 };
		}
		if (
			rule.minSubtotal !== undefined &&
			basket.subtotal < rule.minSubtotal
		) {
			return { amount: 0 };
		}
		let amount = 0;
		switch (rule.kind) {
			case "percent": {
				const base = Math.min(
					scopedSubtotal(basket.lines, rule.productSkus),
					basket.remaining,
				);
				amount = Math.floor((base * (rule.percentOff ?? 0)) / 100);
				break;
			}
			case "fixed": {
				amount = rule.fixedOff ?? 0;
				break;
			}
			case "gift": {
				if (rule.giftSku) {
					return {
						amount: 0,
						gift: {
							campaignId: "",
							sku: rule.giftSku,
							quantity: rule.giftQuantity ?? 1,
						},
					};
				}
				return { amount: 0 };
			}
			case "bundle": {
				const bundleSkus = rule.bundleSkus ?? [];
				const complete =
					bundleSkus.length > 0 &&
					bundleSkus.every((sku) =>
						basket.lines.some((line) => line.sku === sku),
					);
				if (!complete) return { amount: 0 };
				const base = Math.min(
					scopedSubtotal(basket.lines, bundleSkus),
					basket.remaining,
				);
				amount = Math.floor((base * (rule.percentOff ?? 0)) / 100);
				break;
			}
			case "payment-method": {
				if (
					rule.paymentMethod === undefined ||
					basket.paymentMethod !== rule.paymentMethod
				) {
					return { amount: 0 };
				}
				if (rule.percentOff !== undefined) {
					amount = Math.floor(
						(basket.remaining * rule.percentOff) / 100,
					);
				} else {
					amount = rule.fixedOff ?? 0;
				}
				break;
			}
		}
		if (rule.maxDiscount !== undefined) {
			amount = Math.min(amount, rule.maxDiscount);
		}
		return { amount: Math.min(amount, basket.remaining) };
	}

	private resolveSegmentIds(
		tenantId: string,
		context: EvaluateContext,
	): string[] {
		if (context.customerSegmentIds !== undefined) {
			return context.customerSegmentIds;
		}
		if (context.customerId && this.deps.crm) {
			try {
				return this.deps.crm.resolveCustomer(
					tenantId,
					context.customerId,
				).segmentIds;
			} catch {
				return [];
			}
		}
		return [];
	}

	private assertVoucherUsable(
		tenantId: string,
		voucher: Voucher,
		customerId: string | undefined,
		at: number,
		options: CallOptions = {},
		orderReference?: string,
		discount?: number,
	): void {
		if (!this.tryVoucherUsable(tenantId, voucher, customerId, at)) {
			this.audit(
				tenantId,
				options,
				"marketing-automation.voucher-redeemed",
				voucher.id,
				{
					customerId,
					orderReference,
					discount,
					at,
					reasonCode: "VOUCHER_NOT_USABLE",
				},
				this.snapshot(voucher),
				"denied",
			);
			throw new ApiError(
				"VOUCHER_NOT_USABLE",
				"Voucher is disabled, expired, exhausted or over the per-customer limit",
				409,
				{ voucherId: voucher.id, code: voucher.code },
			);
		}
	}

	private tryVoucherUsable(
		tenantId: string,
		voucher: Voucher,
		customerId: string | undefined,
		at: number,
	): boolean {
		if (voucher.status !== "active") return false;
		if (voucher.startsAt !== undefined && at < voucher.startsAt)
			return false;
		if (voucher.endsAt !== undefined && at > voucher.endsAt) return false;
		if (voucher.usedCount >= voucher.maxUses) return false;
		if (customerId !== undefined) {
			const usedByCustomer = this.store
				.listRedemptions(tenantId)
				.filter(
					(redemption) =>
						redemption.voucherId === voucher.id &&
						redemption.customerId === customerId,
				).length;
			if (usedByCustomer >= voucher.perCustomerLimit) return false;
		}
		return true;
	}

	private getReservation(
		tenantId: string,
		reservationId: string,
	): FlashReservation {
		const reservation = this.store.findReservation(tenantId, reservationId);
		if (!reservation) {
			throw new ApiError(
				"RESERVATION_NOT_FOUND",
				"Flash sale reservation not found",
				404,
			);
		}
		return reservation;
	}

	private transitionCampaign(
		tenantId: string,
		campaignId: string,
		status: CampaignStatus,
		options: CallOptions,
	): PromoCampaign {
		const campaign = this.getCampaign(tenantId, campaignId);
		if (campaign.status === status) return campaign;
		if (campaign.status === "ended") {
			this.audit(
				tenantId,
				options,
				`marketing-automation.campaign-${status}`,
				campaign.id,
				{ status, reasonCode: "CAMPAIGN_ENDED" },
				this.snapshot(campaign),
				"denied",
			);
			throw new ApiError(
				"CAMPAIGN_ENDED",
				"An ended campaign cannot change status",
				409,
				{ campaignId },
			);
		}
		const updated: PromoCampaign = {
			...campaign,
			status,
			updatedAt: Date.now(),
		};
		this.store.updateCampaign(updated);
		this.audit(
			tenantId,
			options,
			`marketing-automation.campaign-${status}`,
			updated.id,
			this.snapshot(updated),
			this.snapshot(campaign),
		);
		return updated;
	}

	private assertRule(rule: PromoRule): void {
		if (!rule || typeof rule !== "object") {
			throw new ApiError(
				"INVALID_RULE",
				"Each promotion rule must be an object",
				400,
			);
		}
		switch (rule.kind) {
			case "percent":
				assertPercent(rule.percentOff, "percentOff");
				break;
			case "fixed":
				if (rule.fixedOff === undefined || rule.fixedOff <= 0) {
					throw new ApiError(
						"INVALID_AMOUNT",
						"fixed rules need a positive fixedOff",
						400,
					);
				}
				break;
			case "gift":
				assertNonEmptyString(rule.giftSku, "giftSku");
				break;
			case "bundle":
				if (!rule.bundleSkus || rule.bundleSkus.length === 0) {
					throw new ApiError(
						"INVALID_RULE",
						"bundle rules need bundleSkus",
						400,
					);
				}
				assertPercent(rule.percentOff, "percentOff");
				break;
			case "payment-method":
				assertNonEmptyString(rule.paymentMethod, "paymentMethod");
				if (
					rule.percentOff === undefined &&
					rule.fixedOff === undefined
				) {
					throw new ApiError(
						"INVALID_RULE",
						"payment-method rules need percentOff or fixedOff",
						400,
					);
				}
				if (rule.percentOff !== undefined) {
					assertPercent(rule.percentOff, "percentOff");
				}
				break;
			default:
				throw new ApiError(
					"INVALID_RULE",
					`Unknown promotion rule kind: ${String(rule.kind)}`,
					400,
				);
		}
		if (rule.maxDiscount !== undefined) {
			assertMoney(rule.maxDiscount, "maxDiscount");
		}
		if (rule.minSubtotal !== undefined) {
			assertMoney(rule.minSubtotal, "minSubtotal");
		}
	}

	// ── Campaign budget cap (MKT-PROMO-01) ──────────────────────────────

	/**
	 * Records the campaign discounts a finished sale actually granted
	 * (the counterpart of `redeemVoucher` for campaigns): each grant
	 * is added to the campaign's recorded spend, and the moment the
	 * spend reaches the budget cap the campaign stops — the stop is
	 * stamped on the campaign (`budgetExhaustedAt`) and written to the
	 * audit log. Idempotent per campaign + order reference, so a
	 * retried checkout never double-counts its discounts.
	 */
	recordPromotionUsage(
		tenantId: string,
		input: {
			orderReference: string;
			usages: { campaignId: string; amount: number }[];
		},
		options: CallOptions = {},
	): { usages: PromotionUsage[]; stoppedCampaignIds: string[] } {
		const orderReference = assertNonEmptyString(
			input.orderReference,
			"orderReference",
		);
		const recorded: PromotionUsage[] = [];
		const stoppedCampaignIds: string[] = [];
		for (const entry of input.usages ?? []) {
			const campaign = this.getCampaign(tenantId, entry.campaignId);
			const existing = this.store
				.listUsages(tenantId)
				.find(
					(usage) =>
						usage.campaignId === campaign.id &&
						usage.orderReference === orderReference,
				);
			if (existing) {
				recorded.push(existing);
				continue;
			}
			const amount = assertMoney(entry.amount, "amount");
			const usage: PromotionUsage = {
				id: randomUUID(),
				tenantId: campaign.tenantId,
				campaignId: campaign.id,
				orderReference,
				amount,
				recordedAt: Date.now(),
			};
			this.store.insertUsage(usage);
			recorded.push(usage);
			const budgetSpent = campaign.budgetSpent + amount;
			const exhausted =
				campaign.budgetCap !== undefined &&
				budgetSpent >= campaign.budgetCap;
			this.store.updateCampaign({
				...campaign,
				budgetSpent,
				budgetExhaustedAt: exhausted
					? (campaign.budgetExhaustedAt ?? Date.now())
					: campaign.budgetExhaustedAt,
				updatedAt: Date.now(),
			});
			this.audit(
				tenantId,
				options,
				"marketing-automation.promotion-usage-recorded",
				campaign.id,
				{
					...this.snapshot(usage),
					budgetSpent,
					budgetCap: campaign.budgetCap,
				},
				this.snapshot(campaign),
			);
			if (exhausted && campaign.budgetExhaustedAt === undefined) {
				stoppedCampaignIds.push(campaign.id);
				this.audit(
					tenantId,
					options,
					"marketing-automation.campaign-budget-exhausted",
					campaign.id,
					{
						...this.snapshot(campaign),
						budgetSpent,
						orderReference,
					},
					this.snapshot(campaign),
				);
			}
		}
		return { usages: recorded, stoppedCampaignIds };
	}

	/** The budget log of one campaign: cap, spend, remaining, grants. */
	getCampaignBudgetLog(
		tenantId: string,
		campaignId: string,
	): {
		campaignId: string;
		budgetCap?: number;
		budgetSpent: number;
		budgetRemaining?: number;
		budgetExhaustedAt?: number;
		usages: PromotionUsage[];
	} {
		const campaign = this.getCampaign(tenantId, campaignId);
		return {
			campaignId: campaign.id,
			budgetCap: campaign.budgetCap,
			budgetSpent: campaign.budgetSpent,
			budgetRemaining:
				campaign.budgetCap !== undefined
					? Math.max(campaign.budgetCap - campaign.budgetSpent, 0)
					: undefined,
			budgetExhaustedAt: campaign.budgetExhaustedAt,
			usages: this.store
				.listUsages(tenantId)
				.filter((usage) => usage.campaignId === campaign.id)
				.sort((a, b) => a.recordedAt - b.recordedAt),
		};
	}

	// ── Abandoned-cart journey (MKT-ABANDON-01) ─────────────────────────

	/**
	 * Reports cart activity from a sales channel: the customer's open
	 * cart on that channel is created or refreshed (lines + total +
	 * activity clock). A converted cart is never resurrected — a new
	 * activity after a purchase opens a fresh cart.
	 */
	recordCartActivity(
		tenantId: string,
		input: {
			customerId?: string;
			channel: string;
			externalCartId?: string;
			lines: BasketLine[];
			at?: number;
		},
		options: CallOptions = {},
	): CartSession {
		const channel = assertNonEmptyString(input.channel, "channel");
		if (!Array.isArray(input.lines) || input.lines.length === 0) {
			throw new ApiError(
				"CART_EMPTY",
				"Cart activity needs at least one line",
				400,
			);
		}
		for (const line of input.lines) {
			assertNonEmptyString(line.sku, "sku");
			assertMoney(line.unitPrice, "unitPrice");
		}
		const at = input.at ?? Date.now();
		const total = input.lines.reduce(
			(sum, line) => sum + line.quantity * line.unitPrice,
			0,
		);
		const existing = input.customerId
			? this.store.findOpenCart(tenantId, input.customerId, channel)
			: undefined;
		if (existing) {
			const updated: CartSession = {
				...existing,
				externalCartId: input.externalCartId ?? existing.externalCartId,
				lines: input.lines,
				total,
				lastActivityAt: at,
				updatedAt: Date.now(),
			};
			this.store.updateCart(updated);
			this.audit(
				tenantId,
				options,
				"marketing-automation.cart-tracked",
				updated.id,
				this.snapshot(updated),
				this.snapshot(existing),
			);
			return updated;
		}
		const cart: CartSession = {
			id: randomUUID(),
			tenantId: tenantId.trim().toLowerCase(),
			customerId: input.customerId,
			channel,
			externalCartId: input.externalCartId,
			lines: input.lines,
			total,
			status: "open",
			reminderCount: 0,
			lastActivityAt: at,
			createdAt: at,
			updatedAt: Date.now(),
		};
		this.store.insertCart(cart);
		this.audit(
			tenantId,
			options,
			"marketing-automation.cart-tracked",
			cart.id,
			this.snapshot(cart),
		);
		return cart;
	}

	listCarts(
		tenantId: string,
		filter: { status?: CartSessionStatus; customerId?: string } = {},
		pageInput?: { page?: unknown; pageSize?: unknown },
	): PaginatedResult<CartSession> {
		const query = parsePageQuery(pageInput ?? {});
		const matched = this.store
			.listCarts(tenantId)
			.filter((cart) => {
				if (
					filter.status !== undefined &&
					cart.status !== filter.status
				)
					return false;
				if (
					filter.customerId !== undefined &&
					cart.customerId !== filter.customerId
				)
					return false;
				return true;
			})
			.sort((a, b) => b.lastActivityAt - a.lastActivityAt);
		const start = (query.page - 1) * query.pageSize;
		return paginate(
			matched.slice(start, start + query.pageSize),
			matched.length,
			query,
		);
	}

	/**
	 * One sweep of the abandoned-cart journey: every open cart idle
	 * for at least `idleMs` gets one reminder, never more than
	 * `maxReminders` per cart and never twice inside `minIntervalMs`.
	 * Converted carts are out of the journey, so a customer who bought
	 * is never reminded about the cart they already paid for.
	 */
	runAbandonedCartReminders(
		tenantId: string,
		input: {
			at?: number;
			idleMs?: number;
			maxReminders?: number;
			minIntervalMs?: number;
		} = {},
		options: CallOptions = {},
	): { sent: CartReminder[]; skipped: number } {
		const at = input.at ?? Date.now();
		const idleMs =
			input.idleMs ??
			getNumberSetting(tenantId, "marketing.cartReminderIdleMinutes", 30) * 60_000;
		const maxReminders =
			input.maxReminders ??
			getNumberSetting(tenantId, "marketing.cartReminderMaxCount", 3);
		const minIntervalMs =
			input.minIntervalMs ??
			getNumberSetting(tenantId, "marketing.cartReminderMinIntervalHours", 24) *
				3_600_000;
		const sent: CartReminder[] = [];
		let skipped = 0;
		for (const cart of this.store.listCarts(tenantId)) {
			if (cart.status !== "open") continue;
			const idleFor = at - cart.lastActivityAt;
			const tooSoon =
				cart.lastReminderAt !== undefined &&
				at - cart.lastReminderAt < minIntervalMs;
			if (
				idleFor < idleMs ||
				cart.reminderCount >= maxReminders ||
				tooSoon
			) {
				skipped += 1;
				continue;
			}
			const reminder: CartReminder = {
				id: randomUUID(),
				tenantId: cart.tenantId,
				cartId: cart.id,
				customerId: cart.customerId,
				channel: cart.channel,
				sentAt: at,
			};
			this.store.insertReminder(reminder);
			sent.push(reminder);
			this.store.updateCart({
				...cart,
				reminderCount: cart.reminderCount + 1,
				lastReminderAt: at,
				updatedAt: Date.now(),
			});
			this.audit(
				tenantId,
				options,
				"marketing-automation.cart-reminder-sent",
				cart.id,
				{
					...this.snapshot(cart),
					reminderCount: cart.reminderCount + 1,
					lastReminderAt: at,
					reminderId: reminder.id,
				},
				this.snapshot(cart),
			);
		}
		return { sent, skipped };
	}

	/**
	 * Converts every open cart of a customer (a purchase happened) —
	 * called by the order-event handlers and by the REST surface when
	 * a channel reports the sale itself.
	 */
	convertOpenCarts(
		tenantId: string,
		input: { customerId?: string; orderReference: string },
		options: CallOptions = {},
	): CartSession[] {
		if (!input.customerId) return [];
		const converted: CartSession[] = [];
		for (const cart of this.store.listCarts(tenantId)) {
			if (cart.customerId !== input.customerId || cart.status !== "open")
				continue;
			const updated: CartSession = {
				...cart,
				status: "converted",
				convertedOrderReference: input.orderReference,
				updatedAt: Date.now(),
			};
			this.store.updateCart(updated);
			converted.push(updated);
			this.audit(
				tenantId,
				options,
				"marketing-automation.cart-converted",
				cart.id,
				this.snapshot(updated),
				this.snapshot(cart),
			);
		}
		return converted;
	}

	listCartReminders(tenantId: string): CartReminder[] {
		return this.store.listReminders(tenantId);
	}

	private snapshot(value: unknown): Record<string, unknown> {
		if (!value || typeof value !== "object") return { value };
		const out: Record<string, unknown> = {};
		for (const [key, entry] of Object.entries(
			value as Record<string, unknown>,
		)) {
			if (
				[
					"tenantId",
					"createdAt",
					"updatedAt",
					"externalCartId",
				].includes(key)
			)
				continue;
			if (key === "code" && typeof entry === "string") {
				out.codeLast4 = entry.slice(-4);
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		options: CallOptions,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType: "marketing-automation",
			objectId,
			module: "marketing-automation",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}
}
