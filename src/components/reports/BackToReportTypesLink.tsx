import { Link } from "react-router";
import { useTranslation } from "react-i18next";

export function BackToReportTypesLink() {
  const { t } = useTranslation("reports");
  return (
    <Link to="/report" className="text-sm font-bold text-primary underline underline-offset-2">
      {t("forms.common.backToTypes")}
    </Link>
  );
}
