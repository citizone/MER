import type {
    FlashReservation,
    FlashSaleItem,
    PromoCampaign,
    Voucher,
    VoucherRedemption,
} from "../domain/marketing-automation";

/**
 * Storage contract for the marketing-automation module. The same
 * interface is what a persistent (PostgreSQL) implementation must
 * honour.
 */
export interface MarketingAutomationStore {
    insertCampaign(campaign: PromoCampaign): void;
    updateCampaign(campaign: PromoCampaign): void;
    listCampaigns(tenantId: string): PromoCampaign[];
    findCampaign(
        tenantId: string,
        campaignId: string,
    ): PromoCampaign | undefined;
    insertVoucher(voucher: Voucher): void;
    updateVoucher(voucher: Voucher): void;
    listVouchers(tenantId: string): Voucher[];
    findVoucher(tenantId: string, voucherId: string): Voucher | undefined;
    findVoucherByCode(tenantId: string, code: string): Voucher | undefined;
    insertRedemption(redemption: VoucherRedemption): void;
    listRedemptions(tenantId: string): VoucherRedemption[];
    insertFlashItem(item: FlashSaleItem): void;
    updateFlashItem(item: FlashSaleItem): void;
    listFlashItems(tenantId: string): FlashSaleItem[];
    findFlashItem(tenantId: string, itemId: string): FlashSaleItem | undefined;
    insertReservation(reservation: FlashReservation): void;
    updateReservation(reservation: FlashReservation): void;
    listReservations(tenantId: string): FlashReservation[];
    findReservation(
        tenantId: string,
        reservationId: string,
    ): FlashReservation | undefined;
}

function tenantKey(tenantId: string): string {
    return tenantId.trim().toLowerCase();
}

/** In-memory MarketingAutomationStore keyed by tenant. */
export class InMemoryMarketingAutomationStore implements MarketingAutomationStore {
    private readonly campaigns = new Map<string, PromoCampaign[]>();
    private readonly vouchers = new Map<string, Voucher[]>();
    private readonly redemptions = new Map<string, VoucherRedemption[]>();
    private readonly flashItems = new Map<string, FlashSaleItem[]>();
    private readonly reservations = new Map<string, FlashReservation[]>();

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

    insertCampaign(campaign: PromoCampaign): void {
        this.push(this.campaigns, campaign.tenantId, campaign);
    }
    updateCampaign(campaign: PromoCampaign): void {
        this.replace(this.campaigns, campaign.tenantId, campaign);
    }
    listCampaigns(tenantId: string): PromoCampaign[] {
        return this.all(this.campaigns, tenantId);
    }
    findCampaign(
        tenantId: string,
        campaignId: string,
    ): PromoCampaign | undefined {
        return this.listCampaigns(tenantId).find(
            (campaign) => campaign.id === campaignId,
        );
    }

    insertVoucher(voucher: Voucher): void {
        this.push(this.vouchers, voucher.tenantId, voucher);
    }
    updateVoucher(voucher: Voucher): void {
        this.replace(this.vouchers, voucher.tenantId, voucher);
    }
    listVouchers(tenantId: string): Voucher[] {
        return this.all(this.vouchers, tenantId);
    }
    findVoucher(tenantId: string, voucherId: string): Voucher | undefined {
        return this.listVouchers(tenantId).find(
            (voucher) => voucher.id === voucherId,
        );
    }
    findVoucherByCode(tenantId: string, code: string): Voucher | undefined {
        const normalized = code.trim().toUpperCase();
        return this.listVouchers(tenantId).find(
            (voucher) => voucher.code === normalized,
        );
    }

    insertRedemption(redemption: VoucherRedemption): void {
        this.push(this.redemptions, redemption.tenantId, redemption);
    }
    listRedemptions(tenantId: string): VoucherRedemption[] {
        return this.all(this.redemptions, tenantId);
    }

    insertFlashItem(item: FlashSaleItem): void {
        this.push(this.flashItems, item.tenantId, item);
    }
    updateFlashItem(item: FlashSaleItem): void {
        this.replace(this.flashItems, item.tenantId, item);
    }
    listFlashItems(tenantId: string): FlashSaleItem[] {
        return this.all(this.flashItems, tenantId);
    }
    findFlashItem(tenantId: string, itemId: string): FlashSaleItem | undefined {
        return this.listFlashItems(tenantId).find((item) => item.id === itemId);
    }

    insertReservation(reservation: FlashReservation): void {
        this.push(this.reservations, reservation.tenantId, reservation);
    }
    updateReservation(reservation: FlashReservation): void {
        this.replace(this.reservations, reservation.tenantId, reservation);
    }
    listReservations(tenantId: string): FlashReservation[] {
        return this.all(this.reservations, tenantId);
    }
    findReservation(
        tenantId: string,
        reservationId: string,
    ): FlashReservation | undefined {
        return this.listReservations(tenantId).find(
            (reservation) => reservation.id === reservationId,
        );
    }
}
