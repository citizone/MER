import type { AuditStore } from "@mer/backend-platform";
import {
	ApiError,
	assertNumber,
	assertString,
	getNumberSetting,
} from "@mer/backend-platform";
import type { DeliveryCodService } from "./delivery-cod.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (LOG): batch COD reconciliation that auto-clears matching
 * waybills and surfaces only exceptions, a transparent settlement
 * schedule, and failed/returned delivery alerts.
 */
interface SettlementSchedule {
	id: string;
	tenantId: string;
	/** 0 = Sunday .. 6 = Saturday (local). */
	weekday: number;
	cutoffHour: number;
	updatedAt: number;
}

export class DeliveryCodUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly delivery: DeliveryCodService,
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
			if (key === "payload" && entry && typeof entry === "object") {
				out.payloadKeys = Object.keys(entry as Record<string, unknown>);
				continue;
			}
			if (key === "validRows" && Array.isArray(entry)) {
				out.validRowCount = entry.length;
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
			objectType: "delivery-cod",
			objectId,
			module: "delivery-cod",
			result,
			before,
			after,
		});
	}

	/**
	 * Reconciles a carrier/shipper COD batch line by line. Matching
	 * lines can be settled immediately into a real remittance; only
	 * exceptions (short, over, unknown, not delivered) need handling.
	 */
	reconcileBatch(
		tenantId: string,
		input: {
			shipperId?: string;
			shipperName?: string;
			lines: { deliveryId: string; collectedAmount: number }[];
			settleMatched?: boolean;
		},
	) {
		if (!Array.isArray(input.lines) || input.lines.length === 0)
			throw new ApiError(
				"COD_LINES_REQUIRED",
				"Required: at least one reconciliation line",
				400,
			);
		const matched: { deliveryId: string; amount: number }[] = [];
		const exceptions: {
			deliveryId: string;
			kind:
				| "short"
				| "over"
				| "unknown"
				| "not-delivered"
				| "duplicate"
				| "already-remitted";
			expected?: number;
			reported: number;
			difference?: number;
		}[] = [];
		const seen = new Set<string>();
		for (const line of input.lines) {
			const deliveryId = assertString(
				line.deliveryId,
				"lines[].deliveryId",
			);
			const reported = assertNumber(
				line.collectedAmount,
				"lines[].collectedAmount",
				{
					min: 0,
					integer: true,
				},
			);
			if (seen.has(deliveryId)) {
				exceptions.push({ deliveryId, kind: "duplicate", reported });
				continue;
			}
			seen.add(deliveryId);
			let delivery;
			try {
				delivery = this.delivery.getDelivery(tenantId, deliveryId);
			} catch {
				exceptions.push({ deliveryId, kind: "unknown", reported });
				continue;
			}
			if (delivery.codStatus === "remitted") {
				exceptions.push({
					deliveryId,
					kind: "already-remitted",
					expected: delivery.codAmount,
					reported,
				});
				continue;
			}
			if (
				delivery.status !== "delivered" ||
				delivery.codStatus === "none"
			) {
				exceptions.push({
					deliveryId,
					kind: "not-delivered",
					expected: delivery.codAmount,
					reported,
				});
				continue;
			}
			if (reported === delivery.codAmount)
				matched.push({ deliveryId, amount: reported });
			else
				exceptions.push({
					deliveryId,
					kind: reported < delivery.codAmount ? "short" : "over",
					expected: delivery.codAmount,
					reported,
					difference: reported - delivery.codAmount,
				});
		}
		let remittance;
		if (input.settleMatched && matched.length > 0) {
			remittance = this.delivery.createRemittance(tenantId, {
				shipperId: input.shipperId,
				shipperName: input.shipperName,
				deliveryIds: matched.map((entry) => entry.deliveryId),
				remittedAmount: matched.reduce(
					(sum, entry) => sum + entry.amount,
					0,
				),
			});
		}
		this.audit(
			tenantId,
			"delivery-cod.batch-reconciled",
			remittance?.id ?? "",
			{
				shipperId: input.shipperId,
				hasShipperName: Boolean(input.shipperName),
				lineCount: input.lines.length,
				matchedCount: matched.length,
				matchedAmount: matched.reduce(
					(sum, entry) => sum + entry.amount,
					0,
				),
				exceptionCount: exceptions.length,
				exceptions,
				settleMatched: Boolean(input.settleMatched),
				remittanceId: remittance?.id,
			},
			{
				lineCount: input.lines.length,
				declaredTotal: input.lines.reduce(
					(sum, line) => sum + line.collectedAmount,
					0,
				),
			},
		);
		return {
			matchedCount: matched.length,
			matchedAmount: matched.reduce(
				(sum, entry) => sum + entry.amount,
				0,
			),
			exceptionCount: exceptions.length,
			exceptions,
			remittance,
		};
	}

	setSettlementSchedule(
		tenantId: string,
		input: { weekday: number; cutoffHour?: number },
	) {
		const schedule: SettlementSchedule = {
			id: "default",
			tenantId,
			weekday: assertNumber(input.weekday, "weekday", {
				min: 0,
				max: 6,
				integer: true,
			}),
			cutoffHour: assertNumber(
				input.cutoffHour ??
					getNumberSetting(tenantId, "delivery.cutoffHour", 17),
				"cutoffHour",
				{
					min: 0,
					max: 23,
					integer: true,
				},
			),
			updatedAt: Date.now(),
		};
		const previous = this.store.up26List<SettlementSchedule>(
			tenantId,
			"settlement-schedule",
		)[0];
		this.store.up26Update(tenantId, "settlement-schedule", schedule);
		this.audit(
			tenantId,
			"delivery-cod.settlement-schedule-set",
			schedule.id,
			this.snapshot(schedule),
			previous ? this.snapshot(previous) : undefined,
		);
		return schedule;
	}

	/** Next settlement dates with the COD cash currently outstanding. */
	settlementCalendar(
		tenantId: string,
		input: {
			shipperId?: string;
			shipperName?: string;
			weeks?: number;
		} = {},
	) {
		const schedule =
			this.store.up26List<SettlementSchedule>(
				tenantId,
				"settlement-schedule",
			)[0] ?? ({ weekday: 5, cutoffHour: 17 } as SettlementSchedule);
		const summary = this.delivery.getCodSummary(tenantId, {
			shipperId: input.shipperId,
			shipperName: input.shipperName,
		});
		const weeks = Math.min(Math.max(input.weeks ?? 4, 1), 12);
		const upcoming: { settleAt: number; outstandingAmount: number }[] = [];
		const cursor = new Date();
		cursor.setHours(schedule.cutoffHour, 0, 0, 0);
		while (upcoming.length < weeks) {
			if (
				cursor.getDay() === schedule.weekday &&
				cursor.getTime() > Date.now()
			)
				upcoming.push({
					settleAt: cursor.getTime(),
					outstandingAmount:
						upcoming.length === 0 ? summary.outstanding : 0,
				});
			cursor.setDate(cursor.getDate() + 1);
		}
		const history = this.delivery
			.listRemittances(
				tenantId,
				{ shipperId: input.shipperId, shipperName: input.shipperName },
				{ page: 1, pageSize: 20 },
			)
			.items.map((entry) => ({
				id: entry.id,
				expectedAmount: entry.expectedAmount,
				remittedAmount: entry.remittedAmount,
				difference: entry.difference,
				createdAt: entry.createdAt,
			}));
		return { schedule, summary, upcoming, history };
	}

	/** Failed/returned deliveries needing action, oldest first. */
	failureAlerts(tenantId: string, input: { minAgeHours?: number } = {}) {
		const minAgeMs = (input.minAgeHours ?? 0) * 3600 * 1000;
		const now = Date.now();
		const alerts = (["failed", "returned"] as const).flatMap((status) =>
			this.delivery
				.listDeliveries(
					tenantId,
					{ status },
					{ page: 1, pageSize: 200 },
				)
				.items.filter((entry) => now - entry.updatedAt >= minAgeMs)
				.map((entry) => ({
					deliveryId: entry.id,
					number: entry.number,
					status: entry.status,
					address: entry.address,
					codAmount: entry.codAmount,
					failureReason: entry.failureReason,
					ageHours: Math.floor((now - entry.updatedAt) / 3600000),
					action:
						entry.status === "failed"
							? "Contact the customer to reschedule delivery or return to sender"
							: "Receive returned goods into stock and reconcile COD",
				})),
		);
		return {
			alertCount: alerts.length,
			failedCount: alerts.filter((a) => a.status === "failed").length,
			returnedCount: alerts.filter((a) => a.status === "returned").length,
			codAtRisk: alerts.reduce((sum, a) => sum + a.codAmount, 0),
			alerts: alerts.sort((a, b) => b.ageHours - a.ageHours),
		};
	}
}
