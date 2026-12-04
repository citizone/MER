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
import { CustomerCrmService } from "../../customer-crm/application/customer-crm.service";
import { CatalogInventoryService } from "../../../../supply/modules/catalog-inventory/application/catalog-inventory.service";
import {
    DEFAULT_COLLECTION_WINDOW_DAYS,
    DEFAULT_CONDITION_FACTORS,
    DEFAULT_TIER_BONUS_CAP,
    DEFAULT_TIER_BONUS_PERCENT,
    TRADE_IN_CONDITION_GRADES,
} from "../domain/trade-in";
import type {
    TradeInConditionGrade,
    TradeInConfig,
    TradeInSubsidyRule,
    TradeInValuation,
    TradeInValuationStatus,
} from "../domain/trade-in";
import type { TradeInStore } from "./trade-in-store";

export interface TradeInServiceDeps {
    audit?: AuditStore;
    outbox?: OutboxStore;
    crm: CustomerCrmService;
    inventory: CatalogInventoryService;
}

export interface CallOptions {
    actorId?: string;
    correlationId?: string;
    /** When false, the orchestrating caller owns audit + event emission. */
    emitSideEffects?: boolean;
}

export interface CreateValuationInput {
    customerId?: string;
    deviceModel: string;
    deviceSerial?: string;
    conditionGrade: TradeInConditionGrade;
    basePrice: number;
    /** New-device model being bought; matched against subsidy rules. */
    targetModel?: string;
    orderReference?: string;
    salePrice?: number;
    warehouseId?: string;
    /** Override the generated used-goods SKU. */
    usedSkuCode?: string;
    collectionWindowDays?: number;
}

const DAY_MS = 86_400_000;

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

function assertPositiveMoney(value: unknown, field: string): number {
    const amount = assertMoney(value, field);
    if (amount <= 0)
        throw new ApiError(
            "INVALID_AMOUNT",
            `${field} must be greater than zero`,
            400,
        );
    return amount;
}

function usedSkuFor(deviceModel: string, valuationId: string): string {
    const slug = deviceModel
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 24);
    return `USED-${slug || "DEVICE"}-${valuationId.slice(0, 8).toUpperCase()}`;
}

/**
 * Trade-in application service (GAP-03). Prices old devices off the
 * tenant's grade-factor table, adds the CRM tier bonus (GAP-05
 * effective tier) and the target-model subsidy, and — once the device
 * is handed over — stocks it as a used unit through the inventory
 * ledger. The deduction is computed at the valuation level; the sale
 * itself stays in POS/B2B, which links back through `orderReference`.
 */
export class TradeInService {
    constructor(
        private readonly store: TradeInStore,
        private readonly deps: TradeInServiceDeps,
    ) {}

    // ── Configuration ───────────────────────────────────────────────

    getConfig(tenantId: string): TradeInConfig {
        const stored = this.store.getConfig(tenantId);
        if (stored) return stored;
        return {
            tenantId: tenantId.trim().toLowerCase(),
            conditionFactors: { ...DEFAULT_CONDITION_FACTORS },
            tierBonusCap: DEFAULT_TIER_BONUS_CAP,
            collectionWindowDays: DEFAULT_COLLECTION_WINDOW_DAYS,
            updatedAt: 0,
        };
    }

    updateConfig(
        tenantId: string,
        input: {
            conditionFactors?: Partial<Record<TradeInConditionGrade, number>>;
            tierBonusCap?: number;
            collectionWindowDays?: number;
        },
        options: CallOptions = {},
    ): TradeInConfig {
        const current = this.getConfig(tenantId);
        const conditionFactors = { ...current.conditionFactors };
        for (const grade of TRADE_IN_CONDITION_GRADES) {
            const factor = input.conditionFactors?.[grade];
            if (factor === undefined) continue;
            if (
                typeof factor !== "number" ||
                !Number.isFinite(factor) ||
                factor <= 0 ||
                factor > 1
            ) {
                throw new ApiError(
                    "INVALID_CONDITION_FACTOR",
                    `condition factor for grade ${grade} must be in (0, 1]`,
                    400,
                );
            }
            conditionFactors[grade] = factor;
        }
        const tierBonusCap =
            input.tierBonusCap === undefined
                ? current.tierBonusCap
                : assertMoney(input.tierBonusCap, "tierBonusCap");
        const collectionWindowDays =
            input.collectionWindowDays === undefined
                ? current.collectionWindowDays
                : input.collectionWindowDays;
        if (
            !Number.isInteger(collectionWindowDays) ||
            collectionWindowDays <= 0
        ) {
            throw new ApiError(
                "INVALID_COLLECTION_WINDOW",
                "collectionWindowDays must be a positive integer",
                400,
            );
        }
        const config: TradeInConfig = {
            tenantId: current.tenantId,
            conditionFactors,
            tierBonusCap,
            collectionWindowDays,
            updatedAt: Date.now(),
        };
        this.store.saveConfig(config);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: config.tenantId,
                actorId: options.actorId ?? "system",
                action: "trade-in.config-updated",
                objectType: "trade-in-config",
                objectId: config.tenantId,
                correlationId: options.correlationId,
                after: { conditionFactors, tierBonusCap, collectionWindowDays },
            });
        }
        return config;
    }

    // ── Subsidy rules ───────────────────────────────────────────────

    upsertSubsidyRule(
        tenantId: string,
        input: { targetModelPattern: string; subsidyAmount: number },
        options: CallOptions = {},
    ): TradeInSubsidyRule {
        const pattern = assertNonEmptyString(
            input.targetModelPattern,
            "targetModelPattern",
        );
        const subsidyAmount = assertMoney(input.subsidyAmount, "subsidyAmount");
        const now = Date.now();
        const existing = this.store
            .listSubsidyRules(tenantId)
            .find(
                (rule) =>
                    rule.targetModelPattern.toLowerCase() ===
                    pattern.toLowerCase(),
            );
        if (existing) {
            const updated: TradeInSubsidyRule = {
                ...existing,
                subsidyAmount,
                updatedAt: now,
            };
            this.store.updateSubsidyRule(updated);
            return updated;
        }
        const rule: TradeInSubsidyRule = {
            id: randomUUID(),
            tenantId: tenantId.trim().toLowerCase(),
            targetModelPattern: pattern,
            subsidyAmount,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertSubsidyRule(rule);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: rule.tenantId,
                actorId: options.actorId ?? "system",
                action: "trade-in.subsidy-created",
                objectType: "trade-in-subsidy",
                objectId: rule.id,
                correlationId: options.correlationId,
                after: { targetModelPattern: pattern, subsidyAmount },
            });
        }
        return rule;
    }

    listSubsidyRules(
        tenantId: string,
        pageInput?: { page?: string; pageSize?: string },
    ): PaginatedResult<TradeInSubsidyRule> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store.listSubsidyRules(tenantId);
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /** Most specific (longest-pattern) subsidy rule matching a model. */
    private matchSubsidy(
        tenantId: string,
        targetModel: string,
    ): TradeInSubsidyRule | undefined {
        const needle = targetModel.toLowerCase();
        return this.store
            .listSubsidyRules(tenantId)
            .filter((rule) =>
                needle.includes(rule.targetModelPattern.toLowerCase()),
            )
            .sort(
                (a, b) =>
                    b.targetModelPattern.length - a.targetModelPattern.length,
            )[0];
    }

    // ── Valuations ──────────────────────────────────────────────────

    createValuation(
        tenantId: string,
        input: CreateValuationInput,
        options: CallOptions = {},
    ): TradeInValuation {
        if (!TRADE_IN_CONDITION_GRADES.includes(input.conditionGrade)) {
            throw new ApiError(
                "INVALID_CONDITION_GRADE",
                "conditionGrade must be one of A, B, C, D",
                400,
            );
        }
        const config = this.getConfig(tenantId);
        const basePrice = assertPositiveMoney(input.basePrice, "basePrice");
        const conditionFactor = config.conditionFactors[input.conditionGrade];
        const tradeInValue = Math.round(basePrice * conditionFactor);

        let tier: string | undefined;
        let tierBonusPercent = 0;
        let tierBonusAmount = 0;
        if (input.customerId) {
            const benefits = this.deps.crm.getCustomerBenefits(
                tenantId,
                input.customerId,
            );
            tier = benefits.effectiveTier;
            tierBonusPercent = DEFAULT_TIER_BONUS_PERCENT[tier] ?? 0;
            tierBonusAmount = Math.min(
                Math.round((tradeInValue * tierBonusPercent) / 100),
                config.tierBonusCap,
            );
        }

        let subsidyRuleId: string | undefined;
        let subsidyAmount = 0;
        if (input.targetModel) {
            const rule = this.matchSubsidy(tenantId, input.targetModel);
            if (rule) {
                subsidyRuleId = rule.id;
                subsidyAmount = rule.subsidyAmount;
            }
        }

        const totalDeduction = tradeInValue + tierBonusAmount + subsidyAmount;
        const salePrice =
            input.salePrice === undefined
                ? undefined
                : assertMoney(input.salePrice, "salePrice");
        const windowDays =
            input.collectionWindowDays ?? config.collectionWindowDays;
        if (!Number.isInteger(windowDays) || windowDays <= 0) {
            throw new ApiError(
                "INVALID_COLLECTION_WINDOW",
                "collectionWindowDays must be a positive integer",
                400,
            );
        }
        const now = Date.now();
        const id = randomUUID();
        const correlationId = options.correlationId ?? createCorrelationId();
        const valuation: TradeInValuation = {
            id,
            tenantId: tenantId.trim().toLowerCase(),
            customerId: input.customerId,
            deviceModel: assertNonEmptyString(input.deviceModel, "deviceModel"),
            deviceSerial: input.deviceSerial,
            conditionGrade: input.conditionGrade,
            conditionFactor,
            basePrice,
            tradeInValue,
            tier,
            tierBonusPercent,
            tierBonusAmount,
            subsidyRuleId,
            subsidyAmount,
            totalDeduction,
            targetModel: input.targetModel,
            orderReference: input.orderReference,
            salePrice,
            amountDue:
                salePrice === undefined
                    ? undefined
                    : Math.max(0, salePrice - totalDeduction),
            usedSkuCode:
                input.usedSkuCode?.trim().toUpperCase() ||
                usedSkuFor(input.deviceModel, id),
            warehouseId: input.warehouseId,
            status: "quoted",
            collectionDeadline: now + windowDays * DAY_MS,
            actorId: options.actorId,
            correlationId,
            createdAt: now,
            updatedAt: now,
        };
        this.store.insertValuation(valuation);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: valuation.tenantId,
                actorId: options.actorId ?? "system",
                action: "trade-in.valuation-created",
                objectType: "trade-in-valuation",
                objectId: valuation.id,
                correlationId,
                after: {
                    deviceModel: valuation.deviceModel,
                    conditionGrade: valuation.conditionGrade,
                    tradeInValue,
                    totalDeduction,
                },
            });
        }
        return valuation;
    }

    getValuation(tenantId: string, valuationId: string): TradeInValuation {
        return this.requireValuation(tenantId, valuationId);
    }

    listValuations(
        tenantId: string,
        filter: {
            status?: TradeInValuationStatus;
            customerId?: string;
        } = {},
        pageInput?: { page?: string; pageSize?: string },
    ): PaginatedResult<TradeInValuation> {
        const query = parsePageQuery(pageInput ?? {});
        const matched = this.store
            .listValuations(tenantId)
            .filter((valuation) => {
                if (filter.status && valuation.status !== filter.status)
                    return false;
                if (filter.customerId && valuation.customerId !== filter.customerId)
                    return false;
                return true;
            });
        const start = (query.page - 1) * query.pageSize;
        return paginate(
            matched.slice(start, start + query.pageSize),
            matched.length,
            query,
        );
    }

    /**
     * Accepts a quote against a sale (buy-first): fixes the linked
     * order reference and sale price, recomputes the amount due and
     * emits `tradein.valuation-completed`. A quote past its collection
     * deadline expires instead of being accepted.
     */
    acceptValuation(
        tenantId: string,
        valuationId: string,
        input: { orderReference?: string; salePrice?: number } = {},
        options: CallOptions = {},
    ): TradeInValuation {
        const valuation = this.requireValuation(tenantId, valuationId);
        if (valuation.status === "accepted") return valuation;
        if (valuation.status !== "quoted") {
            throw new ApiError(
                "VALUATION_NOT_QUOTABLE",
                `Valuation is ${valuation.status}, not quoted`,
                409,
            );
        }
        if (Date.now() > valuation.collectionDeadline) {
            this.store.updateValuation({
                ...valuation,
                status: "expired",
                updatedAt: Date.now(),
            });
            throw new ApiError(
                "VALUATION_EXPIRED",
                "The collection window for this valuation has closed",
                409,
            );
        }
        const salePrice =
            input.salePrice === undefined
                ? valuation.salePrice
                : assertMoney(input.salePrice, "salePrice");
        const updated: TradeInValuation = {
            ...valuation,
            orderReference: input.orderReference ?? valuation.orderReference,
            salePrice,
            amountDue:
                salePrice === undefined
                    ? valuation.amountDue
                    : Math.max(0, salePrice - valuation.totalDeduction),
            status: "accepted",
            updatedAt: Date.now(),
        };
        this.store.updateValuation(updated);
        if (options.emitSideEffects !== false) {
            const correlationId = options.correlationId ?? createCorrelationId();
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "trade-in.valuation-accepted",
                objectType: "trade-in-valuation",
                objectId: updated.id,
                correlationId,
                after: {
                    orderReference: updated.orderReference,
                    amountDue: updated.amountDue,
                },
            });
            this.deps.outbox?.append({
                eventId: `tradein.valuation-completed:${updated.id}`,
                type: "tradein.valuation-completed",
                tenantId: updated.tenantId,
                correlationId,
                payload: {
                    valuationId: updated.id,
                    customerId: updated.customerId,
                    deviceModel: updated.deviceModel,
                    conditionGrade: updated.conditionGrade,
                    tradeInValue: updated.tradeInValue,
                    tierBonusAmount: updated.tierBonusAmount,
                    subsidyAmount: updated.subsidyAmount,
                    totalDeduction: updated.totalDeduction,
                    orderReference: updated.orderReference,
                },
            });
        }
        return updated;
    }

    /**
     * Collects the old device (collect-later): receives one used unit
     * into stock through the inventory ledger and emits
     * `tradein.device-collected`. Idempotent — collecting an already
     * collected valuation returns it without a second movement.
     */
    collectValuation(
        tenantId: string,
        valuationId: string,
        input: { warehouseId?: string } = {},
        options: CallOptions = {},
    ): TradeInValuation {
        const valuation = this.requireValuation(tenantId, valuationId);
        if (valuation.status === "collected") return valuation;
        if (valuation.status !== "accepted") {
            throw new ApiError(
                "VALUATION_NOT_ACCEPTED",
                `Valuation is ${valuation.status}, not accepted`,
                409,
            );
        }
        if (Date.now() > valuation.collectionDeadline) {
            this.store.updateValuation({
                ...valuation,
                status: "expired",
                updatedAt: Date.now(),
            });
            throw new ApiError(
                "VALUATION_EXPIRED",
                "The collection window for this valuation has closed",
                409,
            );
        }
        const warehouseId = input.warehouseId ?? valuation.warehouseId;
        if (!warehouseId) {
            throw new ApiError(
                "WAREHOUSE_REQUIRED",
                "A warehouse is required to collect the traded-in device",
                400,
            );
        }
        const correlationId = options.correlationId ?? createCorrelationId();
        const { movement } = this.deps.inventory.receiveStock(tenantId, {
            warehouseId,
            sku: valuation.usedSkuCode,
            quantity: 1,
            referenceType: "trade-in",
            referenceId: valuation.id,
            reason: "trade-in collection",
            actorId: options.actorId,
            correlationId,
        });
        const updated: TradeInValuation = {
            ...valuation,
            warehouseId,
            status: "collected",
            collectedMovementId: movement.id,
            updatedAt: Date.now(),
        };
        this.store.updateValuation(updated);
        if (options.emitSideEffects !== false) {
            this.deps.audit?.append({
                tenantId: updated.tenantId,
                actorId: options.actorId ?? "system",
                action: "trade-in.device-collected",
                objectType: "trade-in-valuation",
                objectId: updated.id,
                correlationId,
                after: {
                    usedSkuCode: updated.usedSkuCode,
                    warehouseId,
                    movementId: movement.id,
                },
            });
            this.deps.outbox?.append({
                eventId: `tradein.device-collected:${updated.id}`,
                type: "tradein.device-collected",
                tenantId: updated.tenantId,
                correlationId,
                payload: {
                    valuationId: updated.id,
                    usedSkuCode: updated.usedSkuCode,
                    warehouseId,
                    movementId: movement.id,
                },
            });
        }
        return updated;
    }

    /** Marks quoted/accepted valuations past their deadline expired. */
    expireOverdueValuations(
        tenantId: string,
        input: { asOf?: number } = {},
    ): { expired: TradeInValuation[] } {
        const asOf = input.asOf ?? Date.now();
        const expired: TradeInValuation[] = [];
        for (const valuation of this.store.listValuations(tenantId)) {
            if (
                (valuation.status === "quoted" ||
                    valuation.status === "accepted") &&
                valuation.collectionDeadline < asOf
            ) {
                const updated: TradeInValuation = {
                    ...valuation,
                    status: "expired",
                    updatedAt: Date.now(),
                };
                this.store.updateValuation(updated);
                expired.push(updated);
            }
        }
        return { expired };
    }

    private requireValuation(
        tenantId: string,
        valuationId: string,
    ): TradeInValuation {
        const valuation = this.store.findValuation(tenantId, valuationId);
        if (!valuation) {
            throw new ApiError(
                "VALUATION_NOT_FOUND",
                `Trade-in valuation not found: ${valuationId}`,
                404,
            );
        }
        return valuation;
    }
}
