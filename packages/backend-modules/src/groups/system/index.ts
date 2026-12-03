/**
 * System group barrel (Notion group G — platform & operations).
 *
 * Modules in this group form the platform foundation every tenant runs
 * on: architecture & operations, audit & activity, user accounts. See
 * packages/backend-modules/README.md for the group taxonomy.
 */
export { ArchitectureOperationsModule } from './modules/architecture-operations/architecture-operations.module';
export { TRACE_READ_PERMISSION } from './modules/architecture-operations/presentation/http/permission';
export { AuditActivityModule } from './modules/audit-activity/audit-activity.module';
export { AUDIT_READ_PERMISSION } from './modules/audit-activity/presentation/http/permission';
export { UserAccountsModule } from './modules/user-accounts/user-accounts.module';
export { USER_ACCOUNTS_PERMISSION } from './modules/user-accounts/presentation/http/permission';
