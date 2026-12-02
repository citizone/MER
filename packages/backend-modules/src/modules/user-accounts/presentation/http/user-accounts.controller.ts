import { Body, Controller, Delete, Get, Inject, Param, ParseUUIDPipe, Post, SetMetadata } from '@nestjs/common';
import type { RoleName } from '../../domain/account';
import { UserAccountsService } from '../../application/user-accounts.service';
import { USER_ACCOUNTS_PERMISSION } from './permission';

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

/**
 * User account administration API (USR-01..USR-08). Every handler declares
 * its required permission via the shared metadata key; the session guard
 * enforces it against the caller's session permissions.
 */
@Controller({ path: 'orgs/:orgId/user-accounts', version: '1' })
export class UserAccountsController {
  constructor(@Inject(UserAccountsService) private readonly accounts: UserAccountsService) {}

  @Post('invite')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async invite(@Param('orgId', new ParseUUIDPipe()) orgId: string, @Body() body: InviteBody) {
    return { data: this.accounts.inviteStaff(orgId, body) };
  }

  @Post('register')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async register(@Param('orgId', new ParseUUIDPipe()) orgId: string, @Body() body: RegisterBody) {
    return { data: this.accounts.registerCustomer(orgId, body) };
  }

  @Post(':accountId/activate')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async activate(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return { data: this.accounts.activate(orgId, accountId) };
  }

  @Post(':accountId/suspend')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async suspend(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return { data: this.accounts.suspend(orgId, accountId) };
  }

  @Post(':accountId/assign-role')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async assignRole(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() body: { role: RoleName; actorId?: string },
  ) {
    return { data: this.accounts.assignRole(orgId, accountId, body.role, body.actorId) };
  }

  @Get(':accountId/sessions')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.read')
  async listSessions(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return { data: this.accounts.listSessions(orgId, accountId) };
  }

  @Delete(':accountId/sessions/:sessionId')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async revokeSession(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Param('sessionId', new ParseUUIDPipe()) sessionId: string,
  ) {
    this.accounts.revokeSession(orgId, accountId, sessionId);
    return { data: { revoked: true } };
  }

  @Post(':accountId/sessions/revoke-all')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async revokeAllSessions(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return { data: { revoked: this.accounts.revokeAllSessions(orgId, accountId) } };
  }

  @Post(':accountId/mfa/enroll')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async enrollMfa(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
  ) {
    return { data: this.accounts.enrollMfa(orgId, accountId) };
  }

  @Post(':accountId/mfa/verify')
  @SetMetadata(USER_ACCOUNTS_PERMISSION, 'user-accounts.manage')
  async verifyMfa(
    @Param('orgId', new ParseUUIDPipe()) orgId: string,
    @Param('accountId', new ParseUUIDPipe()) accountId: string,
    @Body() body: { code: string },
  ) {
    return { data: this.accounts.verifyMfaEnrollment(orgId, accountId, body.code) };
  }
}
