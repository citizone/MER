import {
    Body,
    Controller,
    Delete,
    Get,
    Inject,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    SetMetadata,
} from "@nestjs/common";
import type {
    AccountKind,
    AccountStatus,
    RoleName,
} from "../../domain/account";
import { UserAccountsService } from "../../application/user-accounts.service";
import { USER_ACCOUNTS_PERMISSION } from "./permission";

interface InviteBody {
    email: string;
    displayName: string;
    role?: RoleName;
    invitedBy?: string;
}

interface RegisterBody {
    email: string;
    displayName: string;
    password: string;
}

interface AccountListQuery {
    kind?: string;
    status?: string;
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
    return value === "staff" || value === "customer" ? value : undefined;
}

function parseStatus(value?: string): AccountStatus | undefined {
    return value === "invited" ||
        value === "active" ||
        value === "suspended" ||
        value === "closed"
        ? value
        : undefined;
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
        return { data: this.accounts.inviteStaff(orgId, body) };
    }

    @Post("register")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async register(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: RegisterBody,
    ) {
        return { data: this.accounts.registerCustomer(orgId, body) };
    }

    @Post("accept-invite")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async acceptInvite(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { token: string; password: string },
    ) {
        return {
            data: this.accounts.acceptInvite(orgId, body.token, body.password),
        };
    }

    @Post("verify-email")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async verifyEmail(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Body() body: { token: string },
    ) {
        return { data: this.accounts.verifyEmail(orgId, body.token) };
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
                body,
                body.actorId,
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
        return { data: this.accounts.suspend(orgId, accountId) };
    }

    /** Close an account; anonymize=true wipes personal data (USR-08). */
    @Post(":accountId/close")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async close(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Body() body: { anonymize?: boolean; actorId?: string },
    ) {
        return {
            data: this.accounts.close(orgId, accountId, body?.actorId, {
                anonymize: body?.anonymize === true,
            }),
        };
    }

    @Post(":accountId/merge")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async merge(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Body() body: { duplicateId: string; actorId?: string },
    ) {
        return {
            data: this.accounts.mergeAccounts(
                orgId,
                accountId,
                body.duplicateId,
                body.actorId,
            ),
        };
    }

    @Post(":accountId/change-password")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async changePassword(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Body() body: { password: string },
    ) {
        return {
            data: this.accounts.changePassword(orgId, accountId, body.password),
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
                body.role,
                body.actorId,
            ),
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

    @Post(":accountId/sessions")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async createSession(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Body() body: { deviceLabel: string; trustedDevice?: boolean },
    ) {
        return { data: this.accounts.createSession(orgId, accountId, body) };
    }

    @Delete(":accountId/sessions/:sessionId")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async revokeSession(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Param("sessionId", new ParseUUIDPipe()) sessionId: string,
    ) {
        this.accounts.revokeSession(orgId, accountId, sessionId);
        return { data: { revoked: true } };
    }

    @Post(":accountId/sessions/revoke-all")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async revokeAllSessions(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
    ) {
        return {
            data: {
                revoked: this.accounts.revokeAllSessions(orgId, accountId),
            },
        };
    }

    @Post(":accountId/sessions/:sessionId/trust")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
    async trustDevice(
        @Param("orgId", new ParseUUIDPipe()) orgId: string,
        @Param("accountId", new ParseUUIDPipe()) accountId: string,
        @Param("sessionId", new ParseUUIDPipe()) sessionId: string,
    ) {
        return { data: this.accounts.trustDevice(orgId, accountId, sessionId) };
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
                body.code,
            ),
        };
    }

    @Post(":accountId/mfa/challenge")
    @SetMetadata(USER_ACCOUNTS_PERMISSION, "user-accounts.manage")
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
                    body.code,
                ),
            },
        };
    }
}
