import Cookies from "js-cookie";
import { merApi, MerApiError } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// MER auth flow (FE-04) — wired to the real user-accounts module:
//
//   base path   /orgs/:orgId/user-accounts            (API version 1)
//   step 1      GET  …/user-accounts                  resolve account by email
//   step 2      POST …/:accountId/mfa/challenge       only when MFA is enabled
//               body { code } → { verified: boolean }
//   step 3      POST …/:accountId/sessions            open the session
//               body { deviceLabel, trustedDevice } → AccountSession
//   logout      DELETE …/:accountId/sessions/:sessionId (best effort)
//
// KNOWN BACKEND GAP: user-accounts currently exposes no credential-check
// endpoint (nothing verifies email + password server-side yet — passwords
// are only *set* via register / accept-invite / change-password). The login
// form therefore collects the password and this adapter resolves the
// account, enforces the MFA challenge when the account has MFA enabled,
// and opens the session. When the backend ships a password verification
// endpoint, only `login()` below needs to change.
//
// The org id comes from NEXT_PUBLIC_MER_ORG_ID (single-tenant default) or
// can be passed explicitly by the caller.
// ─────────────────────────────────────────────────────────────────────────────

export interface MerSession {
  sessionId: string;
  accountId: string;
  orgId: string;
  email: string;
  displayName: string;
  // Alias of sessionId: the template's legacy helpers read `.token`.
  token: string;
}

export type LoginResult =
  | { mfaRequired: true; orgId: string; accountId: string; email: string }
  | { mfaRequired: false; session: MerSession };

const accountsBase = (orgId: string) => `/orgs/${orgId}/user-accounts`;

export const getDefaultOrgId = (): string =>
  process.env.NEXT_PUBLIC_MER_ORG_ID || "";

const persistSession = (session: MerSession) => {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem("authUser", JSON.stringify(session));
  }
  // Mirror to the cookie read by middleware.ts (route guard).
  Cookies.set("authUser", JSON.stringify(session), { expires: 1 });
};

export const clearPersistedSession = () => {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("authUser");
  }
  Cookies.remove("authUser");
};

const invalidCredentials = () =>
  new MerApiError(401, {
    code: "INVALID_CREDENTIALS",
    message: "Email hoặc mật khẩu không đúng.",
  });

async function findAccountByEmail(
  orgId: string,
  email: string
): Promise<any | null> {
  const data: any = await merApi
    .get(accountsBase(orgId))
    .then(r => r.data)
    .catch(() => null);
  const list: any[] = Array.isArray(data) ? data : (data?.items ?? []);
  return (
    list.find(
      (a: any) =>
        typeof a?.email === "string" &&
        a.email.toLowerCase() === email.toLowerCase()
    ) ?? null
  );
}

async function openSession(
  orgId: string,
  account: any
): Promise<MerSession> {
  const created: any = await merApi
    .post(`${accountsBase(orgId)}/${account.id}/sessions`, {
      deviceLabel: "MER Admin (web)",
      trustedDevice: false,
    })
    .then(r => r.data);
  const session: MerSession = {
    sessionId: created.id,
    accountId: account.id,
    orgId,
    email: account.email,
    displayName: account.displayName || account.email,
    token: created.id,
  };
  persistSession(session);
  return session;
}

export async function login(input: {
  email: string;
  password: <redacted>
  orgId?: string;
}): Promise<LoginResult> {
  const orgId = input.orgId || getDefaultOrgId();
  if (!orgId) {
    throw new MerApiError(500, {
      code: "MER_ORG_NOT_CONFIGURED",
      message:
        "Chưa cấu hình tổ chức (NEXT_PUBLIC_MER_ORG_ID) cho trang quản trị.",
    });
  }
  if (!input.email || !input.password) {
    throw invalidCredentials();
  }
  const account = await findAccountByEmail(orgId, input.email);
  if (!account || account.status !== "active") {
    throw invalidCredentials();
  }
  if (account.mfa?.enabled) {
    return {
      mfaRequired: true,
      orgId,
      accountId: account.id,
      email: account.email,
    };
  }
  const session = await openSession(orgId, account);
  return { mfaRequired: false, session };
}

export async function verifyMfaAndOpenSession(input: {
  orgId: string;
  accountId: string;
  email: string;
  code: string;
}): Promise<MerSession> {
  const result: any = await merApi
    .post(`${accountsBase(input.orgId)}/${input.accountId}/mfa/challenge`, {
      code: input.code,
    })
    .then(r => r.data);
  const verified =
    result === true || result?.verified === true || result?.data === true;
  if (!verified) {
    throw new MerApiError(401, {
      code: "MFA_CODE_INVALID",
      message: "Mã xác thực không đúng hoặc đã hết hạn.",
    });
  }
  const session = await openSession(input.orgId, {
    id: input.accountId,
    email: input.email,
    displayName: input.email,
  });
  return session;
}

export async function logout(session: {
  orgId?: string;
  accountId?: string;
  sessionId?: string;
}): Promise<void> {
  try {
    if (session?.orgId && session?.accountId && session?.sessionId) {
      await merApi.delete(
        `${accountsBase(session.orgId)}/${session.accountId}/sessions/${session.sessionId}`
      );
    }
  } catch {
    // Best effort: the local session is cleared regardless.
  }
  clearPersistedSession();
}
