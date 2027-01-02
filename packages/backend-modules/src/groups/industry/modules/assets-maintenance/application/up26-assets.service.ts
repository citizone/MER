import type { AuditStore } from "@mer/backend-platform";
import { createHash, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertNumber,
	assertString,
	getNumberSetting,
} from "@mer/backend-platform";
import type { Asset } from "../domain/assets-maintenance";
import type { AssetsMaintenanceStore } from "./assets-maintenance-store";
import { fullMonthsBetween } from "./assets-maintenance.service";
import type { AssetsMaintenanceService } from "./assets-maintenance.service";

/**
 * AST-UP26 (P1): asset QR payload + lookup, maintenance reminders by
 * date AND usage, lifecycle cost, depreciation journal proposals for
 * accounting, and idle-asset alerts. All figures derive from the
 * existing register / schedules / tickets / depreciation model; the
 * journal is a *proposal* (status `proposed`) — posting it stays with
 * the accounting module, this service never writes a journal itself.
 */

export interface AssetUsageReading {
	id: string;
	tenantId: string;
	assetId: string;
	usageValue: number;
	unit: string;
	recordedAt: number;
}

export interface AssetUsagePlan {
	tenantId: string;
	assetId: string;
	intervalUsage: number;
	unit: string;
	lastServiceUsage: number;
	updatedAt: number;
}

export interface DepreciationJournalProposal {
	id: string;
	tenantId: string;
	assetId: string;
	assetCode: string;
	period: string;
	amount: number;
	status: "proposed";
	lines: {
		accountCode: string;
		debit: number;
		credit: number;
		memo: string;
	}[];
	createdAt: number;
}

export interface MaintenanceReminder {
	assetId: string;
	assetCode: string;
	assetName: string;
	reason: "date" | "usage";
	dueAt?: number;
	daysUntilDue?: number;
	usageSinceService?: number;
	intervalUsage?: number;
	unit?: string;
	severity: "due-soon" | "overdue";
}

const DAY_MS = 86_400_000;

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function qrChecksum(tenantId: string, code: string): string {
	return createHash("sha256")
		.update(`MER-AST:v1:${tenantKey(tenantId)}:${code}`)
		.digest("hex")
		.slice(0, 10);
}

export class Up26AssetsService {
	private readonly usageReadings = new Map<string, AssetUsageReading[]>();
	private readonly usagePlans = new Map<string, AssetUsagePlan[]>();
	private readonly journalProposals = new Map<
		string,
		DepreciationJournalProposal[]
	>();

	constructor(
		private readonly store: AssetsMaintenanceStore,
		private readonly assets: AssetsMaintenanceService,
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
			objectType: "assets-maintenance",
			objectId,
			module: "assets-maintenance",
			result,
			before,
			after,
		});
	}

	// ── QR payload + lookup ─────────────────────────────────────────────

	qrPayload(tenantId: string, assetId: string) {
		const asset = this.assets.getAsset(tenantId, assetId);
		return {
			assetId: asset.id,
			code: asset.code,
			name: asset.name,
			payload: `MER-AST:v1:${tenantKey(tenantId)}:${asset.code}:${qrChecksum(tenantId, asset.code)}`,
			format: "MER-AST:v1:<tenantId>:<assetCode>:<checksum10>",
		};
	}

	lookupByQr(tenantId: string, payload: string) {
		const raw = assertString(payload, "payload", { maxLength: 300 });
		const parts = raw.split(":");
		if (parts.length !== 5 || parts[0] !== "MER-AST" || parts[1] !== "v1") {
			throw new ApiError(
				"ASSET_QR_INVALID",
				"Asset QR code has an invalid format MER-AST:v1",
				400,
			);
		}
		const [, , qrTenant, code, checksum] = parts as [
			string,
			string,
			string,
			string,
			string,
		];
		if (
			tenantKey(qrTenant) !== tenantKey(tenantId) ||
			checksum !== qrChecksum(tenantId, code)
		) {
			this.audit(
				tenantId,
				"assets-maintenance.qr-lookup",
				code,
				{
					code,
					tenantMatches: tenantKey(qrTenant) === tenantKey(tenantId),
					reasonCode: "ASSET_QR_INVALID",
				},
				undefined,
				"denied",
			);
			throw new ApiError(
				"ASSET_QR_INVALID",
				"QR code does not belong to this organization or has a wrong checksum",
				400,
			);
		}
		const asset = this.store.findAssetByCode(tenantId, code.toUpperCase());
		if (!asset)
			throw new ApiError(
				"ASSET_NOT_FOUND",
				"Not found: asset for the QR code",
				404,
			);
		return this.assetDetail(tenantId, asset);
	}

	private assetDetail(tenantId: string, asset: Asset) {
		const schedules = this.store
			.listSchedules(tenantId)
			.filter((schedule) => schedule.assetId === asset.id)
			.sort((a, b) => a.nextDueAt - b.nextDueAt);
		const tickets = this.store
			.listTickets(tenantId)
			.filter((ticket) => ticket.assetId === asset.id)
			.sort((a, b) => b.reportedAt - a.reportedAt);
		return {
			asset,
			depreciation: this.assets.getDepreciation(tenantId, asset.id),
			schedules,
			nextMaintenanceAt: schedules[0]?.nextDueAt,
			ticketHistory: tickets,
			usage: this.listUsage(tenantId, asset.id),
		};
	}

	// ── Usage readings & plans ──────────────────────────────────────────

	recordUsage(
		tenantId: string,
		assetId: string,
		input: {
			usageValue: number;
			unit: string;
			recordedAt?: number;
			meterReset?: boolean;
		},
	): AssetUsageReading {
		this.assets.getAsset(tenantId, assetId);
		const validator = new FieldValidator();
		let usageValue = 0;
		let unit = "";
		validator.check(() => {
			usageValue = assertNumber(input?.usageValue, "usageValue", {
				min: 0,
			});
		});
		validator.check(() => {
			unit = assertString(input?.unit, "unit", { maxLength: 32 });
		});
		validator.throwIfInvalid();
		const key = tenantKey(tenantId);
		const list = this.usageReadings.get(key) ?? [];
		const last = [...list]
			.filter(
				(reading) =>
					reading.assetId === assetId && reading.unit === unit,
			)
			.sort((a, b) => b.recordedAt - a.recordedAt)[0];
		if (last && usageValue < last.usageValue && input.meterReset !== true) {
			this.audit(
				tenantId,
				"assets-maintenance.usage-recorded",
				assetId,
				{
					usageValue,
					unit,
					meterReset: false,
					reasonCode: "USAGE_REGRESSION",
				},
				this.snapshot(last),
				"denied",
			);
			throw new ApiError(
				"USAGE_REGRESSION",
				`Usage reading ${usageValue} is lower than the previous reading ${last.usageValue}; send meterReset=true if the meter was replaced`,
				400,
			);
		}
		const reading: AssetUsageReading = {
			id: randomUUID(),
			tenantId: key,
			assetId,
			usageValue,
			unit,
			recordedAt: input.recordedAt ?? Date.now(),
		};
		list.push(reading);
		this.usageReadings.set(key, list);
		this.audit(
			tenantId,
			"assets-maintenance.usage-recorded",
			reading.id,
			this.snapshot(reading),
			last ? this.snapshot(last) : undefined,
		);
		return reading;
	}

	listUsage(tenantId: string, assetId: string): AssetUsageReading[] {
		return (this.usageReadings.get(tenantKey(tenantId)) ?? [])
			.filter((reading) => reading.assetId === assetId)
			.sort((a, b) => b.recordedAt - a.recordedAt);
	}

	setUsagePlan(
		tenantId: string,
		assetId: string,
		input: {
			intervalUsage: number;
			unit: string;
			lastServiceUsage?: number;
		},
	): AssetUsagePlan {
		this.assets.getAsset(tenantId, assetId);
		const plan: AssetUsagePlan = {
			tenantId: tenantKey(tenantId),
			assetId,
			intervalUsage: assertNumber(input?.intervalUsage, "intervalUsage", {
				min: 0.0001,
			}),
			unit: assertString(input?.unit, "unit", { maxLength: 32 }),
			lastServiceUsage: input.lastServiceUsage ?? 0,
			updatedAt: Date.now(),
		};
		const previous = (this.usagePlans.get(plan.tenantId) ?? []).find(
			(entry) => entry.assetId === assetId,
		);
		const list = (this.usagePlans.get(plan.tenantId) ?? []).filter(
			(entry) => entry.assetId !== assetId,
		);
		list.push(plan);
		this.usagePlans.set(plan.tenantId, list);
		this.audit(
			tenantId,
			"assets-maintenance.usage-plan-set",
			assetId,
			this.snapshot(plan),
			previous ? this.snapshot(previous) : undefined,
		);
		return plan;
	}

	// ── Reminders (date + usage) ────────────────────────────────────────

	maintenanceReminders(
		tenantId: string,
		input: { withinDays?: number; at?: number } = {},
	): MaintenanceReminder[] {
		const at = input.at ?? Date.now();
		const withinDays =
			input.withinDays ??
			getNumberSetting(tenantId, "assets.maintenanceDueWithinDays", 30);
		const reminders: MaintenanceReminder[] = [];
		const assetById = new Map(
			this.store.listAssets(tenantId).map((asset) => [asset.id, asset]),
		);
		for (const schedule of this.store.listSchedules(tenantId)) {
			const asset = assetById.get(schedule.assetId);
			if (!asset || asset.status === "retired") continue;
			const daysUntilDue = Math.ceil((schedule.nextDueAt - at) / DAY_MS);
			if (daysUntilDue > withinDays) continue;
			reminders.push({
				assetId: asset.id,
				assetCode: asset.code,
				assetName: asset.name,
				reason: "date",
				dueAt: schedule.nextDueAt,
				daysUntilDue,
				severity: daysUntilDue < 0 ? "overdue" : "due-soon",
			});
		}
		for (const plan of this.usagePlans.get(tenantKey(tenantId)) ?? []) {
			const asset = assetById.get(plan.assetId);
			if (!asset || asset.status === "retired") continue;
			const latest = this.listUsage(tenantId, plan.assetId).find(
				(reading) => reading.unit === plan.unit,
			);
			if (!latest) continue;
			const usageSinceService = latest.usageValue - plan.lastServiceUsage;
			if (usageSinceService < plan.intervalUsage * 0.9) continue;
			reminders.push({
				assetId: asset.id,
				assetCode: asset.code,
				assetName: asset.name,
				reason: "usage",
				usageSinceService,
				intervalUsage: plan.intervalUsage,
				unit: plan.unit,
				severity:
					usageSinceService >= plan.intervalUsage
						? "overdue"
						: "due-soon",
			});
		}
		return reminders.sort((a, b) =>
			a.severity === b.severity ? 0 : a.severity === "overdue" ? -1 : 1,
		);
	}

	// ── Lifecycle cost ──────────────────────────────────────────────────

	lifecycleCost(tenantId: string, assetId: string) {
		const asset = this.assets.getAsset(tenantId, assetId);
		const tickets = this.store
			.listTickets(tenantId)
			.filter((ticket) => ticket.assetId === assetId);
		const maintenanceCost = tickets
			.filter((ticket) => ticket.status === "done")
			.reduce((sum, ticket) => sum + ticket.cost, 0);
		const depreciation = this.assets.getDepreciation(tenantId, assetId);
		const ageMonths = Math.max(1, depreciation.elapsedMonths);
		const totalCostOfOwnership = asset.purchasePrice + maintenanceCost;
		return {
			assetId: asset.id,
			code: asset.code,
			purchasePrice: asset.purchasePrice,
			maintenanceCost,
			completedTickets: tickets.filter(
				(ticket) => ticket.status === "done",
			).length,
			openTickets: tickets.filter(
				(ticket) =>
					ticket.status === "reported" ||
					ticket.status === "in-progress",
			).length,
			accumulatedDepreciation: depreciation.accumulated,
			bookValue: depreciation.bookValue,
			totalCostOfOwnership,
			costPerMonth: Math.round(totalCostOfOwnership / ageMonths),
			maintenanceCostRatioPct:
				asset.purchasePrice > 0
					? Math.round(
							(maintenanceCost / asset.purchasePrice) * 10000,
						) / 100
					: 0,
		};
	}

	// ── Depreciation journal proposal (accounting seam) ─────────────────

	depreciationJournalProposal(
		tenantId: string,
		assetId: string,
		input: {
			period: string;
			expenseAccountCode?: string;
			accumulatedAccountCode?: string;
		},
	): DepreciationJournalProposal {
		const asset = this.assets.getAsset(tenantId, assetId);
		const period = assertString(input?.period, "period", { maxLength: 7 });
		if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
			throw new ApiError(
				"INVALID_PERIOD",
				"period must be in the format YYYY-MM",
				400,
			);
		}
		const key = tenantKey(tenantId);
		const list = this.journalProposals.get(key) ?? [];
		const existing = list.find(
			(entry) => entry.assetId === assetId && entry.period === period,
		);
		if (existing) return existing; // idempotent per asset + period
		const [year, month] = period.split("-").map(Number) as [number, number];
		const periodEnd = Date.UTC(year, month, 1) - 1;
		const snapshot = this.assets.getDepreciation(
			tenantId,
			assetId,
			periodEnd,
		);
		const monthsElapsed = fullMonthsBetween(asset.purchasedAt, periodEnd);
		// Final month absorbs the rounding remainder so accumulated
		// depreciation lands exactly on the purchase price.
		const charge =
			monthsElapsed <= 0 || monthsElapsed > asset.depreciationMonths
				? 0
				: monthsElapsed === asset.depreciationMonths
					? asset.purchasePrice -
						snapshot.monthlyAmount * (asset.depreciationMonths - 1)
					: snapshot.monthlyAmount;
		const proposal: DepreciationJournalProposal = {
			id: randomUUID(),
			tenantId: key,
			assetId,
			assetCode: asset.code,
			period,
			amount: charge,
			status: "proposed",
			lines: [
				{
					accountCode: input.expenseAccountCode ?? "627",
					debit: charge,
					credit: 0,
					memo: `Depreciation ${asset.code} period ${period}`,
				},
				{
					accountCode: input.accumulatedAccountCode ?? "214",
					debit: 0,
					credit: charge,
					memo: `Accumulated depreciation ${asset.code} period ${period}`,
				},
			],
			createdAt: Date.now(),
		};
		list.push(proposal);
		this.journalProposals.set(key, list);
		this.audit(
			tenantId,
			"assets-maintenance.depreciation-proposed",
			proposal.id,
			{
				...this.snapshot(proposal),
				lines: proposal.lines.map(({ memo: _memo, ...line }) => line),
			},
			{
				assetId,
				assetCode: asset.code,
				period,
				monthsElapsed,
				monthlyAmount: snapshot.monthlyAmount,
			},
		);
		return proposal;
	}

	listJournalProposals(tenantId: string): DepreciationJournalProposal[] {
		return [...(this.journalProposals.get(tenantKey(tenantId)) ?? [])].sort(
			(a, b) => b.createdAt - a.createdAt,
		);
	}

	// ── Idle assets ─────────────────────────────────────────────────────

	idleAssets(
		tenantId: string,
		input: { idleDays?: number; at?: number } = {},
	) {
		const at = input.at ?? Date.now();
		const idleDays =
			input.idleDays ?? getNumberSetting(tenantId, "assets.idleDays", 90);
		const tickets = this.store.listTickets(tenantId);
		return this.store
			.listAssets(tenantId)
			.filter((asset) => asset.status === "active")
			.map((asset) => {
				const lastTicketAt = tickets
					.filter((ticket) => ticket.assetId === asset.id)
					.reduce(
						(max, ticket) => Math.max(max, ticket.reportedAt),
						0,
					);
				const lastUsageAt =
					this.listUsage(tenantId, asset.id)[0]?.recordedAt ?? 0;
				const lastActivityAt = Math.max(
					asset.updatedAt,
					lastTicketAt,
					lastUsageAt,
				);
				const idleForDays = Math.floor((at - lastActivityAt) / DAY_MS);
				return {
					assetId: asset.id,
					code: asset.code,
					name: asset.name,
					location: asset.location,
					departmentId: asset.departmentId,
					lastActivityAt,
					idleForDays,
					bookValue: this.assets.getDepreciation(
						tenantId,
						asset.id,
						at,
					).bookValue,
				};
			})
			.filter(
				(entry) => entry.idleForDays >= idleDays && entry.bookValue > 0,
			)
			.sort((a, b) => b.idleForDays - a.idleForDays);
	}
}
