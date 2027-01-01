import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEnum,
	assertNumber,
	assertString,
} from "@mer/backend-platform";
import type {
	SelfServiceOrderLine,
	SelfServiceOrderSource,
} from "../domain/customer-self-service";
import type {
	CallOptions,
	CustomerSelfServiceService,
} from "./customer-self-service.service";

/**
 * CSS-UP26 (P1): one-screen customer portal summary (points / orders /
 * warranty / bookings), one-touch reorder drafts from an own order,
 * and the benefit wallet — prepaid cards, vouchers and treatment
 * packages with remaining sessions. Wallet balances are issued by the
 * tenant (manage permission) and spent by the customer with an
 * idempotency key; a confirmed reorder is the hand-off record for the
 * store/checkout flow to turn into a real order (no reorder domain
 * event exists in the shared registry yet) — this module never
 * fabricates a paid order.
 */

export type BenefitKind = "prepaid" | "voucher" | "treatment";

export interface BenefitBalance {
	id: string;
	tenantId: string;
	customerId: string;
	kind: BenefitKind;
	label: string;
	/** Remaining VND for prepaid/voucher. */
	balanceAmount?: number;
	/** Treatment packages: total and used sessions. */
	sessionsTotal?: number;
	sessionsUsed?: number;
	expiresAt?: number;
	status: "active" | "exhausted" | "expired";
	createdAt: number;
	updatedAt: number;
}

export interface BenefitUse {
	id: string;
	tenantId: string;
	balanceId: string;
	customerId: string;
	amount?: number;
	sessions?: number;
	idempotencyKey: string;
	createdAt: number;
}

export interface ReorderDraft {
	id: string;
	tenantId: string;
	customerId: string;
	source: SelfServiceOrderSource;
	sourceOrderId: string;
	lines: SelfServiceOrderLine[];
	estimatedTotal: number;
	status: "draft" | "confirmed" | "cancelled";
	createdAt: number;
	confirmedAt?: number;
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

export class Up26SelfServiceService {
	private readonly balances = new Map<string, BenefitBalance[]>();
	private readonly uses: BenefitUse[] = [];
	private readonly reorders = new Map<string, ReorderDraft[]>();

	constructor(
		private readonly selfService: CustomerSelfServiceService,
		private readonly auditStore?: AuditStore,
	) {}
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
					"address",
					"name",
					"label",
					"message",
					"text",
					"body",
					"content",
					"caption",
					"note",
					"reason",
					"description",
					"secret",
					"token",
					"password",
					"apiKey",
					"keyHash",
					"webhookUrl",
					"qrPayload",
					"idempotencyKey",
					"dedupeKey",
				].includes(key)
			)
				continue;
			if (key === "phone" && typeof entry === "string") {
				out.phoneLast4 = entry.slice(-4);
				continue;
			}
			if (key === "email") {
				out.hasEmail = Boolean(entry);
				continue;
			}
			if (
				(key === "voucherCode" || key === "code") &&
				typeof entry === "string"
			) {
				out[`${key}Last4`] = entry.slice(-4);
				continue;
			}
			if (key === "steps" && Array.isArray(entry)) {
				out.steps = entry.map((step) => {
					const { template, ...rest } = step as Record<
						string,
						unknown
					>;
					return {
						...rest,
						templateLength:
							typeof template === "string" ? template.length : 0,
					};
				});
				continue;
			}
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			out[key] = entry;
		}
		return out;
	}

	private audit(
		tenantId: string,
		action: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
		actorId?: string,
	): void {
		this.auditStore?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: actorId ?? "",
			action,
			objectType: "customer-self-service",
			objectId,
			module: "customer-self-service",
			result,
			before,
			after,
		});
	}

	// ── Portal summary ──────────────────────────────────────────────────

	portalSummary(tenantId: string, userId: string) {
		const account = this.selfService.resolveAccount(tenantId, userId);
		const orders = this.selfService.listOwnOrders(
			tenantId,
			userId,
			{},
			{ page: 1, pageSize: 5 },
		);
		const warranty = this.selfService.getOwnWarranty(tenantId, userId);
		const bookings = this.selfService.listOwnBookings(tenantId, userId, {
			page: 1,
			pageSize: 5,
		});
		const returns = this.selfService.listOwnReturnRequests(
			tenantId,
			userId,
			{
				page: 1,
				pageSize: 5,
			},
		);
		return {
			customerId: account.customerId,
			displayName: account.displayName,
			loyalty: this.selfService.getOwnLoyalty(tenantId, userId),
			recentOrders: orders.items,
			totalOrders: orders.total,
			warranty: {
				total: warranty.length,
				inWarranty: warranty.filter(
					(item) => item.coverage === "in-warranty",
				).length,
				items: warranty,
			},
			upcomingBookings: bookings.items,
			recentReturns: returns.items,
			wallet: this.walletView(tenantId, account.customerId),
		};
	}

	// ── One-touch reorder ───────────────────────────────────────────────

	createReorder(
		tenantId: string,
		userId: string,
		source: SelfServiceOrderSource,
		orderId: string,
	): ReorderDraft {
		const account = this.selfService.resolveAccount(tenantId, userId);
		const order = this.selfService.getOwnOrder(
			tenantId,
			userId,
			source,
			orderId,
		);
		const draft: ReorderDraft = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			customerId: account.customerId,
			source,
			sourceOrderId: order.id,
			lines: order.lines.map((line) => ({ ...line })),
			estimatedTotal: order.total,
			status: "draft",
			createdAt: Date.now(),
		};
		const list = this.reorders.get(draft.tenantId) ?? [];
		list.push(draft);
		this.reorders.set(draft.tenantId, list);
		this.audit(
			tenantId,
			"customer-self-service.reorder-created",
			draft.id,
			this.snapshot(draft),
			{
				sourceOrderId: order.id,
				source,
				total: order.total,
				lineCount: order.lines.length,
			},
			"allowed",
			userId,
		);
		return draft;
	}

	listReorders(tenantId: string, userId: string): ReorderDraft[] {
		const account = this.selfService.resolveAccount(tenantId, userId);
		return (this.reorders.get(tenantKey(tenantId)) ?? [])
			.filter((draft) => draft.customerId === account.customerId)
			.sort((a, b) => b.createdAt - a.createdAt);
	}

	confirmReorder(
		tenantId: string,
		userId: string,
		reorderId: string,
		options: CallOptions = {},
	): ReorderDraft {
		const account = this.selfService.resolveAccount(tenantId, userId);
		const draft = (this.reorders.get(tenantKey(tenantId)) ?? []).find(
			(entry) =>
				entry.id === reorderId &&
				entry.customerId === account.customerId,
		);
		if (!draft)
			throw new ApiError("REORDER_NOT_FOUND", "Not found: reorder", 404);
		if (draft.status === "confirmed") return draft;
		if (draft.status === "cancelled") {
			this.audit(
				tenantId,
				"customer-self-service.reorder-confirmed",
				draft.id,
				{ status: "confirmed", reasonCode: "REORDER_CANCELLED" },
				this.snapshot(draft),
				"denied",
				options.actorId ?? userId,
			);
			throw new ApiError(
				"REORDER_CANCELLED",
				"This reorder has been cancelled",
				409,
			);
		}
		const beforeDraft = this.snapshot(draft);
		draft.status = "confirmed";
		draft.confirmedAt = Date.now();
		this.audit(
			tenantId,
			"customer-self-service.reorder-confirmed",
			draft.id,
			this.snapshot(draft),
			beforeDraft,
			"allowed",
			options.actorId ?? userId,
		);
		return draft;
	}

	// ── Benefit wallet ──────────────────────────────────────────────────

	issueBenefit(
		tenantId: string,
		input: {
			customerId: string;
			kind: BenefitKind;
			label: string;
			balanceAmount?: number;
			sessionsTotal?: number;
			expiresAt?: number;
		},
	): BenefitBalance {
		const validator = new FieldValidator();
		let customerId = "";
		let label = "";
		let kind = "prepaid" as BenefitKind;
		validator.check(() => {
			customerId = assertString(input?.customerId, "customerId");
		});
		validator.check(() => {
			label = assertString(input?.label, "label", { maxLength: 160 });
		});
		validator.check(() => {
			kind = assertEnum(input?.kind, "kind", [
				"prepaid",
				"voucher",
				"treatment",
			] as const);
		});
		validator.throwIfInvalid();
		this.selfService.assertCustomerExists(tenantId, customerId);
		if (
			input.expiresAt !== undefined &&
			(typeof input.expiresAt !== "number" ||
				!Number.isFinite(input.expiresAt) ||
				input.expiresAt < 0)
		) {
			throw new ApiError(
				"INVALID_EXPIRY",
				"expiresAt must be a non-negative epoch-ms number",
				400,
			);
		}
		if (kind === "treatment") {
			assertNumber(input.sessionsTotal, "sessionsTotal", {
				integer: true,
				min: 1,
			});
		} else {
			assertNumber(input.balanceAmount, "balanceAmount", {
				integer: true,
				min: 1,
			});
		}
		const now = Date.now();
		const balance: BenefitBalance = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			customerId,
			kind,
			label,
			balanceAmount:
				kind === "treatment" ? undefined : input.balanceAmount,
			sessionsTotal:
				kind === "treatment" ? input.sessionsTotal : undefined,
			sessionsUsed: kind === "treatment" ? 0 : undefined,
			expiresAt: input.expiresAt,
			status: "active",
			createdAt: now,
			updatedAt: now,
		};
		const list = this.balances.get(balance.tenantId) ?? [];
		list.push(balance);
		this.balances.set(balance.tenantId, list);
		this.audit(
			tenantId,
			"customer-self-service.benefit-issued",
			balance.id,
			this.snapshot(balance),
		);
		return balance;
	}

	private refreshStatus(balance: BenefitBalance): BenefitBalance {
		if (balance.expiresAt !== undefined && balance.expiresAt < Date.now()) {
			balance.status = "expired";
		} else if (
			(balance.kind === "treatment" &&
				(balance.sessionsUsed ?? 0) >= (balance.sessionsTotal ?? 0)) ||
			(balance.kind !== "treatment" && (balance.balanceAmount ?? 0) <= 0)
		) {
			balance.status = "exhausted";
		}
		return balance;
	}

	private walletView(tenantId: string, customerId: string) {
		const items = (this.balances.get(tenantKey(tenantId)) ?? [])
			.filter((balance) => balance.customerId === customerId)
			.sort((a, b) => b.createdAt - a.createdAt)
			.map((balance) => ({
				...this.refreshStatus(balance),
				sessionsRemaining:
					balance.kind === "treatment"
						? (balance.sessionsTotal ?? 0) -
							(balance.sessionsUsed ?? 0)
						: undefined,
			}));
		return {
			items,
			totalPrepaidBalance: items
				.filter(
					(item) =>
						item.kind !== "treatment" && item.status === "active",
				)
				.reduce((sum, item) => sum + (item.balanceAmount ?? 0), 0),
			treatmentSessionsRemaining: items
				.filter(
					(item) =>
						item.kind === "treatment" && item.status === "active",
				)
				.reduce((sum, item) => sum + (item.sessionsRemaining ?? 0), 0),
		};
	}

	getWallet(tenantId: string, userId: string) {
		const account = this.selfService.resolveAccount(tenantId, userId);
		return {
			customerId: account.customerId,
			loyalty: this.selfService.getOwnLoyalty(tenantId, userId),
			...this.walletView(tenantId, account.customerId),
		};
	}

	useBenefit(
		tenantId: string,
		userId: string,
		balanceId: string,
		input: { amount?: number; sessions?: number; idempotencyKey: string },
	): { balance: BenefitBalance; use: BenefitUse } {
		const account = this.selfService.resolveAccount(tenantId, userId);
		const idempotencyKey = assertString(
			input?.idempotencyKey,
			"idempotencyKey",
			{
				maxLength: 128,
			},
		);
		const existingUse = this.uses.find(
			(use) =>
				use.tenantId === tenantKey(tenantId) &&
				use.idempotencyKey === idempotencyKey,
		);
		const balance = (this.balances.get(tenantKey(tenantId)) ?? []).find(
			(entry) =>
				entry.id === balanceId &&
				entry.customerId === account.customerId,
		);
		if (!balance) {
			throw new ApiError(
				"BENEFIT_NOT_FOUND",
				"Not found: offer in the wallet",
				404,
			);
		}
		if (existingUse) {
			if (
				existingUse.balanceId !== balanceId ||
				existingUse.customerId !== account.customerId
			) {
				this.audit(
					tenantId,
					"customer-self-service.benefit-used",
					balance.id,
					{
						amount: input.amount,
						sessions: input.sessions,
						reasonCode: "IDEMPOTENCY_KEY_REUSED",
					},
					this.snapshot(balance),
					"denied",
					userId,
				);
				throw new ApiError(
					"IDEMPOTENCY_KEY_REUSED",
					"Idempotency key was already used for a different benefit",
					409,
				);
			}
			return { balance, use: existingUse };
		}
		this.refreshStatus(balance);
		if (balance.status !== "active") {
			this.audit(
				tenantId,
				"customer-self-service.benefit-used",
				balance.id,
				{
					amount: input.amount,
					sessions: input.sessions,
					reasonCode: "BENEFIT_NOT_ACTIVE",
				},
				this.snapshot(balance),
				"denied",
				userId,
			);
			throw new ApiError(
				"BENEFIT_NOT_ACTIVE",
				`Offer is in status ${balance.status}`,
				409,
			);
		}
		const beforeBalance = this.snapshot(balance);
		if (balance.kind === "treatment") {
			const sessions = assertNumber(input.sessions ?? 1, "sessions", {
				integer: true,
				min: 1,
			});
			const remaining =
				(balance.sessionsTotal ?? 0) - (balance.sessionsUsed ?? 0);
			if (sessions > remaining) {
				this.audit(
					tenantId,
					"customer-self-service.benefit-used",
					balance.id,
					{ sessions, remaining, reasonCode: "BENEFIT_INSUFFICIENT" },
					beforeBalance,
					"denied",
					userId,
				);
				throw new ApiError(
					"BENEFIT_INSUFFICIENT",
					`The treatment package has only ${remaining} sessions left`,
					400,
				);
			}
			balance.sessionsUsed = (balance.sessionsUsed ?? 0) + sessions;
		} else {
			const amount = assertNumber(input.amount, "amount", {
				integer: true,
				min: 1,
			});
			if (amount > (balance.balanceAmount ?? 0)) {
				this.audit(
					tenantId,
					"customer-self-service.benefit-used",
					balance.id,
					{
						amount,
						balanceAmount: balance.balanceAmount ?? 0,
						reasonCode: "BENEFIT_INSUFFICIENT",
					},
					beforeBalance,
					"denied",
					userId,
				);
				throw new ApiError(
					"BENEFIT_INSUFFICIENT",
					`The balance is only ${balance.balanceAmount ?? 0}đ`,
					400,
				);
			}
			balance.balanceAmount = (balance.balanceAmount ?? 0) - amount;
		}
		balance.updatedAt = Date.now();
		this.refreshStatus(balance);
		const use: BenefitUse = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			balanceId,
			customerId: account.customerId,
			amount: balance.kind === "treatment" ? undefined : input.amount,
			sessions:
				balance.kind === "treatment"
					? (input.sessions ?? 1)
					: undefined,
			idempotencyKey,
			createdAt: Date.now(),
		};
		this.uses.push(use);
		this.audit(
			tenantId,
			"customer-self-service.benefit-used",
			balance.id,
			{
				...this.snapshot(balance),
				useId: use.id,
				amount: use.amount,
				sessions: use.sessions,
			},
			beforeBalance,
			"allowed",
			userId,
		);
		return { balance, use };
	}
}
