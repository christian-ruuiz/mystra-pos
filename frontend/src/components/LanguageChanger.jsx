
import React, { useEffect, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { getLanguage, setLanguage } from "../helpers/LocalizationHelper";
import { LANGUAGES } from "../config/languages";
import { useTheme } from "../contexts/ThemeContext";

const DEFAULT_LANGUAGE = "es";

const getValidLanguage = (language) => {
  const normalized = String(language || "")
    .toLowerCase()
    .split("-")[0];

  return LANGUAGES.some((item) => item.code === normalized)
    ? normalized
    : DEFAULT_LANGUAGE;
};

export default function LanguageChanger({ className = "" }) {
  const { i18n } = useTranslation();
  const { theme } = useTheme();

  const currentLanguage = getValidLanguage(
    i18n.resolvedLanguage || i18n.language || getLanguage()
  );

  const options = useMemo(() => LANGUAGES, []);

  const changeLanguage = async (nextLanguage) => {
    const language = getValidLanguage(nextLanguage);

    try {
      await i18n.changeLanguage(language);
      setLanguage(language);

      document.documentElement.lang = language;
      document.documentElement.dir = i18n.dir(language);
    } catch (error) {
      console.error("No se pudo cambiar el idioma:", error);
    }
  };

  useEffect(() => {
    document.documentElement.lang = currentLanguage;
    document.documentElement.dir = i18n.dir(currentLanguage);
  }, [currentLanguage, i18n]);

  return (
    <select
      aria-label="Seleccionar idioma"
      value={currentLanguage}
      onChange={(event) => changeLanguage(event.target.value)}
      className={[
        "rounded-full border px-3 py-2 text-sm outline-none transition",
        "focus:ring-2 focus:ring-white/10",
        theme === "light"
          ? "border-black/10 bg-white text-black"
          : "border-white/10 bg-white/[0.05] text-white",
        className,
      ].filter(Boolean).join(" ")}
    >
      {options.map((language) => (
        <option
          key={language.code}
          value={language.code}
          className="bg-neutral-950 text-white"
        >
          {language.title}
        </option>
      ))}
    </select>
  );
}
