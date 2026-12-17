import { Link } from "react-router";

export function BackToReportTypesLink() {
  return (
    <Link to="/report" className="text-sm font-bold text-primary underline underline-offset-2">
      Back to report types
    </Link>
  );
}
