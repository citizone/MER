import {
	CanActivate,
	ExecutionContext,
	ForbiddenException,
	Inject,
	Injectable,
	Optional,
	UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import {
	AuditStore,
	DATABASE,
	PLATFORM_TENANT_ID,
	PUBLIC_ROUTE,
	checkModuleEntitlement,
	isClientAuditSource,
	createDatabase,
	entitlementEnforcementMode,
	moduleSlugFromApiPath,
	sharedActorIdentityRegistry,
	sharedTenantStatusRegistry,
} from "@mer/backend-platform";
import { HealthController } from "./health.controller";
import {
	DEMO_READONLY_PERMISSION,
	PRODUCT_LIST_PERMISSION,
	PublicSeoController,
} from "@mer/backend-modules";
import { Reflector } from "@nestjs/core";
import type { AuditSource } from "@mer/backend-platform";
import { auditClientIp, resolveAuditBranch } from "./audit-log.interceptor";

/**
 * Deterministic demo-tenant id (same name-based UUID scheme as the
 * demo seeder, apps/api/src/seed/seed-demo-data.ts): the public demo
 * organisation is reserved under the `mer-demo` slug, so the guard
 * can recognise its sessions even for accounts that do not carry the
 * demo role (e.g. the provisioned demo owner). Operators who seed
 * the demo into a different org set MER_DEMO_TENANT_ID explicitly.
 */
export function demoTenantIdFromEnv(
	env: NodeJS.ProcessEnv = process.env,
): string {
	const explicit = env.MER_DEMO_TENANT_ID?.trim().toLowerCase();
	if (explicit) return explicit;
	const slug = env.MER_DEMO_ORG_SLUG?.trim().toLowerCase() || "mer-demo";
	const hash = createHash("sha256")
		.update(`mer:demo-seed:${slug}`)
		.digest("hex");
	const variant = ((parseInt(hash.charAt(16), 16) & 0x3) | 0x8).toString(16);
	return [
		hash.slice(0, 8),
		hash.slice(8, 12),
		`5${hash.slice(13, 16)}`,
		`${variant}${hash.slice(17, 20)}`,
		hash.slice(20, 32),
	].join("-");
}

const READ_ONLY_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Reform B permission model, enforced here at the guard (never by
 * hiding UI buttons):
 *  - Super admin = owner/admin, marked by "user-accounts.manage":
 *    CRUD on every tenant-scoped route of its own tenant, even a
 *    permission a future module declares before the role catalog
 *    catches up. Platform-scope (`platform.*`) and other tenants
 *    stay out of reach.
 *  - Viewer/demo = a session whose permissions are all read-like
 *    ("*.read" / "*.readonly", incl. the demo marker), or any
 *    session inside the reserved demo tenant: reads only, every
 *    POST/PUT/PATCH/DELETE refused 403 before the handler runs —
 *    including POST "compute" endpoints declared with `.read`.
 */
export const SUPER_ADMIN_PERMISSION = "user-accounts.manage";
export const READ_ONLY_FORBIDDEN_MESSAGE =
	"Bạn không có quyền: tài khoản chỉ xem (viewer/demo) không thể tạo, sửa hoặc xóa dữ liệu. / You do not have permission: a viewer/demo account cannot create, edit or delete data.";
export const FORBIDDEN_MESSAGE =
	"Bạn không có quyền thực hiện thao tác này. / You do not have permission to perform this action.";

export function isSuperAdminPermissions(
	permissions: readonly string[],
): boolean {
	return permissions.includes(SUPER_ADMIN_PERMISSION);
}

export function isReadOnlyPermissions(permissions: readonly string[]): boolean {
	if (isSuperAdminPermissions(permissions)) return false;
	return permissions.every(
		(permission) =>
			permission.endsWith(".read") || permission.endsWith(".readonly"),
	);
}

/**
 * The one write a demo session may perform: revoking its own
 * session (logout). Everything else — create/update/delete, POS
 * checkout, approvals, profile edits, even POST "compute" endpoints
 * declared with a `.read` permission — is refused at the guard.
 */
function isOwnSessionLogout(
	method: string,
	url: string,
	accountId: string | null,
): boolean {
	if (method !== "DELETE" || !accountId) return false;
	const path = url.split("?")[0] ?? "";
	const match =
		/\/user-accounts\/([0-9a-f-]{36})\/sessions\/[0-9a-f-]{36}$/i.exec(
			path,
		);
	return match?.[1]?.toLowerCase() === accountId.toLowerCase();
}

@Injectable()
export class SessionGuard implements CanActivate {
	constructor(
		@Inject(DATABASE)
		private readonly db: ReturnType<typeof createDatabase>,
		@Inject(Reflector) private readonly reflector: Reflector,
		@Optional()
		@Inject(AuditStore)
		private readonly audit?: AuditStore,
	) {}

	/**
	 * Records a refused request in the audit trail (result=denied).
	 * Guard refusals never reach the audit interceptor, so without
	 * this the most security-relevant events — permission denials,
	 * read-only writes, suspended/entitlement refusals, bad tokens —
	 * would be invisible. Never logs the token itself, and an audit
	 * failure never changes the refusal response.
	 */
	private logDenied(input: {
		tenantId: string;
		actorId: string;
		action: "authz.denied" | "auth.unauthenticated";
		reason: string;
		requiredPermission?: string;
		actorPermissions?: string[];
		sessionTenantId?: string;
		moduleSlug?: string;
		req: {
			headers: Record<string, string | string[] | undefined>;
			method?: string;
			url?: string;
			originalUrl?: string;
			socket?: { remoteAddress?: string };
			ip?: string;
		};
	}): void {
		if (!this.audit) return;
		try {
			const path = (input.req.originalUrl ?? input.req.url ?? "/").split(
				"?",
			)[0]!;
			const declaredSource = input.req.headers["x-mer-source"];
			// Client-declarable sources only: system/seed/job in a
			// request header is a forgery attempt, not provenance.
			const source: AuditSource =
				typeof declaredSource === "string" &&
				isClientAuditSource(declaredSource.toLowerCase())
					? (declaredSource.toLowerCase() as AuditSource)
					: input.actorId === "unknown"
						? "api"
						: "admin";
			const userAgent = input.req.headers["user-agent"];
			const requestId = input.req.headers["x-request-id"];
			// Real actor identity from the registry user-accounts
			// maintains (name/roles/branch scope frozen at issuance);
			// unknown actors stay anonymous, never guessed.
			const identity =
				input.actorId === "unknown"
					? undefined
					: sharedActorIdentityRegistry.get(
							input.sessionTenantId ?? input.tenantId,
							input.actorId,
						);
			const declaredBranch = input.req.headers["x-branch-id"];
			this.audit.append({
				tenantId: input.tenantId,
				actorId: input.actorId,
				actorName: identity?.actorName,
				actorRoles: identity?.actorRoles,
				actorPermissions: input.actorPermissions,
				branchId: resolveAuditBranch(
					typeof declaredBranch === "string"
						? declaredBranch
						: undefined,
					identity?.branchIds,
				),
				source,
				ip: auditClientIp(input.req),
				userAgent:
					typeof userAgent === "string"
						? userAgent.slice(0, 256)
						: undefined,
				result: "denied",
				module: input.moduleSlug,
				action: input.action,
				objectType:
					input.action === "auth.unauthenticated" ? "auth" : "authz",
				objectId: input.requiredPermission ?? "session",
				requestId:
					typeof requestId === "string" &&
					/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/.test(requestId)
						? requestId
						: undefined,
				metadata: {
					reason: input.reason,
					requiredPermission: input.requiredPermission,
					actorPermissions: input.actorPermissions,
					sessionTenantId: input.sessionTenantId,
					method: (input.req.method ?? "GET").toUpperCase(),
					path,
					status: input.action === "auth.unauthenticated" ? 401 : 403,
				},
			});
		} catch {
			// Auditing a refusal must never mask the refusal itself.
		}
	}
	async canActivate(ctx: ExecutionContext) {
		const req = ctx.switchToHttp().getRequest<{
			headers: {
				authorization?: string;
				"x-actor-id"?: string;
				"x-mer-source"?: string;
				"user-agent"?: string;
				"x-request-id"?: string;
			};
			params: { orgId?: string };
			method?: string;
			url?: string;
			originalUrl?: string;
			socket?: { remoteAddress?: string };
			ip?: string;
		}>();
		const requestedTenantId =
			typeof req.params.orgId === "string" &&
			/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
				req.params.orgId,
			)
				? req.params.orgId.toLowerCase()
				: PLATFORM_TENANT_ID;
		// Never trust a client-supplied actor identity: it is only
		// set below, from the authenticated session row. This strip
		// runs BEFORE every exemption — public/health handlers and
		// the actor-identity interceptor must never see a spoofed
		// x-actor-id / x-actor-permissions / x-actor-name /
		// x-actor-roles / x-actor-branch-ids header.
		delete req.headers["x-actor-id"];
		for (const header of [
			"x-actor-permissions",
			"x-actor-name",
			"x-actor-roles",
			"x-actor-branch-ids",
		]) {
			delete (req.headers as Record<string, unknown>)[header];
		}
		if (
			ctx.getClass() === HealthController ||
			ctx.getClass() === PublicSeoController
		)
			return true;
		// Pre-auth login chain (credential verification, MFA
		// enrolment/challenge, session issuance): these handlers run
		// before any session can exist, so they are exempted by
		// metadata. The handlers themselves keep their issuance gates
		// (credential check, MFA enrolment) in the service layer.
		// Handler-level only: a class-level PUBLIC_ROUTE is NOT
		// honoured, so one decorator cannot open a whole controller.
		if (this.reflector.get<boolean>(PUBLIC_ROUTE, ctx.getHandler()))
			return true;
		const token = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(
			req.headers.authorization ?? "",
		)?.[1];
		if (!token) {
			this.logDenied({
				tenantId: requestedTenantId,
				actorId: "unknown",
				action: "auth.unauthenticated",
				reason: "missing_token",
				req,
			});
			throw new UnauthorizedException();
		}
		const rows = await this.db.query<
			{
				tenant_id: string;
				account_id: string | null;
				permissions: string[];
			}[]
		>(
			"SELECT tenant_id, account_id, permissions FROM api_sessions WHERE token_hash = $1 AND expires_at > now()",
			[createHash("sha256").update(token).digest("hex")],
		);
		const row = rows[0];
		if (!row) {
			this.logDenied({
				tenantId: requestedTenantId,
				actorId: "unknown",
				action: "auth.unauthenticated",
				reason: "invalid_token",
				req,
			});
			throw new UnauthorizedException();
		}
		// A corrupt session row must degrade to "no permissions"
		// (403 below), never crash the guard into a 500.
		const session = {
			...row,
			permissions: Array.isArray(row.permissions)
				? row.permissions.filter(
						(permission): permission is string =>
							typeof permission === "string",
					)
				: [],
		};
		// orgId is a UUID: normalise case once here so the handler's
		// tenant key always matches the session tenant (an uppercase
		// orgId must not address a shadow tenant namespace).
		if (typeof req.params.orgId === "string")
			req.params.orgId = req.params.orgId.toLowerCase();
		// Stamp the real actor identity (name/roles/branch scope)
		// from the registry user-accounts maintains at issuance, so
		// the audit interceptor records who acted, not just the id.
		// The name is URI-encoded: display names carry Vietnamese
		// diacritics that raw header values cannot. Missing registry
		// entry (restart, pre-registry session) stamps nothing.
		if (session.account_id) {
			const identity = sharedActorIdentityRegistry.get(
				session.tenant_id,
				session.account_id,
			);
			const headers = req.headers as Record<string, unknown>;
			if (identity?.actorName)
				headers["x-actor-name"] = encodeURIComponent(
					identity.actorName,
				);
			if (identity?.actorRoles && identity.actorRoles.length > 0)
				headers["x-actor-roles"] = identity.actorRoles.join(",");
			if (identity?.branchIds && identity.branchIds.length > 0)
				headers["x-actor-branch-ids"] = identity.branchIds.join(",");
		}
		// Public demo read-only enforcement (backend, not UI hiding):
		// a session carrying the demo marker permission — or any
		// session inside the reserved demo tenant — may only read.
		// This runs before the per-handler permission check so no
		// module's permission naming can accidentally open a write
		// path (several POST compute endpoints declare `.read`).
		const isReadOnlySession =
			session.permissions.includes(DEMO_READONLY_PERMISSION) ||
			session.tenant_id === demoTenantIdFromEnv() ||
			isReadOnlyPermissions(session.permissions);
		if (isReadOnlySession) {
			const method = (req.method ?? "GET").toUpperCase();
			if (
				!READ_ONLY_METHODS.has(method) &&
				!isOwnSessionLogout(
					method,
					req.originalUrl ?? req.url ?? "",
					session.account_id,
				)
			) {
				this.logDenied({
					tenantId: session.tenant_id,
					actorId: session.account_id ?? "unknown",
					action: "authz.denied",
					reason: "read_only",
					actorPermissions: session.permissions,
					sessionTenantId: session.tenant_id,
					moduleSlug:
						moduleSlugFromApiPath(
							req.originalUrl ?? req.url ?? "",
						) ?? undefined,
					req,
				});
				throw new ForbiddenException(READ_ONLY_FORBIDDEN_MESSAGE);
			}
		}
		// Logout: revoking your OWN session needs no module permission
		// (the route declares user-accounts.manage, which staff/demo
		// sessions do not hold, so their logout call always failed).
		// The account id in the path must be the session's own and the
		// tenant must match; the service re-checks session ownership.
		if (
			isOwnSessionLogout(
				(req.method ?? "").toUpperCase(),
				req.originalUrl ?? req.url ?? "",
				session.account_id,
			) &&
			session.tenant_id === req.params.orgId?.toLowerCase()
		) {
			if (session.account_id)
				req.headers["x-actor-id"] = session.account_id;
			return true;
		}
		// Fail-closed permission gate: a route that declares no
		// permission metadata (handler or controller class) is
		// refused for EVERY session, super-admin included — a new
		// module that forgets the decorator must not silently open
		// an RBAC hole. Checked after session validation so an
		// invalid token answers 401, not a metadata-leaking 403.
		// Non-string metadata (a module typo) is likewise a clean
		// 403, never a TypeError 500.
		const permission =
			this.reflector.get<unknown>(
				PRODUCT_LIST_PERMISSION,
				ctx.getHandler(),
			) ??
			this.reflector.get<unknown>(
				PRODUCT_LIST_PERMISSION,
				ctx.getClass(),
			);
		if (typeof permission !== "string" || permission.length === 0) {
			this.logDenied({
				tenantId: requestedTenantId,
				actorId: session.account_id ?? "unknown",
				action: "authz.denied",
				reason: "missing_permission_metadata",
				actorPermissions: session.permissions,
				sessionTenantId: session.tenant_id,
				moduleSlug:
					moduleSlugFromApiPath(req.originalUrl ?? req.url ?? "") ??
					undefined,
				req,
			});
			throw new ForbiddenException(FORBIDDEN_MESSAGE);
		}
		if (session.account_id) req.headers["x-actor-id"] = session.account_id;
		// Stamp the session's permission set for handlers that re-check
		// it in the service layer (platform-admin): the value comes
		// from the session row, never from the client.
		(req.headers as Record<string, unknown>)["x-actor-permissions"] =
			session.permissions.join(",");
		if (permission.startsWith("platform.")) {
			// Platform-scoped routes (CORE-01) have no orgId in the
			// path: only a platform session — the reserved `platform`
			// tenant scope — carrying the declared platform permission
			// may pass. A tenant's own session never satisfies this,
			// whatever roles it holds inside its tenant.
			if (
				session.tenant_id !== PLATFORM_TENANT_ID ||
				!session.permissions.includes(permission)
			) {
				this.logDenied({
					tenantId: PLATFORM_TENANT_ID,
					actorId: session.account_id ?? "unknown",
					action: "authz.denied",
					reason: "platform_permission",
					requiredPermission: permission,
					actorPermissions: session.permissions,
					sessionTenantId: session.tenant_id,
					req,
				});
				throw new ForbiddenException(FORBIDDEN_MESSAGE);
			}
			return true;
		}
		// Super admin CRUDs everything in its own tenant; other
		// roles need the exact declared permission. Tenant match is
		// never waived.
		if (
			session.tenant_id !== req.params.orgId?.toLowerCase() ||
			(!session.permissions.includes(permission) &&
				!isSuperAdminPermissions(session.permissions))
		) {
			this.logDenied({
				// Target tenant when addressable, so the probed org's
				// admins see the refusal; session tenant otherwise.
				tenantId:
					requestedTenantId !== PLATFORM_TENANT_ID
						? requestedTenantId
						: session.tenant_id,
				actorId: session.account_id ?? "unknown",
				action: "authz.denied",
				reason:
					session.tenant_id !== req.params.orgId?.toLowerCase()
						? "tenant_mismatch"
						: "missing_permission",
				requiredPermission: permission,
				actorPermissions: session.permissions,
				sessionTenantId: session.tenant_id,
				moduleSlug:
					moduleSlugFromApiPath(req.originalUrl ?? req.url ?? "") ??
					undefined,
				req,
			});
			throw new ForbiddenException(FORBIDDEN_MESSAGE);
		}
		// CORE-01 lifecycle: while a tenant is suspended on the
		// platform registry, all of its org-scoped traffic is refused.
		if (sharedTenantStatusRegistry.isSuspended(session.tenant_id)) {
			this.logDenied({
				tenantId: session.tenant_id,
				actorId: session.account_id ?? "unknown",
				action: "authz.denied",
				reason: "tenant_suspended",
				requiredPermission: permission,
				actorPermissions: session.permissions,
				sessionTenantId: session.tenant_id,
				moduleSlug:
					moduleSlugFromApiPath(req.originalUrl ?? req.url ?? "") ??
					undefined,
				req,
			});
			throw new ForbiddenException(FORBIDDEN_MESSAGE);
		}
		// Package entitlements (Platform P0, CONT-BE-2112 migration
		// path): MER_ENTITLEMENT_ENFORCEMENT=report is the dry-run —
		// the decision is stamped on response headers and the request
		// proceeds, so ops can assign tiers and observe would-be
		// refusals before enforcing. =on refuses a module outside the
		// tenant's package here, before the handler — the same
		// fail-closed shape as suspension — and also refuses an
		// org-scoped base no catalog module claims (unknown-module):
		// a forgotten alias must not silently reopen a module. The
		// platform-core surface itself is a CORE module, so a tenant
		// can always read why it was refused.
		const entitlementMode = entitlementEnforcementMode();
		if (entitlementMode !== "off") {
			const moduleSlug = moduleSlugFromApiPath(
				req.originalUrl ?? req.url ?? "",
			);
			if (moduleSlug) {
				const decision = checkModuleEntitlement(
					session.tenant_id,
					moduleSlug,
				);
				const refused =
					!decision.allowed || decision.reason === "unknown-module";
				if (entitlementMode === "report") {
					const res = ctx.switchToHttp().getResponse<{
						setHeader?: (name: string, value: string) => void;
					}>();
					res.setHeader?.("x-mer-entitlement-mode", "report");
					res.setHeader?.("x-mer-entitlement-module", moduleSlug);
					res.setHeader?.(
						"x-mer-entitlement-decision",
						refused ? `would-refuse:${decision.reason}` : "allowed",
					);
				} else if (refused) {
					this.logDenied({
						tenantId: session.tenant_id,
						actorId: session.account_id ?? "unknown",
						action: "authz.denied",
						reason: `entitlement:${decision.reason}`,
						requiredPermission: permission,
						actorPermissions: session.permissions,
						sessionTenantId: session.tenant_id,
						moduleSlug,
						req,
					});
					throw new ForbiddenException(
						`Module ${moduleSlug} is not included in this organisation's package (${decision.reason}). / Module ${moduleSlug} không thuộc gói của tổ chức (${decision.reason}).`,
					);
				}
			}
		}
		return true;
	}
}
