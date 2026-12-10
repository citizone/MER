import {
	CanActivate,
	ExecutionContext,
	ForbiddenException,
	Inject,
	Injectable,
	UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import {
	DATABASE,
	PLATFORM_TENANT_ID,
	PUBLIC_ROUTE,
	createDatabase,
	sharedTenantStatusRegistry,
} from "@mer/backend-platform";
import { HealthController } from "./health.controller";
import {
	PRODUCT_LIST_PERMISSION,
	PublicSeoController,
} from "@mer/backend-modules";
import { Reflector } from "@nestjs/core";

@Injectable()
export class SessionGuard implements CanActivate {
	constructor(
		@Inject(DATABASE)
		private readonly db: ReturnType<typeof createDatabase>,
		@Inject(Reflector) private readonly reflector: Reflector,
	) {}
	async canActivate(ctx: ExecutionContext) {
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
		if (this.reflector.get<boolean>(PUBLIC_ROUTE, ctx.getHandler()))
			return true;
		const req = ctx.switchToHttp().getRequest<{
			headers: { authorization?: string; "x-actor-id"?: string };
			params: { orgId?: string };
		}>();
		// Never trust a client-supplied actor identity: it is only
		// set below, from the authenticated session row.
		delete req.headers["x-actor-id"];
		delete (req.headers as Record<string, unknown>)["x-actor-permissions"];
		const token = /^Bearer ([A-Za-z0-9_-]{32,256})$/.exec(
			req.headers.authorization ?? "",
		)?.[1];
		if (!token) throw new UnauthorizedException();
		const permission = this.reflector.get<string>(
			PRODUCT_LIST_PERMISSION,
			ctx.getHandler(),
		);
		if (!permission) throw new ForbiddenException();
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
		const session = rows[0];
		if (!session) throw new UnauthorizedException();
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
			)
				throw new ForbiddenException();
			return true;
		}
		if (
			session.tenant_id !== req.params.orgId?.toLowerCase() ||
			!session.permissions.includes(permission)
		)
			throw new ForbiddenException();
		// CORE-01 lifecycle: while a tenant is suspended on the
		// platform registry, all of its org-scoped traffic is refused.
		if (sharedTenantStatusRegistry.isSuspended(session.tenant_id))
			throw new ForbiddenException();
		return true;
	}
}
