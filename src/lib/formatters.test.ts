import { describe, expect, it } from "vitest";
import { formatDate, formatNumber, formatRelativeTime } from "@/lib/formatters";

describe("locale formatters", () => {
  it.each(["en", "es", "ca"] as const)("formats dates and numbers in %s", (locale) => {
    const date = new Date("2026-04-05T12:30:00Z");
    const number = 1234567.89;

    expect(formatDate(date, locale)).toBe(new Intl.DateTimeFormat(locale).format(date));
    expect(formatNumber(number, locale)).toBe(new Intl.NumberFormat(locale).format(number));
  });

  it.each(["en", "es", "ca"] as const)("formats relative time in %s", (locale) => {
    const expected = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(-2, "day");

    expect(formatRelativeTime(-2, "day", locale)).toBe(expected);
  });

  it("preserves Date parsing and formatting options", () => {
    const date = "2026-04-05T12:30:00Z";
    const options: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeZone: "UTC" };

    expect(formatDate(date, "en", options)).toBe(new Intl.DateTimeFormat("en", options).format(new Date(date)));
  });
});
