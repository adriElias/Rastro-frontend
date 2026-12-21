import { describe, expect, it } from "vitest";
import { findResourceIssues } from "../../scripts/verify-i18n-resources.mjs";

const completeResources = {
  en: { greeting: "Hello {{name}}", reports_one: "{{count}} report", reports_other: "{{count}} reports" },
  es: { greeting: "Hola {{name}}", reports_one: "{{count}} aviso", reports_other: "{{count}} avisos", reports_many: "{{count}} avisos" },
  ca: { greeting: "Hola {{name}}", reports_one: "{{count}} avís", reports_other: "{{count}} avisos", reports_many: "{{count}} avisos" },
};

describe("translation resource consistency", () => {
  it("accepts matching keys, interpolation variables, and plural forms", () => {
    expect(findResourceIssues(completeResources)).toEqual([]);
  });

  it("reports missing and extra keys", () => {
    const resources = structuredClone(completeResources);
    resources.es.extra = "extra";
    delete resources.ca.greeting;

    const issues = findResourceIssues(resources).join("\n");
    expect(issues).toContain("ca: missing key 'greeting'");
    expect(issues).toContain("es: unexpected key 'extra'");
  });

  it("reports inconsistent interpolation variables", () => {
    const resources = structuredClone(completeResources);
    resources.ca.greeting = "Hola";

    expect(findResourceIssues(resources).join("\n")).toContain("ca: interpolation variables differ for 'greeting'");
  });

  it("requires plural other forms and consistent plural categories", () => {
    const resources = structuredClone(completeResources);
    delete resources.es.reports_other;

    expect(findResourceIssues(resources).join("\n")).toContain("es: plural key 'reports' requires an '_other' form");
  });

  it("requires locale-specific plural categories", () => {
    const resources = structuredClone(completeResources);
    delete resources.ca.reports_many;

    expect(findResourceIssues(resources).join("\n")).toContain("ca: plural key 'reports' is missing the '_many' form");
  });
});
