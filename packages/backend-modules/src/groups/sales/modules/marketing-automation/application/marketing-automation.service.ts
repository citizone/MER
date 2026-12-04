import { randomUUID } from "node:crypto";
import {
    ApiError,
    assertNonEmptyString,
    createCorrelationId,
    paginate,
    parsePageQuery,
} from "@mer/backend-platform";
import type { AuditStore, PaginatedResult } from "@mer/backend-platform";
import { OutboxStore } from "@mer/backend-platform/src/events/outbox";
import { CustomerCrmService } from "../../customer-crm/public";
import type {
    BasketLine,
    CampaignStatus,
    CampaignType,
    DiscountLine,
    FlashReservation,
    FlashSaleItem,
    GiftLine,
    PromoCampaign,
    PromoRule,
    PromotionEvaluation,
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
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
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
export class MarketingAutomationService {
    constructor(
        private readonly store: MarketingAutomationStore,
        private readonly deps: MarketingAutomationServiceDeps = {},
    ) {}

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
            { name, type: campaign.type },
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
            .sort(
                (a, b) => a.priority - b.priority || a.createdAt - b.createdAt,
            );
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
            rules?: PromoRule[];
        },
        options: CallOptions = {},
    ): PromoCampaign {
        const campaign = this.getCampaign(tenantId, campaignId);
        if (campaign.status === "ended") {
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
            rules: patch.rules ?? campaign.rules,
            updatedAt: Date.now(),
        };
        this.store.updateCampaign(updated);
        this.audit(
            tenantId,
            options,
            "marketing-automation.campaign-updated",
            updated.id,
            {},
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
            {},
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
        if (this.store.findVoucherByCode(tenantId, code)) {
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
            { code },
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
            {},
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
        const voucher = this.store.findVoucherByCode(tenantId, input.code);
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
        this.assertVoucherUsable(tenantId, voucher, input.customerId, at);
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
            { orderReference: redemption.orderReference, discount },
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
            { campaignId: campaign.id, sku, quota: item.quota },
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
            { orderReference, quantity },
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
            { reservationId, quantity: reservation.quantity },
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
            { reservationId, quantity: reservation.quantity },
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
                if (outcome.amount > 0) {
                    discounts.push({
                        source: "campaign",
                        campaignId: campaign.id,
                        ruleKind: rule.kind,
                        description: `${campaign.name} (${rule.kind})`,
                        amount: outcome.amount,
                    });
                    remaining -= outcome.amount;
                    campaignDiscount += outcome.amount;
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
                                  (remaining * (voucher.percentOff ?? 0)) / 100,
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
    ): void {
        if (!this.tryVoucherUsable(tenantId, voucher, customerId, at)) {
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
            {},
        );
        return updated;
    }

    private assertRule(rule: PromoRule): void {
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

    private audit(
        tenantId: string,
        options: CallOptions,
        action: string,
        objectId: string,
        after: Record<string, unknown>,
    ): void {
        if (options.emitSideEffects === false) return;
        this.deps.audit?.append({
            tenantId: tenantId.trim().toLowerCase(),
            actorId: options.actorId ?? "system",
            action,
            objectType: "marketing-automation",
            objectId,
            correlationId: options.correlationId,
            after,
        });
    }
}
