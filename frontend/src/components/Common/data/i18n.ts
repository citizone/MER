import i18n from "i18next";
import detector from "i18next-browser-languagedetector";
import { initReactI18next } from "react-i18next";

import translationVI from "@common/locales/vi.json";
import translationENG from "@common/locales/en.json";

// MER admin ships exactly two languages: Vietnamese (default) and
// English. All other template locales were removed; a stored
// I18N_LANGUAGE from an older build migrates to Vietnamese.
//
// Display strings live ONLY in the two locale files next to this
// module (en.json = English source, vi.json = Vietnamese). MER keys
// are namespaced literal keys — t("mer.dashboard.title") — which is
// why keySeparator stays false: the dots are part of the key, not a
// nested-object path. The 210 template keys keep working unchanged.
//
// This module is imported once from ClientProviders (root layout) so
// every MER screen can useTranslation() and re-renders on
// languageChanged, including auth/error surfaces outside the shell.
const resources = {
  vi: {
    translation: translationVI,
  },
  en: {
    translation: translationENG,
  },
};

export const SUPPORTED_LANGUAGES = ["vi", "en"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const LANGUAGE_STORAGE_KEY = "I18N_LANGUAGE";

// Determine initial language setting only in browser
let language = "vi";
if (typeof window !== "undefined") {
  const storedLang = localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (storedLang === "vi" || storedLang === "en") {
    language = storedLang;
  } else {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  }
}

if (!i18n.isInitialized) {
  i18n
    .use(detector)
    .use(initReactI18next) // passes i18n down to react-i18next
    .init({
      resources,
      lng: language,
      fallbackLng: "vi",
      supportedLngs: [...SUPPORTED_LANGUAGES],
      load: "languageOnly",

      keySeparator: false, // MER keys are literal: t("mer.dashboard.title")

      interpolation: {
        escapeValue: false, // react already safes from xss
      },

      react: {
        // Resources are bundled inline; never suspend a screen
        // waiting for a language pack that is already here.
        useSuspense: false,
        // Re-render every useTranslation()/withTranslation() screen
        // when the language switches.
        bindI18n: "languageChanged",
      },
    });

  // Persist the choice and keep <html lang> truthful, whoever
  // triggered the switch (LanguageDropdown, profile settings, …).
  i18n.on("languageChanged", (lng: string) => {
    const next: SupportedLanguage = lng.startsWith("en") ? "en" : "vi";
    if (typeof window !== "undefined") {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
      document.cookie = `${LANGUAGE_STORAGE_KEY}=${next}; path=/; max-age=31536000; samesite=lax`;
      document.documentElement.lang = next;
      // The server-rendered <title> follows the persisted language at
      // load; keep it in sync on an in-session switch too. Only the
      // stock app title is rewritten — a tenant branding title
      // (BrandingProvider) is language-neutral and stays untouched.
      const titles = [translationVI, translationENG].map(
        locale => (locale as Record<string, string>)["mer.app.title"]
      );
      if (titles.includes(document.title)) {
        document.title =
          (next === "en" ? translationENG : translationVI)[
            "mer.app.title" as keyof typeof translationVI
          ] ?? document.title;
      }
    }
  });
  if (typeof window !== "undefined") {
    document.documentElement.lang = language;
    document.cookie = `${LANGUAGE_STORAGE_KEY}=${language}; path=/; max-age=31536000; samesite=lax`;
  }
}

/** Switch language (persisted via the languageChanged listener). */
export function changeLanguage(lng: SupportedLanguage): void {
  void i18n.changeLanguage(lng);
}

/** Current UI language, narrowed to the two shipped locales. */
export function currentLanguage(): SupportedLanguage {
  return i18n.language?.startsWith("en") ? "en" : "vi";
}

export default i18n;
