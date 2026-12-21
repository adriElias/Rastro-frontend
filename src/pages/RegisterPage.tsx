import { useEffect } from "react";
import { RegisterForm } from "@/components/auth/register-form";
import { useTranslation } from "react-i18next";

export function RegisterPage() {
  const { t } = useTranslation();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${t("auth.register.submit")} · RASTRO`;
    return () => {
      document.title = previousTitle;
    };
  }, [t]);

  return <RegisterForm />;
}
