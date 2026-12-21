import { useTranslation } from "react-i18next";
import { i18n, type SupportedLanguage } from "@/i18n";

const languages: Array<{ code: SupportedLanguage; label: string }> = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
  { code: "ca", label: "Català" },
];

export function LanguageSelector() {
  const { t } = useTranslation();
  const activeLanguage = (i18n.resolvedLanguage ?? i18n.language) as SupportedLanguage;

  return (
    <select
      aria-label={t("language.select")}
      value={activeLanguage}
      onChange={(event) => void i18n.changeLanguage(event.currentTarget.value)}
      className="h-10 max-w-32 rounded-full border border-border bg-card px-3 text-sm font-bold text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary"
    >
      {languages.map(({ code, label }) => (
        <option key={code} value={code}>
          {label}
        </option>
      ))}
    </select>
  );
}
