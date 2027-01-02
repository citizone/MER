import i18n from "i18next";
import Cookies from "js-cookie";
import { merApi, MerApiError } from "./api";

// ─────────────────────────────────────────────────────────────────────────────
// MER auth flow (FE-04 + USR-09 + auth session bridge) — wired to the
// real user-accounts module:
//
//   base path   /orgs/:orgId/user-accounts            (API version 1)
//   step 1      POST …/auth/verify-credentials        email + password
//               → 401 uniform failure, 423 while locked; on success the
//               account view plus whether MFA is enabled. Enrolment is
//               voluntary and never blocks sign-in.
//   step 2      MFA enabled (voluntarily enrolled earlier):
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
      // The account voluntarily enabled MFA: a TOTP challenge is due.
      mfaRequired: true;
      orgId: string;
      accountId: string;
      email: string;
      loginProof: string;
    }
  | { mfaRequired: false; session: MerSession };

const accountsBase = (orgId: string) => `/orgs/${orgId}/user-accounts`;

/** Deployment org from build env (the real tenant). */
export const getDeploymentOrgId = (): string =>
  process.env.NEXT_PUBLIC_MER_ORG_ID || "";

/**
 * Org that data views must query: the signed-in session's org wins.
 * The one-touch demo session belongs to the reserved demo org, NOT
 * the deployment org — querying the deployment org with a demo
 * token returned 403/404 and an empty dashboard/POS for guests.
 * Falls back to the deployment org when nobody is signed in.
 * (Read locally instead of importing api.ts: that module imports
 * this one for the demo-expiry redirect, so it would cycle.)
 */
export const getDefaultOrgId = (): string => {
  if (typeof window !== "undefined") {
    try {
      const raw =
        window.sessionStorage.getItem("authUser") ||
        window.localStorage.getItem("authUser");
      if (raw) {
        const parsed = JSON.parse(raw) as { orgId?: unknown };
        if (typeof parsed?.orgId === "string" && parsed.orgId) {
          return parsed.orgId;
        }
      }
    } catch {
      // Corrupt stored session: fall through to the deployment org.
    }
  }
  return getDeploymentOrgId();
};

// ── Public read-only demo (one-touch auto-login) ─────────────────────────────
// The demo account lives in its own reserved organisation (slug
// mer-demo, deterministic id) with only seeded demo data, NOT in the
// deployment's real org above. Entry is credential-free: the API
// mints a single-use 90-second ticket (auth/demo-ticket) and the
// admin origin exchanges it once for a read-only session
// (auth/demo-session). No demo password exists in this bundle, in
// any URL, or on the marketing site — the API guard refuses every
// write from a demo session, and that is the safety boundary.
// Defaults mirror the API demo bootstrap
// (apps/api/src/bootstrap/demo-admin-bootstrap.service.ts); override
// via NEXT_PUBLIC_MER_DEMO_ORG_ID / _EMAIL at build time when the
// operator changed MER_DEMO_ADMIN_* on the API.
export const DEMO_ORG_ID =
  process.env.NEXT_PUBLIC_MER_DEMO_ORG_ID ||
  "457d18c5-f962-5c77-b6c7-cc075302f3d8";
export const DEMO_EMAIL =
  process.env.NEXT_PUBLIC_MER_DEMO_EMAIL || "demo@mercms.shop";

export const isDemoEmail = (email: string): boolean =>
  email.trim().toLowerCase() === DEMO_EMAIL.toLowerCase();

/**
 * Reserved platform tenant scope: the platform operator account
 * (Dev Console / platform-admin console) lives there, not in any
 * customer organisation. Sign-in reaches it explicitly via
 * /login?org=platform; the API guard accepts platform.* routes
 * only from sessions in this scope.
 */
export const PLATFORM_ORG_ID = "platform";

export const isPlatformSession = (
  session: { orgId?: string } | null | undefined
): boolean => session?.orgId === PLATFORM_ORG_ID;

export const isDemoSession = (
  session: { orgId?: string; email?: string } | null | undefined
): boolean =>
  Boolean(session) &&
  (session?.orgId === DEMO_ORG_ID ||
    isDemoEmail(session?.email ?? ""));

const persistSession = (session: MerSession) => {
  if (typeof window !== "undefined") {
    window.sessionStorage.setItem("authUser", JSON.stringify(session));
  }
  // Mirror to the cookie read by middleware.ts (route guard).
  // Host-only (no Domain attribute): the session cookie must never
  // leak to the apex or sibling subdomains.
  Cookies.set("authUser", JSON.stringify(session), {
    expires: 1,
    path: "/",
    sameSite: "lax",
    secure:
      typeof window !== "undefined" &&
      window.location.protocol === "https:",
  });
};

export const clearPersistedSession = () => {
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("authUser");
  }
  Cookies.remove("authUser", { path: "/" });
};

const invalidCredentials = () =>
  new MerApiError(401, {
    code: "INVALID_CREDENTIALS",
    message: i18n.t("mer.auth.invalidCredentials"),
  });

const invalidMfaCode = () =>
  new MerApiError(401, {
    code: "MFA_CODE_INVALID",
    message: i18n.t("mer.auth.invalidMfaCode"),
  });

async function openSession(
  orgId: string,
  account: {
    id: string;
    email: string;
    displayName?: string;
    permissions?: string[];
  },
  loginProof: string
): Promise<MerSession> {
  const created: any = await merApi
    .post(`${accountsBase(orgId)}/${account.id}/sessions`, {
      deviceLabel: "MER Admin (web)",
      trustedDevice: false,
      loginProof,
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
  // The published demo account belongs to the demo organisation, not
  // the real one: route it there automatically so visitors who type
  // the demo credential on this screen actually get in (previously
  // every sign-in was checked against the single default org, so a
  // guest with no account there could never enter the admin).
  const orgId =
    input.orgId ||
    (isDemoEmail(input.email ?? "") ? DEMO_ORG_ID : getDeploymentOrgId());
  if (!orgId) {
    throw new MerApiError(500, {
      code: "MER_ORG_NOT_CONFIGURED",
      message:
        i18n.t("mer.auth.orgNotConfigured"),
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
          i18n.t("mer.auth.accountLocked"),
      });
    }
    // USR-09 failures are a uniform 401 by design; surface nothing more.
    throw invalidCredentials();
  }
  const account = verification?.account;
  if (!account) {
    throw invalidCredentials();
  }
  if (verification.mfaEnabled || verification.mfaRequired) {
    return {
      mfaRequired: true,
      orgId,
      accountId: account.id,
      email: account.email,
      loginProof: verification.loginProof,
    };
  }
  const session = await openSession(orgId, account, verification.loginProof);
  return { mfaRequired: false, session };
}

export async function verifyMfaAndOpenSession(input: {
  orgId: string;
  accountId: string;
  email: string;
  code: string;
  loginProof: string;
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
  const session = await openSession(
    input.orgId,
    {
      id: input.accountId,
      email: input.email,
      displayName: input.email,
    },
    input.loginProof
  );
  return session;
}

const orgNotConfigured = () =>
  new MerApiError(500, {
    code: "MER_ORG_NOT_CONFIGURED",
    message:
      i18n.t("mer.auth.orgNotConfigured"),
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
  const orgId = input.orgId || getDeploymentOrgId();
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
  const orgId = input.orgId || getDeploymentOrgId();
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
  const orgId = input.orgId || getDeploymentOrgId();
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


// In-flight demo entry, deduped: React StrictMode double-effects and
// impatient double-taps must not burn a one-time ticket twice.
let demoEntryInFlight: Promise<MerSession> | null = null;

async function requestDemoTicket(): Promise<string> {
  const data: any = await merApi
    .post(
      `${accountsBase(DEMO_ORG_ID)}/auth/demo-ticket`,
      {},
      // A 401/429 here is a demo-entry failure to show inline, not a
      // session expiry: never let the interceptor bounce the page.
      { merSkipAuthRedirect: true } as any
    )
    .then(r => r.data);
  if (typeof data?.ticket !== "string" || !data.ticket) {
    throw new MerApiError(502, {
      code: "DEMO_TICKET_MISSING",
      message: i18n.t("mer.auth.demoFailed"),
    });
  }
  return data.ticket;
}

async function exchangeDemoTicket(ticket: string): Promise<MerSession> {
  const data: any = await merApi
    .post(
      `${accountsBase(DEMO_ORG_ID)}/auth/demo-session`,
      { ticket, deviceLabel: "MER Admin demo (one-touch)" },
      { merSkipAuthRedirect: true } as any
    )
    .then(r => r.data);
  const account = data?.account;
  const issued = data?.session;
  if (!account?.id || !issued?.id || !issued?.apiToken) {
    throw new MerApiError(502, {
      code: "DEMO_SESSION_MISSING",
      message: i18n.t("mer.auth.demoFailed"),
    });
  }
  const session: MerSession = {
    sessionId: issued.id,
    accountId: account.id,
    orgId: DEMO_ORG_ID,
    email: account.email,
    displayName: account.displayName || account.email,
    token: issued.apiToken,
    permissions: Array.isArray(data?.effectivePermissions)
      ? data.effectivePermissions
      : account.permissions,
  };
  persistSession(session);
  return session;
}

/**
 * One-touch demo entry. With a ticket handed over from the marketing
 * site (URL fragment) it is exchanged directly; without one (the
 * login screen's own demo button, an expired-session return, an old
 * ?demo=1 link) a fresh ticket is minted and exchanged here. Either
 * way the visitor never sees or types a credential, and an expired
 * demo session is one tap away from a fresh one.
 */
/**
 * Safe post-login destination from ?next= (set by middleware when a
 * protected URL bounced to /login): internal absolute paths only,
 * never protocol-relative or backslash tricks that leave the admin.
 */
export function safeNextPath(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "/dashboard";
  }
  if (raw.includes("\\") || raw.startsWith("/login")) return "/dashboard";
  return raw;
}

export function enterDemo(ticket?: string): Promise<MerSession> {
  if (!demoEntryInFlight) {
    demoEntryInFlight = (async () =>
      exchangeDemoTicket(ticket || (await requestDemoTicket())))().finally(
      () => {
        demoEntryInFlight = null;
      }
    );
  }
  return demoEntryInFlight;
}

export async function logout(session: {
  orgId?: string;
  accountId?: string;
  sessionId?: string;
}): Promise<void> {
  try {
    if (session?.orgId && session?.accountId && session?.sessionId) {
      await merApi.delete(
        `${accountsBase(session.orgId)}/${encodeURIComponent(session.accountId)}/sessions/${encodeURIComponent(session.sessionId)}`
      );
    }
  } catch {
    // Best effort: the local session is cleared regardless.
  }
  clearPersistedSession();
}
