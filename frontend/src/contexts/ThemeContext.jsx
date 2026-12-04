
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

const ThemeContext = createContext(null);

const THEME_STORAGE_KEY = "theme";

const getInitialTheme = () => {
  if (typeof window === "undefined") return "dark";

  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

    // Compatibilidad con instalaciones anteriores.
    if (savedTheme === "black") return "dark";

    return savedTheme === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};

const applyTheme = (theme) => {
  if (typeof document === "undefined") return;

  const normalizedTheme = theme === "light" ? "light" : "dark";
  const root = document.documentElement;

  root.setAttribute("data-theme", normalizedTheme);
  root.setAttribute("data-color-mode", normalizedTheme);
  root.style.colorScheme = normalizedTheme;

  root.classList.remove("light", "dark", "black");
  root.classList.add(normalizedTheme);

  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalizedTheme);
  } catch (error) {
    console.warn("No se pudo guardar el tema.", error);
  }
};

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);

  const setTheme = useCallback((newTheme) => {
    const normalizedTheme = newTheme === "light" ? "light" : "dark";
    setThemeState(normalizedTheme);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((currentTheme) =>
      currentTheme === "dark" ? "light" : "dark"
    );
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      isDark: theme === "dark",
    }),
    [theme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error("useTheme debe utilizarse dentro de ThemeProvider.");
  }

  return context;
}
