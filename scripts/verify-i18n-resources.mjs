import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const locales = ["en", "es", "ca"];
const pluralSuffix = /_(zero|one|two|few|many|other)$/;
const interpolationPattern = /{{\s*(-?\s*[\w.]+)(?:\s*,\s*[^{}]+)?\s*}}/g;

function flatten(value, prefix = "", result = {}) {
  for (const [key, child] of Object.entries(value)) {
    const fullKey = prefix ? `${prefix}.${key}` : key;
    if (typeof child === "string") result[fullKey] = child;
    else if (child && typeof child === "object" && !Array.isArray(child)) flatten(child, fullKey, result);
  }
  return result;
}

function pluralBase(key) {
  const parts = key.split(".");
  const last = parts.pop();
  const base = last.replace(pluralSuffix, "");
  return { key: [...parts, base].join("."), category: base === last ? null : last.slice(base.length + 1) };
}

function interpolationVariables(text) {
  return [...text.matchAll(interpolationPattern)].map((match) => match[1].trim().replace(/^-/u, "")).sort();
}

function logicalResources(resource) {
  const flattened = flatten(resource);
  const values = new Map();
  const plurals = new Map();
  const pluralVariables = new Map();
  for (const [key, text] of Object.entries(flattened)) {
    const { key: base, category } = pluralBase(key);
    const variables = interpolationVariables(text);
    const existing = values.get(base) ?? new Set();
    variables.forEach((variable) => existing.add(variable));
    values.set(base, existing);
    if (category) {
      const forms = plurals.get(base) ?? new Set();
      forms.add(category);
      plurals.set(base, forms);
      const translations = pluralVariables.get(base) ?? new Map();
      translations.set(category, variables);
      pluralVariables.set(base, translations);
    }
  }
  return { values, plurals, pluralVariables };
}

export function findResourceIssues(resources) {
  const issues = [];
  const logical = Object.fromEntries(locales.map((locale) => [locale, logicalResources(resources[locale] ?? {})]));
  const expectedKeys = new Set(logical.en.values.keys());

  for (const locale of locales.slice(1)) {
    const actualKeys = new Set(logical[locale].values.keys());
    for (const key of expectedKeys) {
      if (!actualKeys.has(key)) issues.push(`${locale}: missing key '${key}'`);
      else if ([...logical.en.values.get(key)].join("\u0000") !== [...logical[locale].values.get(key)].join("\u0000")) {
        issues.push(`${locale}: interpolation variables differ for '${key}'`);
      }
    }
    for (const key of actualKeys) {
      if (!expectedKeys.has(key)) issues.push(`${locale}: unexpected key '${key}'`);
    }
  }

  for (const locale of locales) {
    for (const [key, forms] of logical[locale].plurals) {
      if (!forms.has("other")) issues.push(`${locale}: plural key '${key}' requires an '_other' form`);
      const valid = new Set([...new Intl.PluralRules(locale).resolvedOptions().pluralCategories, "zero"]);
      const required = new Intl.PluralRules(locale).resolvedOptions().pluralCategories;
      for (const category of forms) {
        if (!valid.has(category)) issues.push(`${locale}: plural key '${key}' has invalid '_${category}' form`);
      }
      for (const category of required) {
        if (!forms.has(category)) issues.push(`${locale}: plural key '${key}' is missing the '_${category}' form`);
      }
      const variablesByCategory = logical[locale].pluralVariables.get(key);
      const otherVariables = variablesByCategory.get("other")?.join("\u0000");
      for (const [category, variables] of variablesByCategory) {
        if (variables.join("\u0000") !== otherVariables) {
          issues.push(`${locale}: interpolation variables differ between plural forms for '${key}'`);
        }
      }
    }
  }
  return issues;
}

async function loadResources(resourcesRoot) {
  const resources = {};
  for (const locale of locales) {
    const localeDirectory = path.join(resourcesRoot, locale);
    const files = (await readdir(localeDirectory)).filter((file) => file.endsWith(".json")).sort();
    resources[locale] = {};
    for (const file of files) {
      const namespace = path.basename(file, ".json");
      resources[locale][namespace] = JSON.parse(await readFile(path.join(localeDirectory, file), "utf8"));
    }
  }
  return resources;
}

async function run() {
  const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const resources = await loadResources(path.join(repositoryRoot, "src/i18n/resources"));
  const issues = findResourceIssues(resources);
  if (issues.length) {
    console.error(`Translation resource check failed:\n${issues.map((issue) => `- ${issue}`).join("\n")}`);
    process.exitCode = 1;
  } else {
    console.log("Translation resources are consistent (en, es, ca).");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await run();
}
