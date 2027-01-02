import { createHash, randomUUID } from "node:crypto";
import {
	ApiError,
	assertEnum,
	assertNumber,
	assertString,
	getNumberSetting,
} from "@mer/backend-platform";
import type { AuditStore } from "@mer/backend-platform";
import { isDateString } from "../domain/hrm-payroll";
import type { HrmPayrollService } from "./hrm-payroll.service";
import type { Up26Store } from "../../../../system/modules/industry-packs/application/up26-p1.service";

/**
 * UP26 P1 (HRM): QR/GPS/face attendance, split-shift + overtime
 * computation, e-payslip difference explanation, and the one-flow
 * payroll → tax/insurance → accounting summary. QR tokens are rotating
 * HMAC-style hashes of a per-site secret; GPS is distance-checked
 * against the registered site; face recognition is a provider seam —
 * the punch stays "awaiting-verification" until the provider callback,
 * and only then is the real check-in recorded.
 */
interface AttendanceSite {
	id: string;
	tenantId: string;
	name: string;
	latitude: number;
	longitude: number;
	radiusMeters: number;
	qrSecret: string;
	createdAt: number;
}

interface FacePunch {
	id: string;
	tenantId: string;
	employeeId: string;
	direction: "check-in" | "check-out";
	date: string;
	at: number;
	status: "awaiting-verification" | "verified" | "rejected";
	providerRef?: string;
	createdAt: number;
}

const QR_WINDOW_MS = 5 * 60 * 1000;

export interface HrmUp26CallOptions {
	actorId?: string;
	correlationId?: string;
	/** When false, the orchestrating caller owns audit emission. */
	emitSideEffects?: boolean;
}

export interface HrmUp26ServiceDeps {
	audit?: AuditStore;
}

export class HrmUp26Service {
	constructor(
		private readonly store: Up26Store,
		private readonly hrm: HrmPayrollService,
		private readonly deps: HrmUp26ServiceDeps = {},
	) {}

	registerSite(
		tenantId: string,
		input: {
			name: string;
			latitude: number;
			longitude: number;
			radiusMeters?: number;
		},
		options: HrmUp26CallOptions = {},
	) {
		const site: AttendanceSite = {
			id: randomUUID(),
			tenantId,
			name: assertString(input?.name, "name"),
			latitude: assertNumber(input?.latitude, "latitude", {
				min: -90,
				max: 90,
			}),
			longitude: assertNumber(input?.longitude, "longitude", {
				min: -180,
				max: 180,
			}),
			radiusMeters: assertNumber(
				input?.radiusMeters ??
					getNumberSetting(tenantId, "hrm.attendanceSiteRadiusMeters", 200),
				"radiusMeters",
				{
					min: 10,
					max: 5000,
				},
			),
			qrSecret: randomUUID(),
			createdAt: Date.now(),
		};
		this.store.up26Insert(tenantId, "attendance-sites", site);
		this.audit(
			options,
			tenantId,
			"hrm.attendance-site-registered",
			"attendance-site",
			site.id,
			this.siteSnapshot(site),
		);
		return publicSite(site);
	}

	listSites(tenantId: string) {
		return this.sites(tenantId)
			.sort((a, b) => b.createdAt - a.createdAt)
			.map(publicSite);
	}

	/** Rotating QR token for the site's current 5-minute window. */
	issueQrToken(tenantId: string, siteId: string, at = Date.now()) {
		const site = this.site(tenantId, siteId);
		return {
			siteId: site.id,
			token: qrToken(site, at),
			expiresAt: (Math.floor(at / QR_WINDOW_MS) + 1) * QR_WINDOW_MS,
		};
	}

	/**
	 * Verified attendance punch. QR and GPS verify locally and record
	 * the real check-in/check-out; face queues for the provider seam.
	 */
	punch(
		tenantId: string,
		input: {
			employeeId: string;
			date: string;
			direction: string;
			method: string;
			siteId?: string;
			qrToken?: string;
			latitude?: number;
			longitude?: number;
			at?: number;
		},
		options: HrmUp26CallOptions = {},
	) {
		const employee = this.hrm.getEmployee(
			tenantId,
			assertString(input.employeeId, "employeeId"),
		);
		const direction = assertEnum(input.direction, "direction", [
			"check-in",
			"check-out",
		] as const);
		const method = assertEnum(input.method, "method", [
			"qr",
			"gps",
			"face",
		] as const);
		const at =
			input.at === undefined
				? Date.now()
				: assertNumber(input.at, "at", { min: 0 });
		if (typeof input.date !== "string" || !isDateString(input.date)) {
			throw new ApiError(
				"INVALID_DATE",
				"date must be a valid YYYY-MM-DD calendar date",
				400,
			);
		}
		if (method === "face") {
			const punch: FacePunch = {
				id: randomUUID(),
				tenantId,
				employeeId: employee.id,
				direction,
				date: input.date,
				at,
				status: "awaiting-verification",
				createdAt: Date.now(),
			};
			this.store.up26Insert(tenantId, "face-punches", punch);
			this.audit(
				{ ...options, actorId: options.actorId ?? employee.id },
				tenantId,
				"hrm.face-punch-queued",
				"face-punch",
				punch.id,
				this.facePunchSnapshot(punch),
			);
			return {
				method,
				direction,
				status: punch.status,
				punchId: punch.id,
				note: "Waiting for the face-verification provider; attendance not recorded yet",
			};
		}
		const site = this.site(tenantId, assertString(input.siteId, "siteId"));
		if (method === "qr") {
			const token = assertString(input.qrToken, "qrToken");
			const valid = [at, at - QR_WINDOW_MS].some(
				(moment) => qrToken(site, moment) === token,
			);
			if (!valid) {
				this.audit(
					{ ...options, actorId: options.actorId ?? employee.id },
					tenantId,
					"hrm.attendance-punch",
					"attendance-site",
					site.id,
					{
						employeeId: employee.id,
						direction,
						method,
						date: input.date,
						reasonCode: "QR_TOKEN_INVALID",
					},
					this.siteSnapshot(site),
					"denied",
				);
				throw new ApiError(
					"QR_TOKEN_INVALID",
					"The QR code has expired or does not belong to this check-in point",
					403,
				);
			}
		} else {
			const latitude = assertNumber(input.latitude, "latitude", {
				min: -90,
				max: 90,
			});
			const longitude = assertNumber(input.longitude, "longitude", {
				min: -180,
				max: 180,
			});
			const distance = haversineMeters(
				latitude,
				longitude,
				site.latitude,
				site.longitude,
			);
			if (distance > site.radiusMeters) {
				this.audit(
					{ ...options, actorId: options.actorId ?? employee.id },
					tenantId,
					"hrm.attendance-punch",
					"attendance-site",
					site.id,
					{
						employeeId: employee.id,
						direction,
						method,
						date: input.date,
						distanceMeters: Math.round(distance),
						radiusMeters: site.radiusMeters,
						reasonCode: "GPS_OUT_OF_RANGE",
					},
					this.siteSnapshot(site),
					"denied",
				);
				throw new ApiError(
					"GPS_OUT_OF_RANGE",
					`The location is ${Math.round(distance)}m, from the check-in point, beyond the radius of ${site.radiusMeters}m`,
					403,
					{ distanceMeters: Math.round(distance) },
				);
			}
		}
		const punchOptions = {
			...options,
			actorId: options.actorId ?? employee.id,
		};
		const record =
			direction === "check-in"
				? this.hrm.checkIn(
						tenantId,
						{ employeeId: employee.id, date: input.date, at },
						punchOptions,
					)
				: this.hrm.checkOut(
						tenantId,
						{ employeeId: employee.id, date: input.date, at },
						punchOptions,
					);
		return {
			method,
			direction,
			status: "recorded",
			siteId: site.id,
			record,
		};
	}

	/** Face-provider callback seam: verified punches become real check-ins. */
	recordFaceResult(
		tenantId: string,
		punchId: string,
		input: { verified: boolean; providerRef?: string },
		options: HrmUp26CallOptions = {},
	) {
		const punch = this.store
			.up26List<FacePunch>(tenantId, "face-punches")
			.find((entry) => entry.id === punchId);
		if (!punch)
			throw new ApiError(
				"FACE_PUNCH_NOT_FOUND",
				"Not found: check-in record",
				404,
			);
		if (typeof input?.verified !== "boolean") {
			throw new ApiError(
				"INVALID_VERIFIED",
				"verified must be a boolean",
				400,
			);
		}
		if (
			input.providerRef !== undefined &&
			typeof input.providerRef !== "string"
		) {
			throw new ApiError(
				"INVALID_PROVIDER_REF",
				"providerRef must be a string",
				400,
			);
		}
		if (punch.status !== "awaiting-verification") {
			this.audit(
				options,
				tenantId,
				"hrm.face-punch-decided",
				"face-punch",
				punch.id,
				{
					verified: input.verified,
					hasProviderRef: input.providerRef !== undefined,
					reasonCode: "FACE_PUNCH_FINISHED",
				},
				this.facePunchSnapshot(punch),
				"denied",
			);
			throw new ApiError(
				"FACE_PUNCH_FINISHED",
				"This check-in record has already been processed",
				409,
			);
		}
		// Record the real attendance first: if it conflicts (already
		// checked in), the punch must stay awaiting-verification rather
		// than being consumed by a failed callback.
		const before = this.facePunchSnapshot(punch);
		const record = input.verified
			? punch.direction === "check-out"
				? this.hrm.checkOut(
						tenantId,
						{
							employeeId: punch.employeeId,
							date: punch.date,
							at: punch.at,
						},
						options,
					)
				: this.hrm.checkIn(
						tenantId,
						{
							employeeId: punch.employeeId,
							date: punch.date,
							at: punch.at,
						},
						options,
					)
			: undefined;
		punch.status = input.verified ? "verified" : "rejected";
		punch.providerRef = input.providerRef;
		this.store.up26Update(tenantId, "face-punches", punch);
		this.audit(
			options,
			tenantId,
			"hrm.face-punch-decided",
			"face-punch",
			punch.id,
			this.facePunchSnapshot(punch),
			before,
		);
		return { punch, record };
	}

	/**
	 * Split-shift day computation: segments with gaps (ca gãy), total
	 * worked minutes, overtime beyond the standard day and night hours.
	 */
	computeShiftDay(input: {
		segments: { start: string; end: string }[];
		standardMinutes?: number;
	}) {
		if (!Array.isArray(input?.segments) || input.segments.length === 0)
			throw new ApiError(
				"SHIFT_SEGMENTS_REQUIRED",
				"Required: at least one shift segment",
				400,
			);
		const standard = assertNumber(
			input.standardMinutes ?? 480,
			"standardMinutes",
			{
				min: 60,
				max: 960,
				integer: true,
			},
		);
		const parsed = input.segments
			.map((segment) => {
				if (!segment || typeof segment !== "object") {
					throw new ApiError(
						"SHIFT_SEGMENT_INVALID",
						"Each segment must be { start, end }",
						400,
					);
				}
				return {
					start: parseClock(segment.start, "segments[].start"),
					end: parseClock(segment.end, "segments[].end"),
				};
			})
			.sort((a, b) => a.start - b.start);
		let worked = 0;
		let night = 0;
		let gap = 0;
		parsed.forEach((segment, index) => {
			if (segment.end <= segment.start)
				throw new ApiError(
					"SHIFT_SEGMENT_INVALID",
					"The shift segment end time must be after the start time",
					400,
				);
			if (index > 0) {
				if (segment.start < (parsed[index - 1] as { end: number }).end)
					throw new ApiError(
						"SHIFT_SEGMENT_OVERLAP",
						"Shift segments overlap in time",
						400,
					);
				gap +=
					segment.start - (parsed[index - 1] as { end: number }).end;
			}
			worked += segment.end - segment.start;
			for (let minute = segment.start; minute < segment.end; minute++) {
				const hour = Math.floor(minute / 60) % 24;
				if (hour >= 22 || hour < 6) night++;
			}
		});
		const overtimeMinutes = Math.max(0, worked - standard);
		return {
			segmentCount: parsed.length,
			isSplitShift: parsed.length > 1,
			workedMinutes: worked,
			breakGapMinutes: gap,
			standardMinutes: standard,
			overtimeMinutes,
			overtimeHours: Math.round((overtimeMinutes / 60) * 100) / 100,
			nightMinutes: night,
		};
	}

	/** E-payslip with component-by-component difference vs previous run. */
	payslipExplanation(tenantId: string, runId: string, employeeId: string) {
		const run = this.hrm.getPayrollRun(tenantId, runId);
		const payslip = run.payslips.find(
			(entry) => entry.employeeId === employeeId,
		);
		if (!payslip)
			throw new ApiError(
				"PAYSLIP_NOT_FOUND",
				"Employee does not have payslip in this period",
				404,
			);
		const previous = this.hrm
			.listPayrollRuns(tenantId)
			.filter((entry) => entry.period < run.period)
			.sort((a, b) => (a.period < b.period ? 1 : -1))
			.flatMap((entry) => entry.payslips)
			.find((entry) => entry.employeeId === employeeId);
		const components: [string, string][] = [
			["baseSalary", "Base salary"],
			["allowances", "Allowances"],
			["overtimePay", "Overtime pay"],
			["unpaidLeaveDeduction", "Unpaid leave deduction"],
			["employeeInsuranceTotal", "Employee insurance contribution"],
			["incomeTax", "Personal income tax"],
			["otherDeductions", "Other deductions"],
			["netPay", "Net pay"],
		];
		const differences = components.map(([key, label]) => {
			const current = Number(
				(payslip as unknown as Record<string, unknown>)[key] ?? 0,
			);
			const before = previous
				? Number(
						(previous as unknown as Record<string, unknown>)[key] ??
							0,
					)
				: undefined;
			return {
				component: key,
				label,
				current,
				previous: before,
				delta: before === undefined ? undefined : current - before,
			};
		});
		const reasons: string[] = [];
		if (!previous)
			reasons.push(
				"First payroll period for the employee; no previous period to compare",
			);
		else {
			if (payslip.overtimeHours !== previous.overtimeHours)
				reasons.push(
					`Overtime hours ${previous.overtimeHours} → ${payslip.overtimeHours} hours`,
				);
			if (payslip.unpaidLeaveDays !== previous.unpaidLeaveDays)
				reasons.push(
					`Unpaid leave days ${previous.unpaidLeaveDays} → ${payslip.unpaidLeaveDays} days`,
				);
			if (payslip.baseSalary !== previous.baseSalary)
				reasons.push("Contract base salary changed");
			if (reasons.length === 0)
				reasons.push(
					"No change in main components versus the previous period",
				);
		}
		return {
			period: run.period,
			previousPeriod: previous?.period,
			payslip,
			differences,
			reasons,
		};
	}

	/** One flow: payroll totals → PIT payable → insurance payable → journal. */
	payrollFlow(tenantId: string, runId: string) {
		const run = this.hrm.getPayrollRun(tenantId, runId);
		const insurancePayable =
			run.totals.employeeInsuranceTotal +
			run.totals.employerInsuranceTotal;
		return {
			runId: run.id,
			period: run.period,
			status: run.status,
			employeeCount: run.totals.employeeCount,
			grossTotal: run.totals.grossTotal,
			netPayableToEmployees: run.totals.netTotal,
			personalIncomeTaxPayable: run.totals.incomeTaxTotal,
			insurancePayable,
			employerCostTotal:
				run.totals.grossTotal + run.totals.employerInsuranceTotal,
			accounting: {
				journalEntryId: run.journalEntryId,
				posted: run.journalEntryId !== undefined,
				accounts:
					"Dr 642 / Cr 334 (salary) + 338 (insurance) + 3335 (personal income tax)",
			},
			nextStep:
				run.status === "draft"
					? "post"
					: run.status === "posted"
						? "pay"
						: "done",
		};
	}

	// Audit snapshots: the site QR secret and the face provider
	// reference never enter the trail (presence boolean only).
	private siteSnapshot(site: AttendanceSite): Record<string, unknown> {
		return {
			name: site.name,
			latitude: site.latitude,
			longitude: site.longitude,
			radiusMeters: site.radiusMeters,
		};
	}

	private facePunchSnapshot(punch: FacePunch): Record<string, unknown> {
		return {
			employeeId: punch.employeeId,
			direction: punch.direction,
			date: punch.date,
			at: punch.at,
			status: punch.status,
			hasProviderRef: punch.providerRef !== undefined,
		};
	}

	private audit(
		options: HrmUp26CallOptions,
		tenantId: string,
		action: string,
		objectType: string,
		objectId: string,
		after: Record<string, unknown>,
		before?: Record<string, unknown>,
		result: "allowed" | "denied" = "allowed",
	): void {
		if (options.emitSideEffects === false) return;
		this.deps.audit?.append({
			tenantId: tenantId.trim().toLowerCase(),
			actorId: options.actorId ?? "system",
			action,
			objectType,
			objectId,
			module: "hrm-payroll",
			result,
			correlationId: options.correlationId,
			before,
			after,
		});
	}

	private sites(tenantId: string) {
		return this.store.up26List<AttendanceSite>(
			tenantId,
			"attendance-sites",
		);
	}

	private site(tenantId: string, siteId: string) {
		const site = this.sites(tenantId).find((entry) => entry.id === siteId);
		if (!site)
			throw new ApiError(
				"ATTENDANCE_SITE_NOT_FOUND",
				"Not found: check-in point",
				404,
			);
		return site;
	}
}

function publicSite(site: AttendanceSite) {
	const { qrSecret: _secret, ...rest } = site;
	return rest;
}

function qrToken(site: AttendanceSite, at: number) {
	const window = Math.floor(at / QR_WINDOW_MS);
	return createHash("sha256")
		.update(`${site.qrSecret}:${site.id}:${window}`)
		.digest("hex")
		.slice(0, 24);
}

function haversineMeters(
	lat1: number,
	lon1: number,
	lat2: number,
	lon2: number,
) {
	const rad = (value: number) => (value * Math.PI) / 180;
	const dLat = rad(lat2 - lat1);
	const dLon = rad(lon2 - lon1);
	const a =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
	return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function parseClock(value: string, field: string) {
	const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value ?? "");
	if (!match)
		throw new ApiError(
			"SHIFT_TIME_INVALID",
			`${field} must be in the form HH:mm`,
			400,
		);
	return Number(match[1]) * 60 + Number(match[2]);
}
