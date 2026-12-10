import i18n from "i18next";
import detector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

import translationVI from "@common/locales/vi.json";
import translationENG from "@common/locales/en.json";

// MER admin ships exactly two languages: Vietnamese (default) and
// English. All other template locales were removed; a stored
// I18N_LANGUAGE from an older build migrates to Vietnamese.
const resources = {
  vi: {
    translation: translationVI,
  },
  en: {
    translation: translationENG,
  },
};

export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;

// Determine initial language setting only in browser
let language = "vi";
if (typeof window !== "undefined") {
  const storedLang = localStorage.getItem("I18N_LANGUAGE");
  if (storedLang === "vi" || storedLang === "en") {
    language = storedLang;
  } else {
    localStorage.setItem("I18N_LANGUAGE", language);
  }
}
i18n
  .use(detector)
  .use(initReactI18next) // passes i18n down to react-i18next
  .init({
    resources,
    lng: language,
    fallbackLng: "vi",

    keySeparator: false, // we do not use keys in form messages.welcome

    interpolation: {
      escapeValue: false, // react already safes from xss
    },
  });

export default i18n;
