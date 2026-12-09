import { createSlice } from "@reduxjs/toolkit";

export const initialState = {
  user: {},
  error: "", // for error message
  loading: false,
  isUserLogout: false,
  errorMsg: false, // for error
  // MER (FE-04): set when the account requires a TOTP MFA step before the
  // session can be opened. Carries { orgId, accountId, email } plus, for a
  // first-login owner/admin, enrolmentRequired and the one-time enrolment
  // material ({ secret, otpauthUrl }) fetched right after login.
  mfaRequired: false,
  mfa: null as null | {
    orgId: string;
    accountId: string;
    email: string;
    enrolmentRequired?: boolean;
    enrolment?: { secret: string; otpauthUrl: string } | null;
  },
};

const loginSlice = createSlice({
  name: "login",
  initialState,
  reducers: {
    apiError(state, action) {
      state.error = action.payload.data;
      state.loading = true;
      state.isUserLogout = false;
      state.errorMsg = true;
    },
    loginSuccess(state, action) {
      state.user = action.payload;
      state.loading = false;
      state.errorMsg = false;
      state.mfaRequired = false;
      state.mfa = null;
    },
    mfaChallengeRequired(state, action) {
      state.mfaRequired = true;
      state.mfa = action.payload;
      state.loading = false;
      state.errorMsg = false;
      state.error = "";
    },
    logoutUserSuccess(state, action) {
      state.isUserLogout = true;
    },
    reset_login_flag(state) {
      state.error = "";
      state.loading = false;
      state.errorMsg = false;
      state.mfaRequired = false;
      state.mfa = null;
    },
  },
});

export const {
  apiError,
  loginSuccess,
  logoutUserSuccess,
  reset_login_flag,
  mfaChallengeRequired,
} = loginSlice.actions;

export default loginSlice.reducer;
