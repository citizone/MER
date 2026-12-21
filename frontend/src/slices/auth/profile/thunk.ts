import i18n from "../../../components/Common/data/i18n";
import { profileError, resetProfileFlagChange } from "./reducer";

// MER: there is no profile-edit endpoint in the real API yet and no
// fake backend to simulate one, so this surfaces an honest error
// instead of pretending the edit saved.
export const editProfile = (user: any) => async (dispatch: any) => {
  void user;
  dispatch(
    profileError(i18n.t("mer.auth.profileEditUnavailable"))
  );
};

export const resetProfileFlag = () => {
  try {
    const response = resetProfileFlagChange();
    return response;
  } catch (error) {
    return error;
  }
};
