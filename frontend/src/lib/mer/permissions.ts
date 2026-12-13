import {
  getStoredSession,
  isReadOnlyPermissions,
  isSuperAdminPermissions,
} from "./api";
import type { ModuleMenu } from "../../config/module-menus";

// ─────────────────────────────────────────────────────────────────────────────
// Permission-aware rendering (UX-UP26 — role separation).
//
// The session persists the account's effective permissions at sign-in
// (see lib/mer/auth.ts). MODULE_MENUS carries the exact permission of
// every endpoint behind each submenu, so the sidebar and the global
// search can hide screens the signed-in role cannot use. The API
// guard remains the authority; this only avoids dead links.
//
// Two safety rules, because a wrong hide is worse than a dead link:
//  - permissions unknown (session persisted before the field existed,
//    or the effective-permissions read failed): show everything.
//  - "user-accounts.manage" marks the platform owner/admin roles,
//    whose effective set intentionally carries no module permissions
//    (module access for them is not expressed as <module>.read), so
//    treat it as full access instead of hiding nearly every menu.
// ─────────────────────────────────────────────────────────────────────────────

export function getSessionPermissions(): string[] | null {
  const session = getStoredSession();
  return Array.isArray(session?.permissions) ? session.permissions : null;
}

export function hasFullAccess(permissions: string[] | null): boolean {
  return !!permissions?.includes("user-accounts.manage");
}

export function canAccessAny(
  required: readonly string[],
  permissions: string[] | null
): boolean {
  if (permissions === null || hasFullAccess(permissions)) return true;
  if (required.length === 0) return true;
  return required.some(p => permissions.includes(p));
}

/** Module menus with submenus the role cannot use removed. */
export function filterModuleMenus(
  menus: ModuleMenu[],
  permissions: string[] | null
): ModuleMenu[] {
  if (permissions === null || hasFullAccess(permissions)) return menus;
  return menus
    .map(mod => ({
      ...mod,
      submenus: mod.submenus.filter(sub =>
        canAccessAny(
          sub.endpoints.map(e => e.permission),
          permissions
        )
      ),
    }))
    .filter(mod => mod.submenus.length > 0);
}

// ─────────────────────────────────────────────────────────────────────────────
// Reform B: super admin vs viewer/demo.
// Super admin (owner/admin) CRUDs everything in the tenant; a
// viewer/demo session (only read-like permissions) is read-only —
// the API guard and the API client both refuse its writes, and the
// UI locks write buttons with the bilingual permission tooltip.
// ─────────────────────────────────────────────────────────────────────────────

export { isReadOnlyPermissions, isSuperAdminPermissions };

export function isSuperAdminSession(): boolean {
  return isSuperAdminPermissions(getSessionPermissions());
}

export function isReadOnlySession(): boolean {
  return isReadOnlyPermissions(getSessionPermissions());
}

/**
 * May this session perform a write needing `permission` (when given)?
 * Super admin: always. Viewer/demo: never. Unknown permissions:
 * allowed to try — the API guard decides.
 */
export function canWrite(permission?: string): boolean {
  const permissions = getSessionPermissions();
  if (isSuperAdminPermissions(permissions)) return true;
  if (isReadOnlyPermissions(permissions)) return false;
  if (!permission || permissions === null) return true;
  return permissions.includes(permission);
}
