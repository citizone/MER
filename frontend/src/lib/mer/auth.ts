import Cookies from "js-cookie";
import { merApi, MerApiError } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// MER auth flow (FE-04 + USR-09 + auth session bridge) — wired to the
// real user-accounts module:
//
//   base path   /orgs/:orgId/user-accounts            (API version 1)
//   step 1      POST …/auth/verify-credentials        email + password
//               → 401 uniform failure, 423 while locked; on success the
//               account view plus the MFA state (enrolment pending /
//               MFA enabled / no MFA)
//   step 2a     enrolment pending (first login of an MFA role):
//               POST …/:accountId/mfa/enroll          → { secret, otpauthUrl }
//               POST …/:accountId/mfa/verify          body { code }
//   step 2b     MFA enabled:
//               POST …/:accountId/mfa/challenge       body { code }
//               → { verified: boolean }
//   step 3      POST …/:accountId/sessions            open the session
//               body { deviceLabel, trustedDevice } → session + apiToken
//   logout      DELETE …/:accountId/sessions/:sessionId (best effort)
//
//   register    POST …/auth/register                  self-registration:
//               the account is created pending (`invited`) and cannot
//               sign in until the org owner activates it in user-accounts
//   forgot      POST …/auth/forgot-password           uniform response;
//               a reset token is mailed only when an active account
//               matches the email
//   reset       POST …/auth/reset-password            token + new
//               password; consumes the token and revokes all sessions
//
// Steps 1–3 are the pre-auth chain: the API marks them PUBLIC_ROUTE so
// they run before a session exists. The session response carries the
// bridged `apiToken` — the Bearer credential the API session guard
// accepts — which is what gets persisted as MerSession.token (the
// in-memory session id is kept only for the logout call).
//
// The org id comes from NEXT_PUBLIC_MER_ORG_ID (single-tenant default)
// or can be passed explicitly by the caller.
// ─────────────────────────────────────────────────────────────────────────────

export interface MerSession {
  sessionId: string;
  accountId: string;
  orgId: string;
  email: string;
  displayName: string;
  // The bridged API token: the template's legacy helpers read `.token`,
  // and the API client sends it as the Bearer credential.
  token: string;
  // Effective permissions at sign-in, when known. Used to render
  // permission-aware guidance (e.g. onboarding steps that need an
  // administrator) instead of dead links; the API guard remains the
  // authority. Absent for sessions persisted before this field.
  permissions?: string[];
}

export type LoginResult =
  | {
      mfaRequired: true;
      // True when MFA enrolment is still pending (first login of an
      // owner/admin): the MFA step must enrol before it can challenge.
      enrolmentRequired: boolean;
      orgId: string;
      accountId: string;
      email: string;
    }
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

const invalidMfaCode = () =>
  new MerApiError(401, {
    code: "MFA_CODE_INVALID",
    message: "Mã xác thực không đúng hoặc đã hết hạn.",
  });

async function openSession(
  orgId: string,
  account: {
    id: string;
    email: string;
    displayName?: string;
    permissions?: string[];
  }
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
    token: created.apiToken,
    permissions: account.permissions,
  };
  persistSession(session);
  if (!session.permissions) {
    // MFA paths reach here without the account view; read the
    // effective permission set once so permission-aware screens can
    // render correctly. Best effort: the API guard still decides.
    try {
      const effective: any = await merApi
        .get(`${accountsBase(orgId)}/${account.id}/effective-permissions`)
        .then(r => r.data);
      if (Array.isArray(effective?.permissions)) {
        session.permissions = effective.permissions;
        persistSession(session);
      }
    } catch {
      // Leave permissions unknown; screens fall back to trying.
    }
  }
  return session;
}

export async function login(input: {
  email: string;
  password: string;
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
  let verification: any;
  try {
    verification = await merApi
      .post(`${accountsBase(orgId)}/auth/verify-credentials`, {
        email: input.email,
        password: input.password,
      })
      .then(r => r.data);
  } catch (error) {
    if (error instanceof MerApiError && error.status === 423) {
      throw new MerApiError(423, {
        code: "ACCOUNT_LOCKED",
        message:
          "Tài khoản tạm khoá do đăng nhập sai nhiều lần. Vui lòng thử lại sau ít phút.",
      });
    }
    // USR-09 failures are a uniform 401 by design; surface nothing more.
    throw invalidCredentials();
  }
  const account = verification?.account;
  if (!account) {
    throw invalidCredentials();
  }
  if (verification.mfaRequired) {
    // A role that requires MFA but has not enrolled yet.
    return {
      mfaRequired: true,
      enrolmentRequired: true,
      orgId,
      accountId: account.id,
      email: account.email,
    };
  }
  if (verification.mfaEnabled) {
    return {
      mfaRequired: true,
      enrolmentRequired: false,
      orgId,
      accountId: account.id,
      email: account.email,
    };
  }
  const session = await openSession(orgId, account);
  return { mfaRequired: false, session };
}

export async function enrollMfa(
  orgId: string,
  accountId: string
): Promise<{ secret: string; otpauthUrl: string }> {
  return merApi
    .post(`${accountsBase(orgId)}/${accountId}/mfa/enroll`, {})
    .then(r => r.data);
}

export async function verifyMfaEnrollmentAndOpenSession(input: {
  orgId: string;
  accountId: string;
  email: string;
  code: string;
}): Promise<MerSession> {
  try {
    await merApi
      .post(`${accountsBase(input.orgId)}/${input.accountId}/mfa/verify`, {
        code: input.code,
      })
      .then(r => r.data);
  } catch {
    throw invalidMfaCode();
  }
  return openSession(input.orgId, {
    id: input.accountId,
    email: input.email,
    displayName: input.email,
  });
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
    throw invalidMfaCode();
  }
  const session = await openSession(input.orgId, {
    id: input.accountId,
    email: input.email,
    displayName: input.email,
  });
  return session;
}

const orgNotConfigured = () =>
  new MerApiError(500, {
    code: "MER_ORG_NOT_CONFIGURED",
    message:
      "Chưa cấu hình tổ chức (NEXT_PUBLIC_MER_ORG_ID) cho trang quản trị.",
  });

export interface RegisteredAccount {
  id: string;
  email: string;
  displayName: string;
  status: string;
}

/**
 * Self-registration from the register screen. The API creates the
 * account in the pending (`invited`) state — it cannot sign in until
 * the organisation owner activates it — so a resolved promise means
 * "request recorded", not "access granted". API failures propagate as
 * MerApiError with the ARCH-03 envelope code (ACCOUNT_EMAIL_TAKEN,
 * PASSWORD_POLICY_VIOLATION with the policy lines in `details`, …).
 */
export async function registerAccount(input: {
  displayName: string;
  email: string;
  password: string;
  orgId?: string;
}): Promise<RegisteredAccount> {
  const orgId = input.orgId || getDefaultOrgId();
  if (!orgId) {
    throw orgNotConfigured();
  }
  return merApi
    .post(`${accountsBase(orgId)}/auth/register`, {
      displayName: input.displayName,
      email: input.email,
      password: input.password,
    })
    .then(r => r.data);
}

/**
 * Forgot password, step 1. The API answers uniformly whether or not
 * the email belongs to an account, so callers must show the same
 * "check your mailbox" state either way.
 */
export async function requestPasswordReset(input: {
  email: string;
  orgId?: string;
}): Promise<void> {
  const orgId = input.orgId || getDefaultOrgId();
  if (!orgId) {
    throw orgNotConfigured();
  }
  await merApi
    .post(`${accountsBase(orgId)}/auth/forgot-password`, {
      email: input.email,
    })
    .then(r => r.data);
}

/**
 * Forgot password, step 2: exchange the token from the reset link
 * (the `token` query parameter) for a new password. The API consumes
 * the token and revokes every existing session of the account.
 * Failures propagate as MerApiError (PASSWORD_RESET_INVALID,
 * PASSWORD_POLICY_VIOLATION, PASSWORD_REUSED, …).
 */
export async function confirmPasswordReset(input: {
  token: string;
  password: string;
  orgId?: string;
}): Promise<void> {
  const orgId = input.orgId || getDefaultOrgId();
  if (!orgId) {
    throw orgNotConfigured();
  }
  await merApi
    .post(`${accountsBase(orgId)}/auth/reset-password`, {
      token: input.token,
      password: input.password,
    })
    .then(r => r.data);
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
