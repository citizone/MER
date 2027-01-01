import {
	Body,
	Controller,
	Delete,
	Get,
	Headers,
	Inject,
	Param,
	ParseUUIDPipe,
	Patch,
	Post,
	Put,
	Query,
	SetMetadata,
} from "@nestjs/common";
import { PUBLIC_ROUTE } from "@mer/backend-platform";
import type {
	AccountKind,
	AccountStatus,
	JobRoleName,
	RoleName,
} from "../../domain/account";
import { UserAccountsService } from "../../application/user-accounts.service";
import { Up26AccountsService } from "../../application/up26-accounts.service";
import { USER_ACCOUNTS_PERMISSION } from "./permission";

interface InviteBody {
	email: string;
	displayName: string;
	role?: RoleName;
	/** Session-stamped by ActorIdentityInterceptor; never client-trusted. */
	actorId?: string;
}

interface RegisterBody {
	email: string;
	displayName: string;
	password: string;
}

interface AccountListQuery {
	kind?: string;
	status?: string;
	q?: string;
	page?: string;
	pageSize?: string;
}

interface ProfileBody {
	displayName?: string;
	avatarUrl?: string;
	locale?: string;
	timezone?: string;
	notificationPreferences?: Record<string, boolean>;
}

function parseKind(value?: string): AccountKind | undefined {
	// Pass invalid values through: the service rejects them with a
	// validation error instead of silently ignoring the filter.
	return value as AccountKind | undefined;
}

function parseStatus(value?: string): AccountStatus | undefined {
	return value as AccountStatus | undefined;
}

/** HTTP session view: bridged-token hash is credential material. */
function publicIssuedSession<T extends { apiTokenHash?: string }>(session: T) {
	const { apiTokenHash: _apiTokenHash, ...view } = session;
	return view;
}

/**
 * User account administration API (USR-01..USR-08; ARCH-18 completion).
 * Every handler declares its required permission via the shared metadata
 * key; the session guard enforces it against the caller's session
 * permissions. Reads use user-accounts.read, mutations
 * user-accounts.manage.
 */
@Controller({ path: "orgs/:orgId/user-accounts", version: "1" })
export class UserAccountsController {
	constructor(
		@Inject(UserAccountsService)
		private readonly accounts: UserAccountsService,
		@Inject(Up26AccountsService)
		private readonly up26: Up26AccountsService,
	) {}

	@Get()
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async list(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Query() query: AccountListQuery,
	) {
		return {
			data: this.accounts.listAccountsPage(
				orgId,
				{
					kind: parseKind(query.kind),
					status: parseStatus(query.status),
					q: query.q,
				},
				{ page: query.page, pageSize: query.pageSize },
			),
		};
	}

	@Post("invite")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async invite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: InviteBody,
	) {
		return {
			data: this.accounts.inviteStaff(orgId, {
				...(body ?? ({} as InviteBody)),
				invitedBy: body?.actorId,
			}),
		};
	}

	@Post("register")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async register(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: RegisterBody,
	) {
		return { data: this.accounts.registerCustomer(orgId, body ?? ({} as RegisterBody)) };
	}

	@Post("accept-invite")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	// Token-bearing pre-auth flow for a caller with no session yet
	// The one-time token in the body is the credential.
	@SetMetadata(PUBLIC_ROUTE, true)
	async acceptInvite(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { token: string; password: string },
	) {
		return {
			data: this.accounts.acceptInvite(orgId, body?.token, body?.password),
		};
	}

	@Post("verify-email")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	// Token-bearing pre-auth flow for a caller with no session yet
	// The one-time token in the body is the credential.
	@SetMetadata(PUBLIC_ROUTE, true)
	async verifyEmail(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { token: string },
	) {
		return { data: this.accounts.verifyEmail(orgId, body?.token) };
	}

	/**
	 * USR-09: verify sign-in credentials for the login flow. Returns
	 * the account plus the MFA-required flag on success; failures are
	 * a single constant-shape 401 (and 423 while locked) so the
	 * response never reveals whether the account exists.
	 */
	@Post("auth/verify-credentials")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async verifyCredentials(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { email: string; password: string },
	) {
		return { data: this.accounts.verifyCredentials(orgId, body ?? ({} as { email: string; password: string })) };
	}

	/**
	 * One-touch public demo entry, step 1 (PUBLIC_ROUTE): mint a
	 * single-use 90-second ticket for the tenant's read-only demo
	 * account. Only succeeds when the tenant actually has the public
	 * demo account in its asserted read-only state; a real tenant
	 * answers 404. No credential is involved — the demo password is
	 * never shipped to any frontend. Per-IP rate limiting uses the
	 * dedicated demo-auth scope in http-hardening.
	 */
	@Post("auth/demo-ticket")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async issueDemoTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
	) {
		return { data: this.accounts.issueDemoTicket(orgId) };
	}

	/**
	 * One-touch public demo entry, step 2 (PUBLIC_ROUTE): exchange
	 * the one-time ticket (presented by the admin origin, which read
	 * it from the URL fragment) for a read-only demo session. The
	 * ticket is consumed on any presentation; the session guard then
	 * refuses every write from the issued session.
	 */
	@Post("auth/demo-session")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async exchangeDemoTicket(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { ticket: string; deviceLabel?: string },
	) {
		const result = await this.accounts.exchangeDemoTicket(
			orgId,
			body?.ticket,
			{ deviceLabel: body?.deviceLabel },
		);
		return {
			data: {
				account: result.account,
				session: publicIssuedSession(result.session),
				effectivePermissions: result.effectivePermissions,
			},
		};
	}

	/**
	 * Public self-registration for the admin console's register
	 * screen (PUBLIC_ROUTE — it runs before any session exists). The
	 * service creates the account in the pending (`invited`) state:
	 * it cannot sign in until the organisation owner activates it
	 * from the admin user list, so opening this route grants nothing
	 * by itself.
	 */
	@Post("auth/register")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async selfRegister(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: RegisterBody,
	) {
		return { data: this.accounts.registerStaff(orgId, body ?? ({} as RegisterBody)) };
	}

	/**
	 * Forgot password, step 1 (PUBLIC_ROUTE). The response is the
	 * same whatever the email — the service only mints and mails a
	 * token when an active account actually matches, so the endpoint
	 * cannot be used to enumerate registered emails.
	 */
	@Post("auth/forgot-password")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async forgotPassword(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { email: string },
	) {
		this.accounts.requestPasswordReset(orgId, body?.email);
		return { data: { accepted: true } };
	}

	/**
	 * Forgot password, step 2 (PUBLIC_ROUTE): exchange the mailed
	 * token for a new password. The service consumes the token and
	 * revokes the in-memory sessions; the bridged API sessions are
	 * purged here, following the suspend/close pattern.
	 */
	@Post("auth/reset-password")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async resetPassword(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { token: string; password: string },
	) {
		const data = this.accounts.confirmPasswordReset(
			orgId,
			body?.token,
			body?.password,
		);
		await this.accounts.purgeApiSessions(orgId, data.id);
		return { data };
	}

	/** CORE-10-T1: preview the permission set each role resolves to. */
	@Get("roles")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listRoles() {
		return { data: this.accounts.listRolePermissions() };
	}

	/** GAP-20: preview the module permissions each job role carries. */
	@Get("job-roles")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listJobRoles() {
		return { data: this.accounts.listJobRolePermissions() };
	}

	// Staff self-service profile. Declared before ":accountId" so the
	// literal "me" segment wins. Identity comes from x-actor-id, which
	// the session guard stamps from the authenticated session and
	// overwrites on every request — a client-supplied value never
	// survives, so nobody can read or patch another account here.
	@Get("me/profile")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.self.read")
	async getOwnProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return { data: this.accounts.getOwnProfile(orgId, actorId) };
	}

	@Patch("me/profile")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.self.write")
	async updateOwnProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Headers("x-actor-id") actorId: string | undefined,
		@Body() body: ProfileBody,
	) {
		return {
			data: this.accounts.updateOwnProfile(orgId, actorId, body ?? {}),
		};
	}

	@Get("role-templates")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listRoleTemplates() {
		return { data: this.up26.listRoleTemplates() };
	}


	@Get(":accountId")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async get(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.accounts.getAccount(orgId, accountId) };
	}

	@Patch(":accountId/profile")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async updateProfile(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: ProfileBody & { actorId?: string },
	) {
		return {
			data: this.accounts.updateProfile(
				orgId,
				accountId,
				body ?? {},
				body?.actorId,
			),
		};
	}

	@Post(":accountId/activate")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async activate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.accounts.activate(orgId, accountId) };
	}

	@Post(":accountId/suspend")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async suspend(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		const data = this.accounts.suspend(orgId, accountId);
		await this.accounts.purgeApiSessions(orgId, accountId);
		return { data };
	}

	/** Close an account; anonymize=true wipes personal data (USR-08). */
	@Post(":accountId/close")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async close(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { anonymize?: boolean; actorId?: string },
	) {
		const data = this.accounts.close(orgId, accountId, body?.actorId, {
			anonymize: body?.anonymize === true,
		});
		await this.accounts.purgeApiSessions(orgId, accountId);
		return { data };
	}

	@Post(":accountId/merge")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async merge(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { duplicateId: string; actorId?: string },
	) {
		const data = this.accounts.mergeAccounts(
			orgId,
			accountId,
			body?.duplicateId,
			body?.actorId,
		);
		await this.accounts.purgeApiSessions(orgId, body?.duplicateId);
		return { data };
	}

	@Post(":accountId/change-password")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async changePassword(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { password: string },
	) {
		return {
			data: this.accounts.changePassword(orgId, accountId, body?.password),
		};
	}

	@Post(":accountId/assign-role")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async assignRole(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { role: RoleName; actorId?: string },
	) {
		return {
			data: this.accounts.assignRole(
				orgId,
				accountId,
				body?.role,
				body?.actorId,
			),
		};
	}

	/** GAP-20: grant one job role; an account may hold several. */
	@Post(":accountId/job-roles")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async assignJobRole(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { jobRole: JobRoleName; actorId?: string },
	) {
		return {
			data: this.accounts.assignJobRole(
				orgId,
				accountId,
				body?.jobRole,
				body?.actorId,
			),
		};
	}

	/** GAP-20: revoke one job role. */
	@Delete(":accountId/job-roles/:jobRole")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async removeJobRole(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Param("jobRole") jobRole: JobRoleName,
		@Body() body: { actorId?: string },
	) {
		return {
			data: this.accounts.removeJobRole(
				orgId,
				accountId,
				jobRole,
				body?.actorId,
			),
		};
	}

	/** GAP-20: switch (or clear, with an empty list) the role context. */
	@Post(":accountId/role-context")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async switchRoleContext(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { activeJobRoles: JobRoleName[]; actorId?: string },
	) {
		return {
			data: this.accounts.switchRoleContext(
				orgId,
				accountId,
				body?.activeJobRoles ?? [],
				body?.actorId,
			),
		};
	}

	/** GAP-20: effective permissions (context-aware) + all held. */
	@Get(":accountId/effective-permissions")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async getEffectivePermissions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return {
			data: this.accounts.getEffectivePermissions(orgId, accountId),
		};
	}

	@Get(":accountId/sessions")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listSessions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.accounts.listSessions(orgId, accountId) };
	}

	/**
	 * Session issuance is part of the pre-auth login chain (PUBLIC_ROUTE):
	 * it runs right after credential verification + MFA, before any
	 * session exists. The issuance gate itself lives in the service
	 * (active account, MFA enrolled). The response carries the bridged
	 * API token the session guard accepts.
	 */
	@Post(":accountId/sessions")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async createSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body()
		body: {
			deviceLabel: string;
			trustedDevice?: boolean;
			loginProof?: string;
		},
	) {
		return {
			data: publicIssuedSession(
				await this.accounts.openSession(orgId, accountId, {
					...(body ?? {}),
					requireLoginProof: true,
				}),
			),
		};
	}

	@Delete(":accountId/sessions/:sessionId")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async revokeSession(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		await this.accounts.closeSession(orgId, accountId, sessionId, {
			actorId,
		});
		return { data: { revoked: true } };
	}

	@Post(":accountId/sessions/revoke-all")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async revokeAllSessions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: {
				revoked: await this.accounts.closeAllSessions(orgId, accountId, {
					actorId,
				}),
			},
		};
	}

	@Post(":accountId/sessions/:sessionId/trust")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async trustDevice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Param("sessionId", new ParseUUIDPipe()) sessionId: string,
		@Headers("x-actor-id") actorId: string | undefined,
	) {
		return {
			data: this.accounts.trustDevice(orgId, accountId, sessionId, {
				actorId,
			}),
		};
	}

	@Post(":accountId/mfa/enroll")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async enrollMfa(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.accounts.enrollMfa(orgId, accountId) };
	}

	@Post(":accountId/mfa/verify")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async verifyMfa(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { code: string },
	) {
		return {
			data: this.accounts.verifyMfaEnrollment(
				orgId,
				accountId,
				body?.code,
			),
		};
	}

	@Post(":accountId/mfa/challenge")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async verifyMfaChallenge(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { code: string },
	) {
		return {
			data: {
				verified: this.accounts.verifyMfaChallenge(
					orgId,
					accountId,
					body?.code,
				),
			},
		};
	}

	@Post(":accountId/mfa/disable")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async disableMfa(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { code: string },
	) {
		return { data: this.accounts.disableMfa(orgId, accountId, body?.code) };
	}

	// ── CORE/USR-UP26 ─────────────────────────────────────────────────

	@Post("permissions/simulate")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async simulatePermissions(
		@Body() body: Parameters<Up26AccountsService["simulatePermissions"]>[0],
	) {
		return { data: this.up26.simulatePermissions(body ?? {}) };
	}

	@Post("auth/otp/request")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async requestLoginOtp(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: { email: string },
	) {
		return { data: this.up26.requestLoginOtp(orgId, body?.email) };
	}

	@Post("auth/otp/verify")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	@SetMetadata(PUBLIC_ROUTE, true)
	async verifyLoginOtp(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Body() body: Parameters<Up26AccountsService["verifyLoginOtp"]>[1],
	) {
		const result = await this.up26.verifyLoginOtp(orgId, body ?? ({} as Parameters<Up26AccountsService["verifyLoginOtp"]>[1]));
		return { data: { ...result, session: publicIssuedSession(result.session) } };
	}

	@Put(":accountId/data-scope")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async setDataScope(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: Parameters<Up26AccountsService["setDataScope"]>[2],
	) {
		return { data: this.up26.setDataScope(orgId, accountId, body ?? {}) };
	}

	@Get(":accountId/data-scope")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async getDataScope(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.up26.getDataScope(orgId, accountId) };
	}

	@Post(":accountId/apply-role-template")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async applyRoleTemplate(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { templateId: string; actorId?: string },
	) {
		return {
			data: this.up26.applyRoleTemplate(
				orgId,
				accountId,
				body?.templateId,
				body?.actorId,
			),
		};
	}

	@Post(":accountId/device-change/request")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async requestDeviceChange(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { newDeviceLabel: string },
	) {
		return { data: this.up26.requestDeviceChange(orgId, accountId, body ?? ({} as { newDeviceLabel: string })) };
	}

	@Post(":accountId/device-change/confirm")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async confirmDeviceChange(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { code: string },
	) {
		const result = await this.up26.confirmDeviceChange(orgId, accountId, body ?? ({} as { code: string }));
		return { data: { ...result, session: publicIssuedSession(result.session) } };
	}

	@Post(":accountId/passkeys/challenge")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async passkeyChallenge(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.up26.passkeyChallenge(orgId, accountId) };
	}

	@Post(":accountId/passkeys")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async registerPasskey(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: Parameters<Up26AccountsService["registerPasskey"]>[2],
	) {
		return { data: this.up26.registerPasskey(orgId, accountId, body ?? ({} as Parameters<Up26AccountsService["registerPasskey"]>[2])) };
	}

	@Get(":accountId/passkeys")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listPasskeys(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.up26.listPasskeys(orgId, accountId) };
	}

	@Get(":accountId/devices")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.read")
	async listDeviceSessions(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
	) {
		return { data: this.up26.listDeviceSessions(orgId, accountId) };
	}

	@Post(":accountId/devices/revoke")
	@SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
	async revokeDevice(
		@Param("orgId", new ParseUUIDPipe()) orgId: string,
		@Param("accountId", new ParseUUIDPipe()) accountId: string,
		@Body() body: { deviceLabel: string },
	) {
		return { data: this.up26.revokeDevice(orgId, accountId, body ?? ({} as { deviceLabel: string })) };
	}
}
