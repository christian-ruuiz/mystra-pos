
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import Backend from "i18next-http-backend";
import { getLanguage } from "./helpers/LocalizationHelper";

const SUPPORTED_LANGUAGES = ["es", "en", "fr", "hi", "ja", "ko", "ar"];

const normalizeLanguage = (language) => {
  if (!language || typeof language !== "string") return "es";

  const normalized = language.toLowerCase().split("-")[0];

  return SUPPORTED_LANGUAGES.includes(normalized)
    ? normalized
    : "es";
};

const initialLanguage = normalizeLanguage(getLanguage());

i18n
  .use(Backend)
  .use(initReactI18next)
  .init({
    lng: initialLanguage,
    fallbackLng: "es",
    supportedLngs: SUPPORTED_LANGUAGES,

    load: "languageOnly",
    cleanCode: true,

    debug: import.meta.env.DEV,

    backend: {
      loadPath: "/locales/{{lng}}/translation.json",
    },

    interpolation: {
      escapeValue: false,
    },

    react: {
      useSuspense: false,
    },

    returnNull: false,
    returnEmptyString: false,
  })
  .then(() => {
    const language = normalizeLanguage(i18n.resolvedLanguage || i18n.language);

    document.documentElement.lang = language;
    document.documentElement.dir = i18n.dir(language);

    try {
      localStorage.setItem("language", language);
    } catch (error) {
      console.warn("No se pudo guardar el idioma.", error);
    }
  })
  .catch((error) => {
    console.error("Error inicializando las traducciones:", error);
  });

i18n.on("languageChanged", (language) => {
  const normalized = normalizeLanguage(language);

  document.documentElement.lang = normalized;
  document.documentElement.dir = i18n.dir(normalized);

  try {
    localStorage.setItem("language", normalized);
  } catch (error) {
    console.warn("No se pudo guardar el idioma.", error);
  }
});

export default i18n;
