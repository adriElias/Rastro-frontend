import { useTranslation } from "react-i18next";

type ContactConsentFieldProps = {
  checked: boolean;
  onChange: (checked: boolean) => void;
};

export function ContactConsentField({ checked, onChange }: ContactConsentFieldProps) {
  const { t } = useTranslation("reports");
  return (
    <section className="mt-4 rounded-3xl border border-border bg-card p-5 shadow-[var(--shadow-soft)] sm:p-7" aria-labelledby="contact-permission-title">
      <h2 id="contact-permission-title" className="text-xl font-bold">{t("forms.contact.title")}</h2>
      <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed">
        <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 size-4 accent-primary" />
        <span>
          {t("forms.contact.consent")}
          <span className="mt-1 block text-muted-foreground">{t("forms.contact.private")}</span>
        </span>
      </label>
    </section>
  );
}
