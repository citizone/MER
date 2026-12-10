import { profileError, resetProfileFlagChange } from "./reducer";

// MER: there is no profile-edit endpoint in the real API yet and no
// fake backend to simulate one, so this surfaces an honest error
// instead of pretending the edit saved.
export const editProfile = (user: any) => async (dispatch: any) => {
  void user;
  dispatch(
    profileError("Chỉnh sửa hồ sơ chưa có API thật — chưa thể lưu thay đổi.")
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
