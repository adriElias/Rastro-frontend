import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { i18n, LANGUAGE_STORAGE_KEY } from "@/i18n";
import { LanguageSelector } from "@/components/layout/LanguageSelector";

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage("en");
  localStorage.clear();
});

describe("LanguageSelector", () => {
  it("exposes the three language names and marks the active language", async () => {
    await i18n.changeLanguage("es");
    render(<LanguageSelector />);

    const selector = screen.getByRole("combobox", { name: "Seleccionar idioma" });
    expect(selector).toHaveValue("es");
    expect(screen.getByRole("option", { name: "English" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Español" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Català" })).toBeInTheDocument();
    expect(selector).toHaveClass("focus-visible:ring-2");
    expect(selector.tabIndex).toBe(0);
  });

  it.each([
    ["en", "English"],
    ["es", "Español"],
    ["ca", "Català"],
  ])("switches to %s immediately and persists it", async (language, label) => {
    render(<LanguageSelector />);
    const selector = screen.getByRole("combobox", { name: "Select language" });

    fireEvent.change(selector, { target: { value: language } });

    expect(i18n.resolvedLanguage).toBe(language);
    expect(selector).toHaveValue(language);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe(language);
    expect(document.documentElement.lang).toBe(language);
    expect(screen.getByRole("option", { name: label })).toBeInTheDocument();
  });

  it("restores the selected language when a fresh instance initializes", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "ca");
    render(<LanguageSelector />);

    const restored = await (await import("@/i18n")).createI18nInstance();

    expect(restored.resolvedLanguage).toBe("ca");
  });
});
