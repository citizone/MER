import type { AuditStore } from "@mer/backend-platform";
import { randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNumber,
	assertString,
	divideTo,
	roundTo,
} from "@mer/backend-platform";
import type { PosSalesService } from "../../../../sales/modules/pos-sales/application/pos-sales.service";
import {
	metricLabelEn,
	metricLabelKey,
	type AlertInstance,
	type ReportChannel,
} from "../domain/reporting-alerts";
import type { ReportingAlertsStore } from "./reporting-alerts-store";
import type {
	CallOptions,
	ReportingAlertsService,
} from "./reporting-alerts.service";

/**
 * DATA-UP26 (P1): automatic digest over live metrics + open
 * alerts, grouped alerts turned into owned tasks with due dates, and
 * revenue root-cause analysis comparing two windows by warehouse,
 * payment method, SKU and salesperson. External digest delivery stays
 * behind the existing notifier seam: in-app digests are ready
 * immediately, email/SMS/Zalo digests are recorded as `queued`.
 */

export interface ReportDigest {
	id: string;
	tenantId: string;
	windowDays: number;
	channel: ReportChannel;
	recipients: string[];
	deliveryStatus: "in-app-ready" | "queued";
	subject: string;
	/** Locale key + params for the system-composed subject. */
	subjectKey: string;
	subjectParams: Record<string, string | number>;
	body: string;
	/** Body as locale-key lines so clients render en or vi. */
	bodyLines: {
		key: string;
		params: Record<string, string | number>;
		text: string;
	}[];
	metrics: { metric: string; metricKey: string; value: number }[];
	openAlerts: number;
	criticalAlerts: number;
	createdAt: number;
}

export interface AlertTask {
	id: string;
	tenantId: string;
	alertInstanceId: string;
	assigneeId: string;
	dueAt: number;
	status: "open" | "done" | "overdue";
	note?: string;
	createdAt: number;
	updatedAt: number;
}

const DAY_MS = 86_400_000;

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function round2(value: number): number {
	return roundTo(value, 2);
}

export class Up26ReportingService {
	private readonly digests = new Map<string, ReportDigest[]>();
	private readonly alertTasks = new Map<string, AlertTask[]>();

	constructor(
		private readonly store: ReportingAlertsStore,
		private readonly reporting: ReportingAlertsService,
		private readonly posSales?: PosSalesService,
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
					"bodyLines",
					"subject",
					"subjectParams",
					"recipients",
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
					"imageRef",
					"extractedFields",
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
			objectType: "reporting-alerts",
			objectId,
			module: "reporting-alerts",
			result,
			before,
			after,
		});
	}

	// ── Digest ──────────────────────────────────────────────────────────

	runDigest(
		tenantId: string,
		input: {
			windowDays?: number;
			channel?: ReportChannel;
			recipients?: string[];
		} = {},
	): ReportDigest {
		const windowDays =
			input.windowDays === undefined
				? 1
				: assertNumber(input.windowDays, "windowDays", {
						integer: true,
						min: 1,
						max: 90,
					});
		const channel = assertEnum(input.channel ?? "in-app", "channel", [
			"in-app",
			"email",
			"sms",
			"zalo",
		] as const);
		const snapshots = this.reporting.getMetrics(tenantId, { windowDays });
		const instances = this.store.listInstances(tenantId);
		const open = instances.filter((entry) => entry.status !== "resolved");
		const critical = open.filter((entry) => entry.severity === "critical");
		const bodyLines: {
			key: string;
			params: Record<string, string | number>;
			text: string;
		}[] = [
			{
				key: "mer.system.notification.digestBodyHeader",
				params: { v0: windowDays },
				text: `Metrics for the last ${windowDays} last days:`,
			},
			...snapshots.map((snapshot) => ({
				key: "mer.system.notification.digestMetricLine",
				// v0 is the metric label locale key, not the raw metric.
				params: {
					v0: metricLabelKey(snapshot.metric),
					v1: snapshot.value,
					metric: snapshot.metric,
					metricKey: metricLabelKey(snapshot.metric),
				},
				text: `- ${metricLabelEn(snapshot.metric)}: ${snapshot.value}`,
			})),
			{
				key: "mer.system.notification.digestOpenAlerts",
				params: { v0: open.length, v1: critical.length },
				text: `Open alerts: ${open.length} (critical: ${critical.length})`,
			},
		];
		const digest: ReportDigest = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			windowDays,
			channel,
			recipients: input.recipients ?? [],
			deliveryStatus: channel === "in-app" ? "in-app-ready" : "queued",
			subject: `Digest MER ${windowDays} days: ${open.length} open alerts`,
			subjectKey: "mer.system.notification.digestSubject",
			subjectParams: { v0: windowDays, v1: open.length },
			body: bodyLines.map((line) => line.text).join("\n"),
			bodyLines,
			metrics: snapshots.map((snapshot) => ({
				metric: snapshot.metric,
				metricKey: metricLabelKey(snapshot.metric),
				value: snapshot.value,
			})),
			openAlerts: open.length,
			criticalAlerts: critical.length,
			createdAt: Date.now(),
		};
		const list = this.digests.get(digest.tenantId) ?? [];
		list.push(digest);
		this.digests.set(digest.tenantId, list);
		this.audit(tenantId, "reporting-alerts.digest-generated", digest.id, {
			...this.snapshot(digest),
			recipientCount: digest.recipients.length,
		});
		return digest;
	}

	listDigests(tenantId: string): ReportDigest[] {
		return [...(this.digests.get(tenantKey(tenantId)) ?? [])].sort(
			(a, b) => b.createdAt - a.createdAt,
		);
	}

	// ── Alerts as owned tasks ───────────────────────────────────────────

	assignAlertTask(
		tenantId: string,
		instanceId: string,
		input: { assigneeId: string; dueAt: number; note?: string },
		options: CallOptions = {},
	): { task: AlertTask; alert: AlertInstance } {
		const assigneeId = assertString(input?.assigneeId, "assigneeId");
		assertNumber(input?.dueAt, "dueAt", { min: 1 });
		const alert = this.reporting.acknowledgeInstance(
			tenantId,
			instanceId,
			{ assigneeId, note: input.note },
			options,
		);
		const key = tenantKey(tenantId);
		const list = this.alertTasks.get(key) ?? [];
		const existing = list.find(
			(task) =>
				task.alertInstanceId === instanceId && task.status !== "done",
		);
		if (existing) {
			const beforeTask = this.snapshot(existing);
			existing.assigneeId = assigneeId;
			existing.dueAt = input.dueAt;
			existing.note = input.note;
			existing.updatedAt = Date.now();
			const refreshed = this.refreshTask(existing);
			this.audit(
				tenantId,
				"reporting-alerts.alert-task-assigned",
				existing.id,
				{
					...this.snapshot(refreshed),
					hasNote: Boolean(existing.note),
				},
				beforeTask,
				"allowed",
				options.actorId,
			);
			return { task: refreshed, alert };
		}
		const task: AlertTask = {
			id: randomUUID(),
			tenantId: key,
			alertInstanceId: instanceId,
			assigneeId,
			dueAt: input.dueAt,
			status: "open",
			note: input.note,
			createdAt: Date.now(),
			updatedAt: Date.now(),
		};
		list.push(task);
		this.alertTasks.set(key, list);
		const refreshed = this.refreshTask(task);
		this.audit(
			tenantId,
			"reporting-alerts.alert-task-assigned",
			task.id,
			{ ...this.snapshot(refreshed), hasNote: Boolean(task.note) },
			{ alertInstanceId: instanceId, alertStatus: alert.status },
			"allowed",
			options.actorId,
		);
		return { task: refreshed, alert };
	}

	private refreshTask(task: AlertTask): AlertTask {
		if (task.status === "open" && task.dueAt < Date.now()) {
			task.status = "overdue";
		}
		return task;
	}

	listAlertTasks(
		tenantId: string,
		filter: { assigneeId?: string; status?: AlertTask["status"] } = {},
	): AlertTask[] {
		return (this.alertTasks.get(tenantKey(tenantId)) ?? [])
			.map((task) => this.refreshTask(task))
			.filter(
				(task) =>
					(filter.assigneeId === undefined ||
						task.assigneeId === filter.assigneeId) &&
					(filter.status === undefined ||
						task.status === filter.status),
			)
			.sort((a, b) => a.dueAt - b.dueAt);
	}

	completeAlertTask(
		tenantId: string,
		taskId: string,
		options: CallOptions = {},
	): AlertTask {
		const task = (this.alertTasks.get(tenantKey(tenantId)) ?? []).find(
			(entry) => entry.id === taskId,
		);
		if (!task)
			throw new ApiError(
				"ALERT_TASK_NOT_FOUND",
				"Not found: alert task",
				404,
			);
		const beforeTask = this.snapshot(task);
		task.status = "done";
		task.updatedAt = Date.now();
		this.reporting.resolveInstance(
			tenantId,
			task.alertInstanceId,
			{},
			options,
		);
		this.audit(
			tenantId,
			"reporting-alerts.alert-task-completed",
			task.id,
			{ ...this.snapshot(task), hasNote: Boolean(task.note) },
			beforeTask,
			"allowed",
			options.actorId,
		);
		return task;
	}

	// ── Revenue root-cause analysis ─────────────────────────────────────

	revenueRootCause(
		tenantId: string,
		input: { windowDays?: number; at?: number } = {},
	) {
		if (!this.posSales) {
			throw new ApiError(
				"METRIC_SOURCE_UNAVAILABLE",
				"pos-sales service is not wired",
				409,
			);
		}
		const windowDays =
			input.windowDays === undefined
				? 7
				: assertNumber(input.windowDays, "windowDays", {
						integer: true,
						min: 1,
						max: 365,
					});
		const at = input.at ?? Date.now() + 1;
		const currentFrom = at - windowDays * DAY_MS;
		const previousFrom = currentFrom - windowDays * DAY_MS;
		const orders: ReturnType<PosSalesService["listOrders"]>["items"] = [];
		let page = 1;
		for (;;) {
			const result = this.posSales.listOrders(
				tenantId,
				{},
				{ page, pageSize: 200 },
			);
			orders.push(...result.items);
			if (result.items.length === 0 || page * 200 >= result.total) break;
			page += 1;
		}
		const usable = orders.filter((order) => order.status !== "returned");
		const current = usable.filter(
			(order) => order.createdAt >= currentFrom && order.createdAt < at,
		);
		const previous = usable.filter(
			(order) =>
				order.createdAt >= previousFrom &&
				order.createdAt < currentFrom,
		);
		const sum = (list: typeof usable) =>
			list.reduce((total, order) => total + order.total, 0);
		const currentRevenue = sum(current);
		const previousRevenue = sum(previous);
		const delta = currentRevenue - previousRevenue;

		const dimension = (
			name: string,
			pick: (order: (typeof usable)[number]) => [string, number][],
		) => {
			const totals = new Map<
				string,
				{ current: number; previous: number }
			>();
			for (const order of current) {
				for (const [key, amount] of pick(order)) {
					const row = totals.get(key) ?? { current: 0, previous: 0 };
					row.current += amount;
					totals.set(key, row);
				}
			}
			for (const order of previous) {
				for (const [key, amount] of pick(order)) {
					const row = totals.get(key) ?? { current: 0, previous: 0 };
					row.previous += amount;
					totals.set(key, row);
				}
			}
			return {
				dimension: name,
				rows: [...totals.entries()]
					.map(([key, row]) => ({
						key,
						current: row.current,
						previous: row.previous,
						delta: row.current - row.previous,
						contributionPct:
							delta === 0
								? 0
								: round2(
										((row.current - row.previous) /
											Math.abs(delta)) *
											100,
									),
					}))
					.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
					.slice(0, 10),
			};
		};

		const dimensions = [
			dimension("warehouse", (order) => [
				[order.warehouseId, order.total],
			]),
			dimension("paymentMethod", (order) => [
				[order.paymentMethod, order.total],
			]),
			dimension("salesperson", (order) => [
				[order.salespersonId ?? "unassigned", order.total],
			]),
			dimension("sku", (order) =>
				order.lines.map(
					(line) => [line.sku, line.lineTotal] as [string, number],
				),
			),
		];
		const topDriver = dimensions
			.flatMap((entry) =>
				entry.rows.map((row) => ({
					dimension: entry.dimension,
					...row,
				})),
			)
			.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))[0];
		return {
			windowDays,
			current: {
				from: currentFrom,
				to: at,
				revenue: currentRevenue,
				orders: current.length,
				averageOrderValue:
					current.length === 0
						? 0
						: divideTo(currentRevenue, current.length),
			},
			previous: {
				from: previousFrom,
				to: currentFrom,
				revenue: previousRevenue,
				orders: previous.length,
				averageOrderValue:
					previous.length === 0
						? 0
						: divideTo(previousRevenue, previous.length),
			},
			delta,
			deltaPct:
				previousRevenue === 0
					? null
					: round2((delta / previousRevenue) * 100),
			direction: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
			topDriver,
			dimensions,
			generatedAt: Date.now(),
		};
	}
}
