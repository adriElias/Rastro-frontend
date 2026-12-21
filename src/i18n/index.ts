import { createInstance, type i18n as I18nInstance } from "i18next";
import BrowserLanguageDetector from "i18next-browser-languagedetector";
import commonEn from "@/i18n/resources/en/common.json";
import homeEn from "@/i18n/resources/en/home.json";
import commonEs from "@/i18n/resources/es/common.json";
import homeEs from "@/i18n/resources/es/home.json";
import commonCa from "@/i18n/resources/ca/common.json";
import homeCa from "@/i18n/resources/ca/home.json";
import mapEn from "@/i18n/resources/en/map.json";
import mapEs from "@/i18n/resources/es/map.json";
import mapCa from "@/i18n/resources/ca/map.json";
import reportsEn from "@/i18n/resources/en/reports.json";
import reportsEs from "@/i18n/resources/es/reports.json";
import reportsCa from "@/i18n/resources/ca/reports.json";

export const SUPPORTED_LANGUAGES = ["en", "es", "ca"] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];
export const LANGUAGE_STORAGE_KEY = "i18nextLng";

const resources = {
  en: { common: commonEn, home: homeEn, map: mapEn, reports: reportsEn },
  es: { common: commonEs, home: homeEs, map: mapEs, reports: reportsEs },
  ca: { common: commonCa, home: homeCa, map: mapCa, reports: reportsCa },
} as const;

const languageStorageDetector = {
  name: "safeLocalStorage",
  lookup: ({ lookupLocalStorage }: { lookupLocalStorage?: string }) => {
    if (!lookupLocalStorage || typeof window === "undefined") return undefined;
    try {
      return window.localStorage.getItem(lookupLocalStorage) ?? undefined;
    } catch {
      return undefined;
    }
  },
  cacheUserLanguage: () => undefined,
};

const options = {
  fallbackLng: "en",
  supportedLngs: [...SUPPORTED_LANGUAGES],
  nonExplicitSupportedLngs: true,
  load: "languageOnly" as const,
  defaultNS: "common",
  ns: ["common", "home", "map", "reports"],
  resources,
  interpolation: { escapeValue: false },
  detection: {
    order: ["safeLocalStorage", "navigator"],
    lookupLocalStorage: LANGUAGE_STORAGE_KEY,
    caches: [],
    convertDetectedLanguage: (language: string) => language.split("-")[0].toLowerCase(),
  },
};

function updateDocumentLanguage(instance: I18nInstance) {
  if (typeof document !== "undefined") {
    document.documentElement.lang = instance.resolvedLanguage ?? "en";
  }
}

function configureInstance(instance: I18nInstance) {
  const detector = new BrowserLanguageDetector();
  detector.addDetector(languageStorageDetector);
  instance.use(detector);
  let initialized = false;
  instance.on("initialized", () => {
    initialized = true;
  });
  instance.on("languageChanged", (language) => {
    updateDocumentLanguage(instance);
    if (!initialized || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Language changes remain available even when browser storage is blocked.
    }
  });
  return instance;
}

export async function createI18nInstance() {
  const instance = configureInstance(createInstance());
  await instance.init(options);
  updateDocumentLanguage(instance);
  return instance;
}

export const i18n = configureInstance(createInstance());

export async function initializeI18n() {
  if (!i18n.isInitialized) await i18n.init(options);
  updateDocumentLanguage(i18n);
  return i18n;
}
