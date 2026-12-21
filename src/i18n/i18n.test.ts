import { afterEach, describe, expect, it, vi } from "vitest";
import { createI18nInstance, LANGUAGE_STORAGE_KEY, SUPPORTED_LANGUAGES } from "@/i18n";

function setBrowserLanguages(languages: string[]) {
  Object.defineProperty(navigator, "languages", { configurable: true, value: languages });
  Object.defineProperty(navigator, "language", { configurable: true, value: languages[0] ?? "" });
}

describe("i18n language detection and persistence", () => {
  afterEach(() => {
    localStorage.clear();
    setBrowserLanguages(["en-US"]);
    document.documentElement.lang = "en";
    vi.restoreAllMocks();
  });

  it.each([
    ["en", "en"],
    ["es", "es"],
    ["ca", "ca"],
    ["es-ES", "es"],
    ["es-BO", "es"],
    ["en-GB", "en"],
    ["ca-ES", "ca"],
  ])("supports %s as %s", async (browserLanguage, expected) => {
    setBrowserLanguages([browserLanguage]);

    const instance = await createI18nInstance();

    expect(instance.language).toBe(expected);
    expect(document.documentElement.lang).toBe(expected);
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
    expect(instance.t("home:title")).toBe(
      expected === "en" ? "Find your way home" : expected === "es" ? "Encuentra el camino a casa" : "Troba el camí cap a casa",
    );
  });

  it("uses the first supported language from browser preferences", async () => {
    setBrowserLanguages(["fr-FR", "ca-ES", "es-BO"]);

    const instance = await createI18nInstance();

    expect(instance.language).toBe("ca");
  });

  it("falls back to English when browser languages are unsupported", async () => {
    setBrowserLanguages(["fr-FR", "de-DE"]);

    const instance = await createI18nInstance();

    expect(instance.language).toBe("en");
  });

  it("prefers a valid manually selected language over browser preferences", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "es");
    setBrowserLanguages(["ca-ES"]);

    const instance = await createI18nInstance();

    expect(instance.language).toBe("es");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("es");
  });

  it("persists a manual selection and restores it after reinitialization", async () => {
    setBrowserLanguages(["en-US"]);
    const firstInstance = await createI18nInstance();

    await firstInstance.changeLanguage("ca");
    const restoredInstance = await createI18nInstance();

    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("ca");
    expect(restoredInstance.language).toBe("ca");
  });

  it("ignores an unsupported stored preference and detects the browser language", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "fr");
    setBrowserLanguages(["es-ES"]);

    const instance = await createI18nInstance();

    expect(instance.language).toBe("es");
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("fr");
  });

  it("initializes safely when localStorage is unavailable", async () => {
    setBrowserLanguages(["ca-ES"]);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("Storage is unavailable", "SecurityError");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Storage is unavailable", "SecurityError");
    });

    const instance = await createI18nInstance();
    expect(instance.language).toBe("ca");
    await instance.changeLanguage("es");

    expect(instance.language).toBe("es");
    expect(document.documentElement.lang).toBe("es");
  });

  it("exposes exactly the approved languages", () => {
    expect(SUPPORTED_LANGUAGES).toEqual(["en", "es", "ca"]);
  });
});
