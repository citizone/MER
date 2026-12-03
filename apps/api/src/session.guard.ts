import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Inject,
    Injectable,
    UnauthorizedException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import { DATABASE, createDatabase } from "@mer/backend-platform";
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
        const req = ctx
            .switchToHttp()
            .getRequest<{
                headers: { authorization?: string };
                params: { orgId?: string };
            }>();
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
            { tenant_id: string; permissions: string[] }[]
        >(
            "SELECT tenant_id, permissions FROM api_sessions WHERE token_hash = $1 AND expires_at > now()",
            [createHash("sha256").update(token).digest("hex")],
        );
        const session = rows[0];
        if (!session) throw new UnauthorizedException();
        if (
            session.tenant_id !== req.params.orgId?.toLowerCase() ||
            !session.permissions.includes(permission)
        )
            throw new ForbiddenException();
        return true;
    }
}
