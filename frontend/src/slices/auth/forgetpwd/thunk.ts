import { userForgetPasswordSuccess, userForgetPasswordError } from "./reducer";
import { requestPasswordReset } from "../../../lib/mer/auth";

// MER: forgot-password goes through the real user-accounts API
// (src/lib/mer/auth.ts), which answers uniformly whether or not the
// email belongs to an account. There is no fake backend.
export const userForgetPassword =
  (user: any, history: any) => async (dispatch: any) => {
    try {
      await requestPasswordReset({ email: user.email, orgId: user.orgId });
      dispatch(
        userForgetPasswordSuccess(
          "Reset link are sended to your mailbox, check there first"
        )
      );
    } catch (forgetError: any) {
      dispatch(userForgetPasswordError(forgetError?.message || forgetError));
    }
  };
