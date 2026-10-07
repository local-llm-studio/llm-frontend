// UI language: English by default and as fallback. Never auto-detected from the OS or
// browser; the saved setting (ui.language) is applied once settings load.
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import lo from "./locales/lo.json";
import th from "./locales/th.json";

export const LANGUAGES = ["en", "lo", "th"] as const;

void i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, lo: { translation: lo }, th: { translation: th } },
  lng: "en",
  fallbackLng: "en",
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
});

i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng;
});

export default i18n;
