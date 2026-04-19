import { createApp } from "vue";
import App from "./App.vue";
import router from "./router";
import AOS from "aos";
import "aos/dist/aos.css";
import i18n from "./i18n.js";
import store from "./state/store.js";
import { TEMP_DEV_USER, TEMP_DISABLE_AUTH } from "./config/temp-auth.js";

import VueSweetalert2 from "vue-sweetalert2";
import "sweetalert2/dist/sweetalert2.min.css";

import BootstrapVueNext from "bootstrap-vue-next";
import vClickOutside from "click-outside-vue3";
import VueApexCharts from "vue3-apexcharts";
import { vMaska } from "maska";

import VueFeather from "vue-feather";

import "@senci/ui-admin-main/assets/scss/config/modern/app.scss";
import "@senci/ui-admin-main/assets/scss/mermaid.min.css";
import "bootstrap/dist/js/bootstrap.bundle";

const shouldUseFakeBackend =
  import.meta.env.DEV && import.meta.env.VITE_ENABLE_FAKE_BACKEND === "true";

// Firebase authentication
// import { initFirebaseBackend } from './authUtils.js';

// const firebaseConfig = {
//     apiKey: import.meta.env.VITE_APP_APIKEY,
//     authDomain: import.meta.env.VITE_APP_AUTHDOMAIN,
//     databaseURL: import.meta.env.VITE_APP_VUE_APP_DATABASEURL,
//     projectId: import.meta.env.VITE_APP_PROJECTId,
//     storageBucket: import.meta.env.VITE_APP_STORAGEBUCKET,
//     messagingSenderId: import.meta.env.VITE_APP_MEASUREMENTID
// };

// initFirebaseBackend(firebaseConfig);

function parseStoredUser() {
  try {
    return JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    return null;
  }
}

if (TEMP_DISABLE_AUTH) {
  const currentUser = parseStoredUser() || TEMP_DEV_USER;

  localStorage.setItem("jwt", localStorage.getItem("jwt") || "temp-local-dev-token");
  localStorage.setItem("user", JSON.stringify(currentUser));
  localStorage.setItem("userdata", JSON.stringify(currentUser));
  localStorage.setItem("userid", String(currentUser.id || TEMP_DEV_USER.id));
  sessionStorage.setItem("authUser", JSON.stringify(currentUser));
  store.commit("auth/SET_CURRENT_USER", currentUser);
}

AOS.init({
  easing: "ease-out-back",
  duration: 1000,
});

async function bootstrap() {
  if (shouldUseFakeBackend) {
    const { configureFakeBackend } = await import("./helpers/fake-backend.js");
    configureFakeBackend();
  }

  createApp(App)
    .use(store)
    .use(router)
    .use(VueApexCharts)
    .use(BootstrapVueNext)
    .component(VueFeather.type, VueFeather)
    .directive("maska", vMaska)
    .use(i18n)
    .use(VueSweetalert2)
    .use(vClickOutside)
    .mount("#app");
}

bootstrap();
