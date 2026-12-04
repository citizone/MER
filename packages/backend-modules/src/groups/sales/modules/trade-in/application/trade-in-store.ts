import type {
    TradeInConfig,
    TradeInSubsidyRule,
    TradeInValuation,
} from "../domain/trade-in";

/**
 * Storage contract for the trade-in module. Rows are only ever visible
 * to their own tenant; the same interface is what a persistent
 * (PostgreSQL) implementation must honour.
 */
export interface TradeInStore {
    getConfig(tenantId: string): TradeInConfig | undefined;
    saveConfig(config: TradeInConfig): void;
    insertSubsidyRule(rule: TradeInSubsidyRule): void;
    updateSubsidyRule(rule: TradeInSubsidyRule): void;
    listSubsidyRules(tenantId: string): TradeInSubsidyRule[];
    findSubsidyRule(
        tenantId: string,
        ruleId: string,
    ): TradeInSubsidyRule | undefined;
    insertValuation(valuation: TradeInValuation): void;
    updateValuation(valuation: TradeInValuation): void;
    listValuations(tenantId: string): TradeInValuation[];
    findValuation(
        tenantId: string,
        valuationId: string,
    ): TradeInValuation | undefined;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory TradeInStore keyed by tenant. */
export class InMemoryTradeInStore implements TradeInStore {
    private readonly configs = new Map<string, TradeInConfig>();
    private readonly subsidyRules = new Map<string, TradeInSubsidyRule[]>();
    private readonly valuations = new Map<string, TradeInValuation[]>();

    private push<T>(map: Map<string, T[]>, tenantId: string, row: T): void {
        const key = tenantKey(tenantId);
        const list = map.get(key) ?? [];
        list.push(row);
        map.set(key, list);
    }

    private replace<T extends { id: string }>(
        map: Map<string, T[]>,
        tenantId: string,
        row: T,
    ): void {
        const list = map.get(tenantKey(tenantId)) ?? [];
        const index = list.findIndex((entry) => entry.id === row.id);
        if (index >= 0) list[index] = row;
    }

    private all<T>(map: Map<string, T[]>, tenantId: string): T[] {
        return [...(map.get(tenantKey(tenantId)) ?? [])];
    }

    getConfig(tenantId: string): TradeInConfig | undefined {
        return this.configs.get(tenantKey(tenantId));
    }
    saveConfig(config: TradeInConfig): void {
        this.configs.set(tenantKey(config.tenantId), config);
    }

    insertSubsidyRule(rule: TradeInSubsidyRule): void {
        this.push(this.subsidyRules, rule.tenantId, rule);
    }
    updateSubsidyRule(rule: TradeInSubsidyRule): void {
        this.replace(this.subsidyRules, rule.tenantId, rule);
    }
    listSubsidyRules(tenantId: string): TradeInSubsidyRule[] {
        return this.all(this.subsidyRules, tenantId);
    }
    findSubsidyRule(
        tenantId: string,
        ruleId: string,
    ): TradeInSubsidyRule | undefined {
        return this.listSubsidyRules(tenantId).find(
            (rule) => rule.id === ruleId,
        );
    }

    insertValuation(valuation: TradeInValuation): void {
        this.push(this.valuations, valuation.tenantId, valuation);
    }
    updateValuation(valuation: TradeInValuation): void {
        this.replace(this.valuations, valuation.tenantId, valuation);
    }
    listValuations(tenantId: string): TradeInValuation[] {
        return this.all(this.valuations, tenantId);
    }
    findValuation(
        tenantId: string,
        valuationId: string,
    ): TradeInValuation | undefined {
        return this.listValuations(tenantId).find(
            (valuation) => valuation.id === valuationId,
        );
    }
}
