import { registerAccount } from "../../../lib/mer/auth";

// action
import {
  registerUserSuccessful,
  registerUserFailed,
  resetRegisterFlagChange,
} from "./reducer";

// MER: registration goes through the real user-accounts API
// (src/lib/mer/auth.ts); the account starts pending activation.
// There is no fake backend.
export const registerUser = (user: any) => async (dispatch: any) => {
  try {
    const data = await registerAccount({
      displayName: user.displayName || user.username || user.email,
      email: user.email,
      password: user.password,
      orgId: user.orgId,
    });
    dispatch(registerUserSuccessful(data as any));
  } catch (error: any) {
    dispatch(registerUserFailed(error?.message || error));
  }
};

export const resetRegisterFlag = () => {
  try {
    const response = resetRegisterFlagChange();
    return response;
  } catch (error) {
    return error;
  }
};
