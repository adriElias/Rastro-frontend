import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Phone } from "lucide-react";
import { Link } from "react-router";
import type { AuthContextValue } from "@/auth/AuthContext";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";

type ContactState = { authSession: AuthContextValue; status: "loading" | "available" | "unavailable" | "error"; phoneNumber?: string };

export function ReportContactAction({
  reportId,
  authSession,
  getContact,
  reporterLabel,
}: {
  reportId: string;
  authSession: AuthContextValue;
  getContact: (id: string, signal?: AbortSignal) => Promise<{ phoneNumber: string | null }>;
  reporterLabel: string;
}) {
  const { t } = useTranslation("reports");
  const [contact, setContact] = useState<ContactState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, [reportId, authSession]);

  const revealContact = async () => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    setContact({ authSession, status: "loading" });
    try {
      const result = await getContact(reportId, controller.signal);
      if (!controller.signal.aborted) setContact({
        authSession,
        status: result.phoneNumber ? "available" : "unavailable",
        phoneNumber: result.phoneNumber ?? undefined,
      });
    } catch {
      if (!controller.signal.aborted) setContact({ authSession, status: "error" });
    }
  };

  const currentContact = contact?.authSession === authSession ? contact : null;

  return (
    <div className="mt-4">
      {authSession.hasAccessToken ? (
        <>
          <button type="button" onClick={revealContact} disabled={currentContact?.status === "loading"} className={cn(action(), "w-full")}>
            <Phone aria-hidden="true" />{t(reporterLabel === "owner" ? "contactAction.contactOwner" : "contactAction.contactReporter")}
          </button>
          {currentContact?.status === "loading" ? <p className="mt-3 text-sm text-muted-foreground" role="status">{t("contactAction.loading")}</p> : null}
          {currentContact?.status === "available" && currentContact.phoneNumber ? <a className="mt-3 flex items-center gap-2 font-bold text-primary" href={`tel:${currentContact.phoneNumber}`}><Phone aria-hidden="true" className="size-4" />{currentContact.phoneNumber}</a> : null}
          {currentContact?.status === "unavailable" ? <p className="mt-3 text-sm text-muted-foreground" role="status">{t("contactAction.unavailable", { reporter: t(reporterLabel === "owner" ? "contactAction.owner" : "contactAction.reporter") })}</p> : null}
          {currentContact?.status === "error" ? <p className="mt-3 text-sm text-destructive" role="alert">{t("contactAction.error")}</p> : null}
        </>
      ) : (
        <div className="rounded-2xl bg-accent p-4">
          <p className="text-sm leading-relaxed">{t("contactAction.signIn", { reporter: t(reporterLabel === "owner" ? "contactAction.owner" : "contactAction.reporter") })}</p>
          <button type="button" disabled className={cn(action(), "mt-3 w-full")}><Phone aria-hidden="true" />{t(reporterLabel === "owner" ? "contactAction.contactOwner" : "contactAction.contactReporter")}</button>
          <Link to="/login" className="mt-3 inline-block font-bold text-primary underline underline-offset-2">{t("contactAction.login")}</Link>
        </div>
      )}
    </div>
  );
}
