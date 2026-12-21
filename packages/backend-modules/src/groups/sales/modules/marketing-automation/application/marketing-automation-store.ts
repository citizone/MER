import type {
	CartReminder,
	CartSession,
	FlashReservation,
	FlashSaleItem,
	PromoCampaign,
	PromotionUsage,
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
	insertUsage(usage: PromotionUsage): void;
	listUsages(tenantId: string): PromotionUsage[];
	insertCart(cart: CartSession): void;
	updateCart(cart: CartSession): void;
	listCarts(tenantId: string): CartSession[];
	findCart(tenantId: string, cartId: string): CartSession | undefined;
	/** The open cart of one customer on one channel, when one exists. */
	findOpenCart(
		tenantId: string,
		customerId: string,
		channel: string,
	): CartSession | undefined;
	insertReminder(reminder: CartReminder): void;
	listReminders(tenantId: string): CartReminder[];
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
	private readonly usages = new Map<string, PromotionUsage[]>();
	private readonly carts = new Map<string, CartSession[]>();
	private readonly reminders = new Map<string, CartReminder[]>();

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

	insertUsage(usage: PromotionUsage): void {
		this.push(this.usages, usage.tenantId, usage);
	}
	listUsages(tenantId: string): PromotionUsage[] {
		return this.all(this.usages, tenantId);
	}

	insertCart(cart: CartSession): void {
		this.push(this.carts, cart.tenantId, cart);
	}
	updateCart(cart: CartSession): void {
		this.replace(this.carts, cart.tenantId, cart);
	}
	listCarts(tenantId: string): CartSession[] {
		return this.all(this.carts, tenantId);
	}
	findCart(tenantId: string, cartId: string): CartSession | undefined {
		return this.listCarts(tenantId).find((cart) => cart.id === cartId);
	}
	findOpenCart(
		tenantId: string,
		customerId: string,
		channel: string,
	): CartSession | undefined {
		return this.listCarts(tenantId).find(
			(cart) =>
				cart.customerId === customerId &&
				cart.channel === channel &&
				cart.status === "open",
		);
	}

	insertReminder(reminder: CartReminder): void {
		this.push(this.reminders, reminder.tenantId, reminder);
	}
	listReminders(tenantId: string): CartReminder[] {
		return this.all(this.reminders, tenantId);
	}

	/** UP26 P1 records (journeys, seams, batches) kept in this store so
	 * the snapshot persistence layer durably saves them with the module. */
	private readonly up26Records = new Map<string, unknown[]>();

	up26List<T>(tenantId: string, kind: string): T[] {
		return [
			...((this.up26Records.get(
				`${tenantId.trim().toLowerCase()}|${kind}`,
			) ?? []) as T[]),
		];
	}

	up26Insert<T>(tenantId: string, kind: string, row: T): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = this.up26Records.get(key) ?? [];
		list.push(row);
		this.up26Records.set(key, list);
		return row;
	}

	up26Update<T extends { id: string }>(
		tenantId: string,
		kind: string,
		row: T,
	): T {
		const key = `${tenantId.trim().toLowerCase()}|${kind}`;
		const list = (this.up26Records.get(key) ?? []) as T[];
		const index = list.findIndex((entry) => entry.id === row.id);
		if (index >= 0) list[index] = row;
		else list.push(row);
		this.up26Records.set(key, list as unknown[]);
		return row;
	}
}
