import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export const THEME_STORAGE_KEY = "eplicant-theme";

export function parseThemePreference(value: string | null | undefined): ThemePreference {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}
export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}
export function applyTheme(preference: ThemePreference, systemDark = typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches): ResolvedTheme {
  const resolved = resolveTheme(preference, systemDark);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.toggle("dark", resolved === "dark");
    root.dataset.theme = resolved;
    root.dataset.themePreference = preference;
    root.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0b1622" : "#f2f7fb");
  }
  return resolved;
}
function storedPreference(): ThemePreference {
  try { return parseThemePreference(localStorage.getItem(THEME_STORAGE_KEY)); } catch { return "system"; }
}
interface ThemeContextValue { preference: ThemePreference; resolvedTheme: ResolvedTheme; setPreference: (p: ThemePreference) => void; }
const Ctx = createContext<ThemeContextValue>({ preference: "system", resolvedTheme: "light", setPreference: () => {} });
export const useThemePreference = () => useContext(Ctx);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(storedPreference);
  const [systemDark, setSystemDark] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const resolvedTheme = resolveTheme(preference, systemDark);
  useEffect(() => { applyTheme(preference, systemDark); }, [preference, systemDark]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    const onStorage = (e: StorageEvent) => { if (e.key === THEME_STORAGE_KEY) setPreferenceState(parseThemePreference(e.newValue)); };
    mq.addEventListener("change", onChange);
    window.addEventListener("storage", onStorage);
    return () => { mq.removeEventListener("change", onChange); window.removeEventListener("storage", onStorage); };
  }, []);
  const setPreference = useCallback((next: ThemePreference) => {
    setPreferenceState(next);
    try { localStorage.setItem(THEME_STORAGE_KEY, next); } catch { /* private mode */ }
    applyTheme(next);
  }, []);
  const value = useMemo(() => ({ preference, resolvedTheme, setPreference }), [preference, resolvedTheme, setPreference]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
