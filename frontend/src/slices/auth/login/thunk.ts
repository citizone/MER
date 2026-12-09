//Include Both Helper File with needed methods
import { getFirebaseBackend } from "../../../helpers/firebase_helper";
import { postJwtLogin } from "../../../helpers/fakebackend_helper";
import {
  login as merLogin,
  enrollMfa,
  verifyMfaAndOpenSession,
  verifyMfaEnrollmentAndOpenSession,
  logout as merLogout,
} from "../../../lib/mer/auth";
import { USE_MOCK } from "../../../lib/mer/api";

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
    (typeof error === "string" ? error : "Đăng nhập thất bại. Thử lại sau."),
});

export const loginUser = (user: any, router: any) => async (dispatch: any) => {
  try {
    // Determine authentication method
    const defaultAuth =
      process.env.NEXT_PUBLIC_DEFAULT_AUTH ||
      process.env.NEXT_PUBLIC_DEFAULTAUTH;
    if (defaultAuth === "firebase") {
      const fireBaseBackend: any = getFirebaseBackend();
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

    if (USE_MOCK) {
      // Template demo mode (NEXT_PUBLIC_USE_MOCK=true): legacy fake backend.
      const data: any = await postJwtLogin({
        email: user.email,
        password: user.password,
      });
      if (data) {
        Cookies.set("authUser", JSON.stringify(data), { expires: 1 });
        dispatch(loginSuccess(data));
        router.push("/dashboard");
      }
      return;
    }

    // MER real API flow (FE-04 + USR-09): verify credentials server-side
    // → MFA step (enrolment on first login, challenge afterwards) → open
    // session (src/lib/mer/auth.ts).
    const result = await merLogin({
      email: user.email,
      password: user.password,
      orgId: user.orgId,
    });
    if (result.mfaRequired) {
      if (result.enrolmentRequired) {
        // First login of an MFA role: fetch the enrolment material now
        // so the MFA step can show the secret / otpauth URL immediately.
        const enrolment = await enrollMfa(result.orgId, result.accountId);
        dispatch(
          mfaChallengeRequired({
            orgId: result.orgId,
            accountId: result.accountId,
            email: result.email,
            enrolmentRequired: true,
            enrolment,
          })
        );
        return;
      }
      dispatch(
        mfaChallengeRequired({
          orgId: result.orgId,
          accountId: result.accountId,
          email: result.email,
          enrolmentRequired: false,
        })
      );
      return;
    }
    dispatch(loginSuccess(result.session));
    router.push("/dashboard");
  } catch (error) {
    dispatch(apiError(toErrorPayload(error)));
  }
};

// Second login step (FE-04): submit the TOTP code, then open the
// session. On a first-login enrolment the same code confirms the
// enrolment instead of answering a challenge.
export const verifyMfa =
  (code: string, router: any) =>
  async (dispatch: any, getState: any) => {
    try {
      const loginState = getState().Login ?? getState().login ?? {};
      const mfa = loginState.mfa;
      if (!mfa) {
        dispatch(
          apiError({ data: "Phiên xác thực đã hết hạn. Đăng nhập lại." })
        );
        return;
      }
      const session = mfa.enrolmentRequired
        ? await verifyMfaEnrollmentAndOpenSession({
            orgId: mfa.orgId,
            accountId: mfa.accountId,
            email: mfa.email,
            code,
          })
        : await verifyMfaAndOpenSession({
            orgId: mfa.orgId,
            accountId: mfa.accountId,
            email: mfa.email,
            code,
          });
      dispatch(loginSuccess(session));
      router.push("/dashboard");
    } catch (error) {
      dispatch(apiError(toErrorPayload(error)));
    }
  };

export const logoutUser = () => async (dispatch: any, getState: any) => {
  try {
    const loginState = getState().Login ?? getState().login ?? {};
    const session = loginState.user ?? {};
    if (!USE_MOCK) {
      await merLogout(session);
    } else {
      Cookies.remove("authUser");
    }
    let fireBaseBackend: any = getFirebaseBackend();
    if (process.env.NEXT_PUBLIC_DEFAULTAUTH === "firebase") {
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
        const fireBaseBackend: any = getFirebaseBackend();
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
