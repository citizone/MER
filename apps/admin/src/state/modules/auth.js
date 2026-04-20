function parseStoredJson(value) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function readStoredAuthUser() {
  if (typeof window === "undefined") {
    return null;
  }

  const sessionUser = parseStoredJson(window.sessionStorage.getItem("authUser"));
  if (sessionUser) {
    return sessionUser;
  }

  return parseStoredJson(window.localStorage.getItem("user"));
}

function clearAuthStorage() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem("jwt");
  window.localStorage.removeItem("refreshToken");
  window.localStorage.removeItem("user");
  window.localStorage.removeItem("userdata");
  window.localStorage.removeItem("userid");
  window.sessionStorage.removeItem("authUser");
}

export const state = {
  currentUser: readStoredAuthUser(),
};

export const mutations = {
  SET_CURRENT_USER(state, newValue) {
    state.currentUser = newValue || null;

    if (typeof window === "undefined") {
      return;
    }

    if (newValue) {
      window.sessionStorage.setItem("authUser", JSON.stringify(newValue));
      return;
    }

    window.sessionStorage.removeItem("authUser");
  },
};

export const getters = {
  loggedIn(state) {
    return !!state.currentUser;
  },
};

export const actions = {
  init({ dispatch }) {
    dispatch("validate");
  },

  logIn() {
    return Promise.reject(new Error("Use MER admin login API flow from /login page."));
  },

  logOut({ commit }) {
    clearAuthStorage();
    commit("SET_CURRENT_USER", null);

    return Promise.resolve(true);
  },

  register() {
    return Promise.reject(new Error("Registration is disabled for MER admin workspace."));
  },

  resetPassword() {
    return Promise.reject(new Error("Reset password should be handled by MER API workflow."));
  },

  validate({ commit }) {
    const user = readStoredAuthUser();
    commit("SET_CURRENT_USER", user);

    return Promise.resolve(user);
  },
};
