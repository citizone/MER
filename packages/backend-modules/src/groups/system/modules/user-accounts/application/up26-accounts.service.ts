import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import {
	ApiError,
	FieldValidator,
	assertEmail,
	assertString,
	sharedActorIdentityRegistry,
} from "@mer/backend-platform";
import {
	JOB_ROLE_NAMES,
	permissionsForAccount,
	type JobRoleName,
	type RoleName,
} from "../domain/account";
import type { AuditStore } from "@mer/backend-platform";
import type { AccountMailer } from "./account-mail";
import type { InMemoryAccountStore } from "./account-store";
import type { UserAccountsService } from "./user-accounts.service";

/**
 * CORE/USR-UP26 (P1): data-scope permissions (branch / channel /
 * owned records), industry role templates, permission simulation
 * before granting, one-time OTP sign-in, passkey enrolment seam,
 * self-service device change, and per-device session management.
 *
 * OTP codes and passkey challenges are stored only as SHA-256 hashes.
 * The raw OTP leaves the process exclusively through the AccountMailer
 * seam. Passkey attestation/assertion verification needs a WebAuthn
 * verifier (not bundled): challenges and credential records are real,
 * but completion stays `awaiting-verifier` and never opens a session
 * until a verifier is plugged in.
 */

export interface DataScope {
	tenantId: string;
	accountId: string;
	branchIds: string[];
	channelIds: string[];
	/** Owned record ids (e.g. customer ids) the account may access. */
	recordIds: string[];
	updatedBy?: string;
	updatedAt: number;
}

export interface IndustryRoleTemplate {
	id: string;
	industry: string;
	name: string;
	description: string;
	roles: RoleName[];
	jobRoles: JobRoleName[];
}

export const INDUSTRY_ROLE_TEMPLATES: readonly IndustryRoleTemplate[] = [
	{
		id: "retail-store-manager",
		industry: "retail",
		name: "Retail store manager",
		description: "POS, inventory, customers and shift staff",
		roles: ["staff"],
		jobRoles: ["store-manager", "cashier"],
	},
	{
		id: "retail-cashier",
		industry: "retail",
		name: "Retail cashier",
		description: "Counter sales and customer lookup",
		roles: ["staff"],
		jobRoles: ["cashier"],
	},
	{
		id: "fnb-cashier",
		industry: "fnb",
		name: "F&B cashier",
		description: "Counter orders, payments and regular customers",
		roles: ["staff"],
		jobRoles: ["cashier", "salesperson"],
	},
	{
		id: "spa-technician",
		industry: "spa",
		name: "Spa technician",
		description: "Appointments, warranty/treatment packages and service lookup",
		roles: ["staff"],
		jobRoles: ["technician"],
	},
	{
		id: "warehouse-keeper",
		industry: "warehouse",
		name: "Storekeeper",
		description: "Inventory, goods receipt and stock counts",
		roles: ["staff"],
		jobRoles: ["warehouse"],
	},
	{
		id: "accountant",
		industry: "finance",
		name: "Accountant",
		description: "Books, receivables/payables and reconciliation",
		roles: ["staff"],
		jobRoles: ["accountant"],
	},
];

interface OtpChallenge {
	id: string;
	tenantId: string;
	accountId: string;
	purpose: "login" | "device-change";
	codeHash: string;
	expiresAt: number;
	attempts: number;
	consumedAt?: number;
	newDeviceLabel?: string;
	createdAt: number;
}

export interface PasskeyCredential {
	id: string;
	tenantId: string;
	accountId: string;
	credentialId: string;
	label: string;
	transports: string[];
	status: "awaiting-verifier" | "active" | "revoked";
	createdAt: number;
}

interface PasskeyChallenge {
	id: string;
	tenantId: string;
	accountId: string;
	challengeHash: string;
	expiresAt: number;
	createdAt: number;
}

const OTP_TTL_MS = 5 * 60_000;
const OTP_MAX_ATTEMPTS = 5;

function hash(value: string): string {
	return createHash("sha256").update(value).digest("hex");
}

function tenantKey(tenantId: string): string {
	return tenantId.trim().toLowerCase();
}

function stringList(value: unknown, field: string): string[] {
	if (value === undefined) return [];
	if (
		!Array.isArray(value) ||
		value.length > 500 ||
		value.some(
			(entry) => typeof entry !== "string" || entry.trim().length > 200,
		)
	) {
		throw new ApiError(
			"VALIDATION_FAILED",
			`${field} must be an array of strings`,
			400,
		);
	}
	return [...new Set(value.map((entry) => entry.trim()).filter(Boolean))];
}

export class Up26AccountsService {
	private readonly dataScopes = new Map<string, DataScope[]>();
	private readonly otpChallenges: OtpChallenge[] = [];
	private readonly passkeys: PasskeyCredential[] = [];
	private readonly passkeyChallenges: PasskeyChallenge[] = [];

	constructor(
		private readonly store: InMemoryAccountStore,
		private readonly accounts: UserAccountsService,
		private readonly mailer?: AccountMailer,
		private readonly audit?: AuditStore,
	) {}

	private emit(
		tenantId: string,
		actorId: string,
		action: string,
		accountId: string,
		extra: {
			result?: "allowed" | "denied";
			grantedById?: string;
			before?: Record<string, unknown>;
			after?: Record<string, unknown>;
			metadata?: Record<string, unknown>;
		} = {},
	): void {
		this.audit?.append({
			tenantId: tenantKey(tenantId),
			actorId,
			action,
			objectType: "user-account",
			objectId: accountId,
			module: "user-accounts",
			...extra,
		});
	}

	// ── Data scope ──────────────────────────────────────────────────────

	setDataScope(
		tenantId: string,
		accountId: string,
		input: {
			branchIds?: string[];
			channelIds?: string[];
			recordIds?: string[];
			actorId?: string;
		},
	): DataScope {
		this.accounts.getAccount(tenantId, accountId);
		const beforeScope = this.getDataScope(tenantId, accountId);
		const scope: DataScope = {
			tenantId: tenantKey(tenantId),
			accountId,
			branchIds: stringList(input?.branchIds, "branchIds"),
			channelIds: stringList(input?.channelIds, "channelIds"),
			recordIds: stringList(input?.recordIds, "recordIds"),
			updatedBy: input?.actorId,
			updatedAt: Date.now(),
		};
		const list = (this.dataScopes.get(scope.tenantId) ?? []).filter(
			(entry) => entry.accountId !== accountId,
		);
		list.push(scope);
		this.dataScopes.set(scope.tenantId, list);
		// Assigned branch scope feeds audit context: the guard stamps
		// it and the interceptor only honours declared branches
		// inside it. Name/roles registered at issuance are preserved.
		sharedActorIdentityRegistry.register(scope.tenantId, accountId, {
			branchIds: scope.branchIds,
		});
		this.emit(
			tenantId,
			input?.actorId ?? "unknown",
			"permission.data_scope_changed",
			accountId,
			{
				result: "allowed",
				grantedById: input?.actorId,
				before: {
					branchIds: beforeScope.branchIds,
					channelIds: beforeScope.channelIds,
					recordIds: beforeScope.recordIds,
				},
				after: {
					branchIds: scope.branchIds,
					channelIds: scope.channelIds,
					recordIds: scope.recordIds,
				},
			},
		);
		return scope;
	}

	getDataScope(tenantId: string, accountId: string): DataScope {
		this.accounts.getAccount(tenantId, accountId);
		return (
			(this.dataScopes.get(tenantKey(tenantId)) ?? []).find(
				(entry) => entry.accountId === accountId,
			) ?? {
				tenantId: tenantKey(tenantId),
				accountId,
				branchIds: [],
				channelIds: [],
				recordIds: [],
				updatedAt: 0,
			}
		);
	}

	// ── Industry role templates + simulation ────────────────────────────

	listRoleTemplates(): (IndustryRoleTemplate & { permissions: string[] })[] {
		return INDUSTRY_ROLE_TEMPLATES.map((template) => ({
			...template,
			permissions: permissionsForAccount(
				template.roles,
				template.jobRoles,
			),
		}));
	}

	applyRoleTemplate(
		tenantId: string,
		accountId: string,
		templateId: string,
		actorId?: string,
	) {
		const template = INDUSTRY_ROLE_TEMPLATES.find(
			(entry) => entry.id === templateId,
		);
		if (!template) {
			throw new ApiError(
				"ROLE_TEMPLATE_NOT_FOUND",
				"Role template not found",
				404,
			);
		}
		let account = this.accounts.getAccount(tenantId, accountId);
		for (const jobRole of template.jobRoles) {
			account = this.accounts.assignJobRole(
				tenantId,
				accountId,
				jobRole,
				actorId,
			);
		}
		return { template, account };
	}

	simulatePermissions(input: {
		roles?: RoleName[];
		jobRoles?: JobRoleName[];
		templateId?: string;
		dataScope?: {
			branchIds?: string[];
			channelIds?: string[];
			recordIds?: string[];
		};
		checks?: {
			permission: string;
			branchId?: string;
			channelId?: string;
			recordId?: string;
		}[];
	}) {
		let roles: RoleName[] = input?.roles ?? ["staff"];
		let jobRoles: JobRoleName[] = input?.jobRoles ?? [];
		if (input?.templateId) {
			const template = INDUSTRY_ROLE_TEMPLATES.find(
				(entry) => entry.id === input.templateId,
			);
			if (!template) {
				throw new ApiError(
					"ROLE_TEMPLATE_NOT_FOUND",
					"Role template not found",
					404,
				);
			}
			roles = template.roles;
			jobRoles = template.jobRoles;
		}
		if (!Array.isArray(roles) || !Array.isArray(jobRoles)) {
			throw new ApiError(
				"VALIDATION_FAILED",
				"roles/jobRoles must be an array",
				400,
			);
		}
		for (const role of roles) {
			if (!(["owner", "admin", "staff", "customer"] as string[]).includes(role)) {
				throw new ApiError("INVALID_ROLE", `Invalid role: ${role}`, 400);
			}
		}
		if (input?.checks !== undefined && !Array.isArray(input.checks)) {
			throw new ApiError("VALIDATION_FAILED", "checks must be an array", 400);
		}
		for (const check of input?.checks ?? []) {
			if (!check || typeof check.permission !== "string" || !check.permission) {
				throw new ApiError(
					"VALIDATION_FAILED",
					"checks[].permission is required",
					400,
				);
			}
		}
		for (const jobRole of jobRoles) {
			if (!(JOB_ROLE_NAMES as readonly string[]).includes(jobRole)) {
				throw new ApiError(
					"INVALID_JOB_ROLE",
					`Invalid role: ${jobRole}`,
					400,
				);
			}
		}
		const permissions = permissionsForAccount(roles, jobRoles);
		const scope = {
			branchIds: stringList(input?.dataScope?.branchIds, "branchIds"),
			channelIds: stringList(input?.dataScope?.channelIds, "channelIds"),
			recordIds: stringList(input?.dataScope?.recordIds, "recordIds"),
		};
		const checks = (input?.checks ?? []).map((check) => {
			const reasons: string[] = [];
			if (!permissions.includes(check.permission)) {
				reasons.push(`Missing permissions ${check.permission}`);
			}
			if (
				check.branchId &&
				scope.branchIds.length > 0 &&
				!scope.branchIds.includes(check.branchId)
			) {
				reasons.push(
					`Branch ${check.branchId} is outside the assigned scope`,
				);
			}
			if (
				check.channelId &&
				scope.channelIds.length > 0 &&
				!scope.channelIds.includes(check.channelId)
			) {
				reasons.push(`Channel ${check.channelId} is outside the assigned scope`);
			}
			if (
				check.recordId &&
				scope.recordIds.length > 0 &&
				!scope.recordIds.includes(check.recordId)
			) {
				reasons.push(
					`Record ${check.recordId} does not belong to the assigned data`,
				);
			}
			return { ...check, allowed: reasons.length === 0, reasons };
		});
		return { roles, jobRoles, permissions, dataScope: scope, checks };
	}

	// ── OTP one-time sign-in / device change ────────────────────────────

	private issueOtp(
		tenantId: string,
		accountId: string,
		purpose: OtpChallenge["purpose"],
		newDeviceLabel?: string,
	): OtpChallenge {
		const account = this.store.getAccountById(accountId)!;
		const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
		const challenge: OtpChallenge = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			accountId,
			purpose,
			codeHash: hash(`${accountId}:${purpose}:${code}`),
			expiresAt: Date.now() + OTP_TTL_MS,
			attempts: 0,
			newDeviceLabel,
			createdAt: Date.now(),
		};
		// A fresh code supersedes any unconsumed one for the same purpose.
		for (const existing of this.otpChallenges) {
			if (
				existing.accountId === accountId &&
				existing.purpose === purpose &&
				!existing.consumedAt
			) {
				existing.consumedAt = Date.now();
			}
		}
		this.otpChallenges.push(challenge);
		this.mailer?.sendOtp?.({
			kind: purpose === "login" ? "login-otp" : "device-change-otp",
			to: account.email,
			displayName: account.displayName,
			otpCode: code,
			expiresAt: challenge.expiresAt,
		});
		return challenge;
	}

	/** Uniform response: never reveals whether the email exists. */
	requestLoginOtp(tenantId: string, email: string): { accepted: true } {
		const normalized = assertEmail(email);
		const account = this.store.findAccountByEmail(tenantId, normalized);
		// No OTP mail for the public demo account: its password is
		// published, and strangers must not spam its mailbox.
		if (account && account.status === "active" && !account.publicDemo) {
			this.issueOtp(tenantId, account.id, "login");
			this.emit(tenantId, account.id, "user-account.otp_requested", account.id, {
				result: "allowed",
				metadata: { purpose: "login" },
			});
		} else {
			this.emit(
				tenantId,
				account?.id ?? "unknown",
				"user-account.otp_requested",
				account?.id ?? "unknown",
				{
					result: "denied",
					metadata: {
						purpose: "login",
						reason: account ? "inactive_or_demo" : "unknown_account",
					},
				},
			);
		}
		return { accepted: true };
	}

	private consumeOtp(
		tenantId: string,
		accountId: string,
		purpose: OtpChallenge["purpose"],
		code: string,
	): OtpChallenge {
		const challenge = [...this.otpChallenges]
			.reverse()
			.find(
				(entry) =>
					entry.tenantId === tenantKey(tenantId) &&
					entry.accountId === accountId &&
					entry.purpose === purpose &&
					!entry.consumedAt,
			);
		if (
			!challenge ||
			challenge.expiresAt < Date.now() ||
			challenge.attempts >= OTP_MAX_ATTEMPTS
		) {
			throw new ApiError(
				"OTP_INVALID",
				"The OTP code is invalid, expired, or has exceeded the attempt limit",
				400,
			);
		}
		challenge.attempts += 1;
		if (
			challenge.codeHash !== hash(`${accountId}:${purpose}:${code ?? ""}`)
		) {
			throw new ApiError("OTP_INVALID", "The OTP code is incorrect", 400);
		}
		challenge.consumedAt = Date.now();
		return challenge;
	}

	async verifyLoginOtp(
		tenantId: string,
		input: { email: string; code: string; deviceLabel: string },
	) {
		const validator = new FieldValidator();
		let email = "";
		let deviceLabel = "";
		validator.check(() => {
			email = assertEmail(input?.email);
		});
		validator.check(() => {
			deviceLabel = assertString(input?.deviceLabel, "deviceLabel", {
				maxLength: 120,
			});
		});
		validator.throwIfInvalid();
		const account = this.store.findAccountByEmail(tenantId, email);
		if (!account || account.status !== "active") {
			this.emit(
				tenantId,
				account?.id ?? "unknown",
				"user-account.otp_login_failed",
				account?.id ?? "unknown",
				{
					result: "denied",
					metadata: {
						reason: account ? "inactive_account" : "unknown_account",
					},
				},
			);
			throw new ApiError("OTP_INVALID", "OTP code is invalid", 400);
		}
		try {
			this.consumeOtp(tenantId, account.id, "login", input?.code);
		} catch (error) {
			this.emit(tenantId, account.id, "user-account.otp_login_failed", account.id, {
				result: "denied",
				metadata: { reason: "invalid_code" },
			});
			throw error;
		}
		this.emit(tenantId, account.id, "user-account.otp_login_succeeded", account.id, {
			result: "allowed",
		});
		// Bridge into api_sessions: an OTP login must yield a token the
		// session guard accepts, not only an in-memory session row.
		const session = await this.accounts.openSession(tenantId, account.id, {
			deviceLabel,
		});
		return {
			account: this.accounts.getAccount(tenantId, account.id),
			session,
		};
	}

	requestDeviceChange(
		tenantId: string,
		accountId: string,
		input: { newDeviceLabel: string },
	): { accepted: true; expiresInSeconds: number } {
		this.accounts.getAccount(tenantId, accountId);
		const label = assertString(input?.newDeviceLabel, "newDeviceLabel", {
			maxLength: 120,
		});
		this.issueOtp(tenantId, accountId, "device-change", label);
		return { accepted: true, expiresInSeconds: OTP_TTL_MS / 1000 };
	}

	async confirmDeviceChange(
		tenantId: string,
		accountId: string,
		input: { code: string },
	) {
		this.accounts.getAccount(tenantId, accountId);
		let challenge: OtpChallenge;
		try {
			challenge = this.consumeOtp(
				tenantId,
				accountId,
				"device-change",
				input?.code,
			);
		} catch (error) {
			this.emit(tenantId, accountId, "user-account.device_change_failed", accountId, {
				result: "denied",
				metadata: { reason: "invalid_code" },
			});
			throw error;
		}
		this.emit(tenantId, accountId, "user-account.device_changed", accountId, {
			result: "allowed",
			metadata: { newDeviceLabel: challenge.newDeviceLabel },
		});
		const revoked = await this.accounts.closeAllSessions(tenantId, accountId);
		const session = await this.accounts.openSession(tenantId, accountId, {
			deviceLabel: challenge.newDeviceLabel ?? "New device",
			trustedDevice: true,
		});
		return { revokedSessions: revoked, session };
	}

	// ── Passkey seam ────────────────────────────────────────────────────

	passkeyChallenge(tenantId: string, accountId: string) {
		this.accounts.getAccount(tenantId, accountId);
		const challenge = randomBytes(32).toString("base64url");
		const record: PasskeyChallenge = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			accountId,
			challengeHash: hash(challenge),
			expiresAt: Date.now() + OTP_TTL_MS,
			createdAt: Date.now(),
		};
		this.passkeyChallenges.push(record);
		return {
			challengeId: record.id,
			challenge,
			expiresAt: record.expiresAt,
			rpId: process.env.MER_PASSKEY_RP_ID ?? "mercms.shop",
			userVerification: "preferred" as const,
			status: "awaiting-verifier" as const,
		};
	}

	registerPasskey(
		tenantId: string,
		accountId: string,
		input: {
			challengeId: string;
			credentialId: string;
			label?: string;
			transports?: string[];
		},
	): PasskeyCredential {
		this.accounts.getAccount(tenantId, accountId);
		const challenge = this.passkeyChallenges.find(
			(entry) =>
				entry.id === input?.challengeId &&
				entry.accountId === accountId &&
				entry.tenantId === tenantKey(tenantId),
		);
		if (!challenge || challenge.expiresAt < Date.now()) {
			throw new ApiError(
				"PASSKEY_CHALLENGE_INVALID",
				"The passkey challenge is invalid or has expired",
				400,
			);
		}
		const credentialId = assertString(input.credentialId, "credentialId", {
			maxLength: 512,
		});
		if (
			this.passkeys.some(
				(entry) =>
					entry.tenantId === tenantKey(tenantId) &&
					entry.accountId === accountId &&
					entry.credentialId === credentialId,
			)
		) {
			throw new ApiError(
				"PASSKEY_CREDENTIAL_TAKEN",
				"This passkey has already been registered",
				409,
			);
		}
		const label =
			input.label === undefined
				? "Passkey"
				: assertString(input.label, "label", { maxLength: 120 });
		// One challenge registers exactly one credential.
		this.passkeyChallenges.splice(this.passkeyChallenges.indexOf(challenge), 1);
		const credential: PasskeyCredential = {
			id: randomUUID(),
			tenantId: tenantKey(tenantId),
			accountId,
			credentialId,
			label,
			transports: stringList(input.transports, "transports"),
			// Attestation verification is the WebAuthn verifier seam.
			status: "awaiting-verifier",
			createdAt: Date.now(),
		};
		this.passkeys.push(credential);
		this.emit(tenantId, accountId, "user-account.passkey_registered", accountId, {
			result: "allowed",
			after: { label: credential.label, status: credential.status },
		});
		return credential;
	}

	listPasskeys(tenantId: string, accountId: string): PasskeyCredential[] {
		this.accounts.getAccount(tenantId, accountId);
		return this.passkeys.filter(
			(entry) =>
				entry.tenantId === tenantKey(tenantId) &&
				entry.accountId === accountId,
		);
	}

	// ── Sessions by device ──────────────────────────────────────────────

	listDeviceSessions(tenantId: string, accountId: string) {
		const sessions = this.accounts.listSessions(tenantId, accountId);
		const byDevice = new Map<
			string,
			{
				deviceLabel: string;
				trustedDevice: boolean;
				sessionCount: number;
				lastSeenAt: number;
				sessionIds: string[];
			}
		>();
		for (const session of sessions) {
			const group = byDevice.get(session.deviceLabel) ?? {
				deviceLabel: session.deviceLabel,
				trustedDevice: session.trustedDevice,
				sessionCount: 0,
				lastSeenAt: 0,
				sessionIds: [],
			};
			group.sessionCount += 1;
			group.trustedDevice = group.trustedDevice || session.trustedDevice;
			group.lastSeenAt = Math.max(group.lastSeenAt, session.lastSeenAt);
			group.sessionIds.push(session.id);
			byDevice.set(session.deviceLabel, group);
		}
		return [...byDevice.values()].sort(
			(a, b) => b.lastSeenAt - a.lastSeenAt,
		);
	}

	revokeDevice(
		tenantId: string,
		accountId: string,
		input: { deviceLabel: string },
	): { revoked: number } {
		const label = assertString(input?.deviceLabel, "deviceLabel", {
			maxLength: 120,
		});
		let revoked = 0;
		for (const session of this.accounts.listSessions(tenantId, accountId)) {
			if (session.deviceLabel === label) {
				this.accounts.revokeSession(tenantId, accountId, session.id);
				revoked += 1;
			}
		}
		this.emit(tenantId, accountId, "user-account.device_revoked", accountId, {
			result: "allowed",
			metadata: { deviceLabel: label, revoked },
		});
		return { revoked };
	}
}
