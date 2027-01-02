import i18n from "../../../components/Common/data/i18n";
// MER-017: the Firebase helper (firebase/compat) is only used when
// NEXT_PUBLIC_DEFAULTAUTH=firebase, which MER never sets — load it
// lazily inside those branches instead of shipping it in the login
// chunk. Behaviour in firebase mode is unchanged.
const loadFirebaseBackend = async (): Promise<any> => {
  const { getFirebaseBackend } = await import(
    "../../../helpers/firebase_helper"
  );
  return getFirebaseBackend();
};
import {
  login as merLogin,
  safeNextPath,
  verifyMfaAndOpenSession,
  logout as merLogout,
  isPlatformSession,
} from "../../../lib/mer/auth";

import Cookies from "js-cookie";

import {
  loginSuccess,
  logoutUserSuccess,
  apiError,
  reset_login_flag,
  mfaChallengeRequired,
} from "./reducer";

const toErrorPayload = (error: any) => ({
  data:
    error?.message ||
    (typeof error === "string" ? error : i18n.t("mer.auth.loginFailed")),
});

export const loginUser = (user: any, router: any) => async (dispatch: any) => {
  try {
    // Determine authentication method
    const defaultAuth =
      process.env.NEXT_PUBLIC_DEFAULT_AUTH ||
      process.env.NEXT_PUBLIC_DEFAULTAUTH;
    if (defaultAuth === "firebase") {
      const fireBaseBackend: any = await loadFirebaseBackend();
      const response = await fireBaseBackend.loginUser(
        user.email,
        user.password
      );
      if (response) {
        Cookies.set("authUser", JSON.stringify(response), { expires: 1 });
        dispatch(loginSuccess(response));
        router.push("/dashboard");
      }
      return;
    }

    // MER real API flow (FE-04 + USR-09): verify credentials server-side
    // → TOTP challenge only if the account voluntarily enabled MFA →
    // open session (src/lib/mer/auth.ts).
    const result = await merLogin({
      email: user.email,
      password: user.password,
      orgId: user.orgId,
    });
    if (result.mfaRequired) {
      dispatch(
        mfaChallengeRequired({
          orgId: result.orgId,
          accountId: result.accountId,
          email: result.email,
          loginProof: result.loginProof,
        })
      );
      return;
    }
    dispatch(loginSuccess(result.session));
    const next =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("next")
        : null;
    // Platform operator sessions land on the Dev Console: the
    // tenant dashboard queries an organisation they do not belong to.
    router.push(
      next
        ? safeNextPath(next)
        : isPlatformSession(result.session)
          ? "/dev-console"
          : safeNextPath(null)
    );
  } catch (error) {
    dispatch(apiError(toErrorPayload(error)));
  }
};

// Second login step (FE-04): submit the TOTP code, then open the
// session. Only reached by accounts that voluntarily enabled MFA.
export const verifyMfa =
  (code: string, router: any) => async (dispatch: any, getState: any) => {
    try {
      const loginState = getState().Login ?? getState().login ?? {};
      const mfa = loginState.mfa;
      if (!mfa) {
        dispatch(
          apiError({ data: i18n.t("mer.auth.sessionExpired") })
        );
        return;
      }
      const session = await verifyMfaAndOpenSession({
        orgId: mfa.orgId,
        accountId: mfa.accountId,
        email: mfa.email,
        code,
        loginProof: mfa.loginProof,
      });
      dispatch(loginSuccess(session));
      router.push(isPlatformSession(session) ? "/dev-console" : "/dashboard");
    } catch (error) {
      dispatch(apiError(toErrorPayload(error)));
    }
  };

export const logoutUser = () => async (dispatch: any, getState: any) => {
  try {
    const loginState = getState().Login ?? getState().login ?? {};
    const session = loginState.user ?? {};
    await merLogout(session);
    if (process.env.NEXT_PUBLIC_DEFAULTAUTH === "firebase") {
      const fireBaseBackend: any = await loadFirebaseBackend();
      const response = fireBaseBackend.logout;
      dispatch(logoutUserSuccess(response));
    } else {
      dispatch(logoutUserSuccess(true));
    }
  } catch (error) {
    dispatch(apiError(toErrorPayload(error)));
  }
};

export const socialLogin =
  (type: any, history: any) => async (dispatch: any) => {
    try {
      let response;

      if (process.env.NEXT_PUBLIC_DEFAULTAUTH === "firebase") {
        const fireBaseBackend: any = await loadFirebaseBackend();
        response = fireBaseBackend.socialLoginUser(type);
      }

      const socialData = await response;
      if (socialData) {
        Cookies.set("authUser", JSON.stringify(socialData), { expires: 1 });
        dispatch(loginSuccess(socialData));
        history("/dashboard");
      }
    } catch (error) {
      dispatch(apiError(toErrorPayload(error)));
    }
  };

export const resetLoginFlag = () => async (dispatch: any) => {
  try {
    const response = dispatch(reset_login_flag());
    return response;
  } catch (error) {
    dispatch(apiError(toErrorPayload(error)));
  }
};
