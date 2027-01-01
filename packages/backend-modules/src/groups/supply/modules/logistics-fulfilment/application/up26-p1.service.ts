import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import { ApiError, assertString } from "@mer/backend-platform";
import type { LogisticsService, RateQuoteInput } from "./logistics.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (LOGF): carrier fee/speed comparison at order confirmation,
 * one-place bulk dispatch + label printing, and late-delivery
 * prediction with a customer-notification queue. Sending the notice is
 * a messaging seam: notices queue as "awaiting-messaging-provider"
 * until a provider callback marks them sent.
 */
interface CustomerNotice {
	id: string;
	tenantId: string;
	shipmentId: string;
	channel: string;
	message: string;
	status: "awaiting-messaging-provider" | "sent" | "failed";
	createdAt: number;
	sentAt?: number;
}

export class LogisticsUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly logistics: LogisticsService,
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
			objectType: "logistics-fulfilment",
			objectId,
			module: "logistics-fulfilment",
			result,
			before,
			after,
		});
	}

	/** Ranked carrier comparison: cheapest, fastest and best balanced. */
	compareCarriers(tenantId: string, input: RateQuoteInput) {
		const { quotes, platformFee } = this.logistics.quoteRates(
			tenantId,
			input,
		);
		if (quotes.length === 0)
			return { quotes: [], recommendation: undefined, platformFee };
		const maxFee = Math.max(...quotes.map((q) => q.fee));
		const hours = quotes.map(
			(q) => q.estimatedTransitHours ?? q.promiseMaxHours ?? 72,
		);
		const maxHours = Math.max(...hours);
		const ranked = quotes.map((quote, index) => ({
			...quote,
			transitHours: hours[index] as number,
			// 60% fee + 40% speed, lower is better.
			score:
				Math.round(
					(0.6 * (maxFee ? quote.fee / maxFee : 0) +
						0.4 *
							(maxHours
								? (hours[index] as number) / maxHours
								: 0)) *
						1000,
				) / 1000,
		}));
		const cheapest = [...ranked].sort(
			(a, b) => a.fee - b.fee,
		)[0] as (typeof ranked)[number];
		const fastest = [...ranked].sort(
			(a, b) => a.transitHours - b.transitHours || a.fee - b.fee,
		)[0] as (typeof ranked)[number];
		const balanced = [...ranked].sort(
			(a, b) => a.score - b.score,
		)[0] as (typeof ranked)[number];
		return {
			quotes: ranked.sort((a, b) => a.score - b.score),
			platformFee,
			recommendation: {
				cheapest: cheapest.carrierCode,
				fastest: fastest.carrierCode,
				balanced: balanced.carrierCode,
				savingVsMostExpensive: maxFee - cheapest.fee,
			},
		};
	}

	/** Push waybills to carriers and print the label batch in one call. */
	dispatchAndLabel(tenantId: string, input: { shipmentIds: unknown }) {
		if (!Array.isArray(input.shipmentIds) || input.shipmentIds.length === 0)
			throw new ApiError(
				"SHIPMENTS_REQUIRED",
				"Required: at least one shipment to push and print labels for",
				400,
			);
		const shipmentIds = input.shipmentIds.map((id) =>
			assertString(id, "shipmentIds[]"),
		);
		const dispatched = this.logistics.bulkDispatch(tenantId, {
			shipmentIds,
		});
		const labelBatch = this.logistics.createLabelBatch(tenantId, {
			shipmentIds,
		});
		this.audit(
			tenantId,
			"logistics-fulfilment.dispatch-and-label",
			labelBatch.id,
			{
				shipmentIds,
				dispatchedCount: dispatched.length,
				shipments: dispatched.map((shipment) => ({
					id: shipment.id,
					number: shipment.number,
					status: shipment.status,
				})),
				labelBatchId: labelBatch.id,
			},
			{ shipmentIds, shipmentCount: shipmentIds.length },
		);
		return {
			dispatchedCount: dispatched.length,
			shipments: dispatched.map((shipment) => ({
				id: shipment.id,
				number: shipment.number,
				status: shipment.status,
				trackingCode: shipment.trackingCode,
			})),
			labelBatch,
		};
	}

	/**
	 * Late-risk prediction from dispatch time + the carrier service's
	 * advertised transit hours; optionally queues a customer notice.
	 */
	lateRisk(
		tenantId: string,
		input: { notify?: boolean; channel?: string; at?: number } = {},
	) {
		const at = input.at ?? Date.now();
		const services = this.logistics.listCarrierServices(tenantId);
		const active = (
			["dispatched", "in-transit", "out-for-delivery"] as const
		)
			.flatMap(
				(status) =>
					this.logistics.listShipments(
						tenantId,
						{ status },
						{ page: 1, pageSize: 200 },
					).items,
			)
			.filter((shipment) => shipment.dispatchedAt !== undefined);
		const risks = active
			.map((shipment) => {
				const transitHours =
					services.find(
						(service) => service.id === shipment.serviceId,
					)?.estimatedTransitHours ?? 48;
				const expectedAt =
					(shipment.dispatchedAt as number) + transitHours * 3600000;
				const overdueHours = Math.floor((at - expectedAt) / 3600000);
				const elapsedRatio =
					(at - (shipment.dispatchedAt as number)) /
					(transitHours * 3600000);
				const level =
					overdueHours > 0
						? "late"
						: elapsedRatio >= 0.8
							? "at-risk"
							: "on-time";
				return {
					shipmentId: shipment.id,
					number: shipment.number,
					status: shipment.status,
					trackingCode: shipment.trackingCode,
					expectedAt,
					overdueHours: Math.max(0, overdueHours),
					level,
				};
			})
			.filter((risk) => risk.level !== "on-time")
			.sort((a, b) => b.overdueHours - a.overdueHours);
		const notices: CustomerNotice[] = [];
		if (input.notify) {
			const existing = this.store.up26List<CustomerNotice>(
				tenantId,
				"customer-notices",
			);
			for (const risk of risks) {
				const alreadyQueued = existing.some(
					(notice) =>
						notice.shipmentId === risk.shipmentId &&
						notice.status === "awaiting-messaging-provider",
				);
				if (alreadyQueued) continue;
				const notice: CustomerNotice = {
					id: randomUUID(),
					tenantId,
					shipmentId: risk.shipmentId,
					channel: input.channel?.trim() || "sms",
					message:
						risk.level === "late"
							? `Order ${risk.number} giao chậm hơn dự kiến, shop đang kiểm tra với đơn vị vận chuyển và sẽ cập nhật sớm.`
							: `Order ${risk.number} sắp đến hạn giao dự kiến, shop đang theo dõi sát tiến trình.`,
					status: "awaiting-messaging-provider",
					createdAt: Date.now(),
				};
				this.store.up26Insert(tenantId, "customer-notices", notice);
				this.audit(
					tenantId,
					"logistics-fulfilment.customer-notice-queued",
					notice.id,
					{
						...this.snapshot(notice),
						messageLength: notice.message.length,
						level: risk.level,
						overdueHours: risk.overdueHours,
					},
					{
						shipmentId: risk.shipmentId,
						status: risk.status,
						expectedAt: risk.expectedAt,
					},
				);
				notices.push(notice);
			}
		}
		return {
			checkedAt: at,
			lateCount: risks.filter((r) => r.level === "late").length,
			atRiskCount: risks.filter((r) => r.level === "at-risk").length,
			risks,
			noticesQueued: notices.length,
			notices,
		};
	}

	listNotices(tenantId: string) {
		return this.store.up26List<CustomerNotice>(
			tenantId,
			"customer-notices",
		);
	}

	/** Messaging-provider callback seam. */
	recordNoticeResult(
		tenantId: string,
		noticeId: string,
		input: { sent: boolean },
	) {
		const notice = this.listNotices(tenantId).find(
			(entry) => entry.id === noticeId,
		);
		if (!notice)
			throw new ApiError("NOTICE_NOT_FOUND", "Not found: notice", 404);
		if (notice.status !== "awaiting-messaging-provider") {
			this.audit(
				tenantId,
				"logistics-fulfilment.customer-notice-result",
				notice.id,
				{ sent: input.sent, reasonCode: "NOTICE_FINISHED" },
				{
					...this.snapshot(notice),
					messageLength: notice.message.length,
				},
				"denied",
			);
			throw new ApiError(
				"NOTICE_FINISHED",
				"This notice has already been processed",
				409,
			);
		}
		const beforeNotice = {
			...this.snapshot(notice),
			messageLength: notice.message.length,
		};
		notice.status = input.sent ? "sent" : "failed";
		notice.sentAt = input.sent ? Date.now() : undefined;
		this.store.up26Update(tenantId, "customer-notices", notice);
		this.audit(
			tenantId,
			"logistics-fulfilment.customer-notice-result",
			notice.id,
			{ ...this.snapshot(notice), messageLength: notice.message.length },
			beforeNotice,
			input.sent ? "allowed" : "denied",
		);
		return notice;
	}
}
