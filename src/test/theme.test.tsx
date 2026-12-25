import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, } from "vitest";
import { ThemeMenu } from "@/components/ThemeMenu";
import { parseThemePreference, resolveTheme, ThemeProvider, THEME_STORAGE_KEY } from "@/lib/theme";

function mockSystem(dark: boolean) {
  const listeners = new Set<(e: MediaQueryListEvent) => void>();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: dark, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {},
      addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
      dispatchEvent: () => true,
    }),
  });
  return listeners;
}

describe("dark mode", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = "";
    document.head.innerHTML = '<meta name="theme-color" content="#f2f7fb">';
    mockSystem(false);
  });

  it("parses and resolves preferences", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("junk")).toBe("system");
    expect(parseThemePreference(null)).toBe("system");
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("menu shows Light/Dark/System with check, persists and applies dark", async () => {
    render(<ThemeProvider><ThemeMenu /></ThemeProvider>);
    const trigger = screen.getByRole("button", { name: /Theme:/ });
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(await screen.findByRole("menuitemradio", { name: /Light/ })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: /System/ })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("menuitemradio", { name: /Dark/ }));
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe("dark");
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute("content", "#0b1622");
  });

  it("system preference follows prefers-color-scheme", () => {
    mockSystem(true);
    render(<ThemeProvider><ThemeMenu /></ThemeProvider>);
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(screen.getByRole("button", { name: /Theme: system/ })).toBeInTheDocument();
  });

  it("stored light wins over dark system", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "light");
    mockSystem(true);
    render(<ThemeProvider><ThemeMenu /></ThemeProvider>);
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("index.html sets theme before paint (no FOUC)", () => {
    const html = readFileSync("index.html", "utf8");
    expect(html).toContain("eplicant-theme");
    expect(html).toContain("prefers-color-scheme: dark");
    expect(html.indexOf("eplicant-theme")).toBeLessThan(html.indexOf("/src/main.tsx"));
    expect(html).toContain("html.dark{background:#0b1622");
  });

  it("dark filled-button tokens are deep blue with white text; homepage cache bumped", () => {
    const css = readFileSync("src/index.css", "utf8");
    const dark = css.split(".dark {")[1];
    expect(dark).toContain("--primary-button: 207 85% 42%");
    expect(dark).toContain("--primary-button-foreground: 0 0% 100%");
    const mw = readFileSync("functions/_middleware.js", "utf8");
    expect(mw).toContain("v19-canonical-live-count-2026-12-25");
    expect(mw).toContain('path === "/"');
  });

  it("pre-paint link colour cannot override filled primary buttons in dark", () => {
    const html = readFileSync("index.html", "utf8");
    // Bare `html.dark a` (specificity 0,1,2) beats the single-class
    // text-primary-button-foreground utility: pale blue on deep blue.
    expect(html).not.toContain("html.dark a{");
    expect(html).toContain("html.dark a:not([class]){color:#7cc0f5}");
    const css = readFileSync("src/index.css", "utf8");
    expect(css).toContain(".dark .bg-primary-button");
    expect(css).toMatch(/\.dark \.bg-primary-button,[\s\S]*?color: #fff;/);
    // White on the dark filled-button blue (#1074c6) clears WCAG AA.
    const lum = (hex: string) => {
      const c = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (lum("ffffff") + 0.05) / (lum("1074c6") + 0.05);
    expect(ratio).toBeGreaterThan(4.5);
  });

  it("dark palette defines semantic tokens", () => {
    const css = readFileSync("src/index.css", "utf8");
    expect(css).toContain(".dark {");
    expect(css).toContain("color-scheme: dark");
    for (const token of ["--background", "--card", "--popover", "--muted", "--border", "--ink", "--blue-50", "--orange-50"]) {
      expect(css.split(".dark {")[1]).toContain(token);
    }
  });
});
