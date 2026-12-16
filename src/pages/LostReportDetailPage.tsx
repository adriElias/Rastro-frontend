import { useEffect, useRef, useState } from "react";
import axios from "axios";
import { ArrowLeft, CalendarDays, Copy, MapPin, Phone, Share2, Pencil } from "lucide-react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useAuth } from "@/auth/useAuth";
import type { AuthContextValue } from "@/auth/AuthContext";
import { ReadOnlyLocationMap } from "@/components/reports/ReadOnlyLocationMap";
import { PageContainer } from "@/components/layout/page-parts";
import { StatusBadge } from "@/components/pets/status-badge";
import { action, card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { deleteLostReport, getLostReport, getLostReportContact, LostReportDeletionError, type LostReport } from "@/services/lostReports";

type ContactState = {
  reportId: string;
  authSession: AuthContextValue;
  status: "loading" | "available" | "unavailable" | "error";
  phoneNumber?: string;
};

function displayDate(value: string, includeTime = false) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    ...(includeTime ? { timeStyle: "short" as const } : {}),
  }).format(new Date(value));
}

export function LostReportDetailPage() {
  const { id = "" } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const authSession = useAuth();
  const { hasAccessToken } = authSession;
  const [retry, setRetry] = useState(0);
  const [requestResult, setRequestResult] = useState<{
    key: string;
    authSession: AuthContextValue;
    status: "ready";
    report: LostReport;
  } | { key: string; authSession: AuthContextValue; status: "notFound" | "error" } | null>(null);
  const [shareMessage, setShareMessage] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletionPending, setDeletionPending] = useState(false);
  const [deletionError, setDeletionError] = useState<{ message: string; uncertain: boolean } | null>(null);
  const requestKey = `${id}:${hasAccessToken}:${retry}`;
  const reportUpdated = (location.state as { reportUpdated?: boolean } | null)?.reportUpdated === true;

  const confirmDeletion = async () => {
    if (!report || deletionPending || deletionError?.uncertain) return;
    setDeletionPending(true);
    setDeletionError(null);
    try {
      await deleteLostReport(report.id);
      navigate("/lost", { replace: true, state: { reportDeleted: true } });
    } catch (error) {
      const deletionFailure = error instanceof LostReportDeletionError
        ? error
        : new LostReportDeletionError("The report could not be deleted. Try again.", "recoverable");
      setDeletionError({ message: deletionFailure.message, uncertain: deletionFailure.kind === "uncertain" });
      setDeleteDialogOpen(false);
    } finally {
      setDeletionPending(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    getLostReport(id, controller.signal)
      .then((loadedReport) => {
        if (!controller.signal.aborted) setRequestResult({ key: requestKey, authSession, status: "ready", report: loadedReport });
      })
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return;
        const status = axios.isAxiosError(requestError) && requestError.response?.status === 404
          ? "notFound"
          : "error";
        setRequestResult({ key: requestKey, authSession, status });
      });
    return () => controller.abort();
  }, [authSession, id, hasAccessToken, requestKey]);

  const resultIsCurrent = requestResult?.key === requestKey && requestResult.authSession === authSession;
  const report = resultIsCurrent && requestResult.status === "ready" ? requestResult.report : null;

  useEffect(() => {
    if (!report) return;
    const previousTitle = document.title;
    document.title = `${report.title} · RASTRO`;
    return () => { document.title = previousTitle; };
  }, [report]);

  const shareReport = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: report?.title, url });
        setShareMessage("Report shared.");
        return;
      } catch (shareError) {
        if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareMessage("Report link copied.");
    } catch {
      setShareMessage("Copy this report link:");
    }
  };

  if (!resultIsCurrent || !requestResult) return <PageContainer className="py-16"><p role="status">Loading report…</p></PageContainer>;
  if (requestResult.status === "notFound") return <PageContainer className="py-16"><h1 className="text-3xl font-extrabold">Report not found</h1><p className="mt-3 text-muted-foreground">This report is no longer available.</p><Link className={cn(action({ variant: "outline" }), "mt-6")} to="/lost">Browse lost reports</Link></PageContainer>;
  if (requestResult.status === "error" || !report) return <PageContainer className="py-16"><div role="alert"><h1 className="text-3xl font-extrabold">Report could not be loaded</h1><p className="mt-3 text-muted-foreground">Check your connection and try again.</p><button className={cn(action({ variant: "outline" }), "mt-6")} type="button" onClick={() => setRetry((value) => value + 1)}>Try again</button></div></PageContainer>;

  return (
    <PageContainer className="py-8 sm:py-12">
      <Link to="/lost" className="inline-flex items-center gap-2 text-sm font-bold text-primary"><ArrowLeft aria-hidden="true" className="size-4" />Back to lost reports</Link>
      {reportUpdated ? <p className="mt-4 rounded-2xl border border-success/30 bg-success/10 p-4 text-sm font-semibold text-success" role="status">Report updated successfully.</p> : null}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <main className="min-w-0">
          <div className={cn(card, "overflow-hidden")}>
            <div className="relative aspect-[16/10] bg-muted sm:aspect-[16/8]">
              <img src={report.photoUrl || "/placeholder.svg"} alt={report.photoUrl ? report.title : "No report photo available"} className="absolute inset-0 size-full object-cover" />
              <StatusBadge status="lost" className="absolute left-4 top-4" />
            </div>
            <div className="p-5 sm:p-8">
              <p className="text-sm text-muted-foreground">Published {displayDate(report.createdAt)}</p>
              <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{report.title}</h1>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Fact label="Lost" value={displayDate(report.lostAt, true)} Icon={CalendarDays} />
                <Fact label="Animal type" value={report.animalType} Icon={MapPin} />
                {report.approxAge !== null && report.ageUnit ? <Fact label="Approximate age" value={`${report.approxAge} ${report.ageUnit.toLowerCase()}`} Icon={CalendarDays} /> : null}
                <Fact label="Status" value={report.status} Icon={MapPin} />
                <Fact label="Search radius" value={`${report.searchRadiusKm} km`} Icon={MapPin} />
              </div>
              <section className="mt-8" aria-labelledby="report-description-title">
                <h2 id="report-description-title" className="text-xl font-bold">Description</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-muted-foreground">{report.description}</p>
              </section>
              <section className="mt-8" aria-labelledby="report-location-title">
                <h2 id="report-location-title" className="text-xl font-bold">Last seen area</h2>
                <p className="mt-1 mb-4 text-sm text-muted-foreground">Approximate location; the exact location is kept private.</p>
                <ReadOnlyLocationMap location={{ latitude: report.approximateLatitude, longitude: report.approximateLongitude }} radiusKm={report.searchRadiusKm} />
              </section>
            </div>
          </div>
        </main>

        <aside className="space-y-4 lg:sticky lg:top-24">
          <section className={cn(card, "p-5")} aria-labelledby="report-actions-title">
            <h2 id="report-actions-title" className="text-xl font-bold">Report actions</h2>
            {report.isOwner ? (
              <div className="mt-4 rounded-2xl bg-accent p-4">
                <h3 className="font-bold">Your report</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Update report details and contact permission.</p>
                <Link to={`/pets/${report.id}/edit`} className={cn(action(), "mt-4 w-full")}><Pencil aria-hidden="true" />Edit report</Link>
                <button type="button" className={cn(action({ variant: "danger" }), "mt-3 w-full")} onClick={() => setDeleteDialogOpen(true)} disabled={deletionError?.uncertain}>
                  Delete report
                </button>
              </div>
            ) : hasAccessToken ? (
              <OwnerContactAction key={report.id} reportId={report.id} authSession={authSession} />
            ) : (
              <div className="mt-4 rounded-2xl bg-accent p-4">
                <p className="text-sm leading-relaxed">Sign in to view the owner&apos;s contact details.</p>
                <button type="button" disabled className={cn(action(), "mt-3 w-full")}><Phone aria-hidden="true" />Contact owner</button>
                <Link to="/login" className="mt-3 inline-block font-bold text-primary underline underline-offset-2">Log in</Link>
              </div>
            )}
            <button type="button" onClick={shareReport} className={cn(action({ variant: "outline" }), "mt-4 w-full")}>
              <Share2 aria-hidden="true" />Share report
            </button>
            {shareMessage ? (
              <div className="mt-3 text-sm" role="status">
                <p>{shareMessage}</p>
                {shareMessage === "Copy this report link:" ? (
                  <div className="mt-2 flex gap-2">
                    <input aria-label="Report link" readOnly value={window.location.href} className="min-w-0 flex-1 rounded-xl border border-border bg-card px-2" onFocus={(event) => event.currentTarget.select()} />
                    <button type="button" className={cn(action({ variant: "outline", size: "icon" }))} aria-label="Select report link" onClick={(event) => event.currentTarget.previousElementSibling instanceof HTMLInputElement && event.currentTarget.previousElementSibling.select()}><Copy aria-hidden="true" /></button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </section>
          <section className={cn(card, "p-5")}>
            <h2 className="font-bold">A helpful neighbour</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">If you recognize this pet, contact the owner directly. Please share the report with people nearby.</p>
          </section>
        </aside>
      </div>
      {deletionError ? <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive" role="alert">{deletionError.message}</p> : null}
      {deleteDialogOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
          <section className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="delete-report-title" aria-describedby="delete-report-description">
            <h2 id="delete-report-title" className="text-xl font-extrabold">Delete report?</h2>
            <p id="delete-report-description" className="mt-3 text-sm text-muted-foreground">This action is permanent. The report and its location will be deleted and cannot be restored.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" className={action({ variant: "outline" })} onClick={() => setDeleteDialogOpen(false)} disabled={deletionPending}>Cancel</button>
              <button type="button" className={action({ variant: "danger" })} onClick={confirmDeletion} disabled={deletionPending}>
                {deletionPending ? "Deleting report…" : "Delete report"}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </PageContainer>
  );
}

function OwnerContactAction({ reportId, authSession }: { reportId: string; authSession: AuthContextValue }) {
  const [contact, setContact] = useState<ContactState | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    return () => abortRef.current?.abort();
  }, [authSession]);

  const revealContact = async () => {
    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;
    setContact({ reportId, authSession, status: "loading" });
    try {
      const result = await getLostReportContact(reportId, controller.signal);
      if (controller.signal.aborted) return;
      setContact({
        reportId,
        authSession,
        status: result.phoneNumber ? "available" : "unavailable",
        phoneNumber: result.phoneNumber ?? undefined,
      });
    } catch {
      if (!controller.signal.aborted) setContact({ reportId, authSession, status: "error" });
    }
  };

  const currentContact = contact?.reportId === reportId && contact.authSession === authSession ? contact : null;

  return (
    <div className="mt-4">
      <button type="button" onClick={revealContact} disabled={currentContact?.status === "loading"} className={cn(action(), "w-full")}>
        <Phone aria-hidden="true" />Contact owner
      </button>
      {currentContact?.status === "loading" ? <p className="mt-3 text-sm text-muted-foreground" role="status">Loading contact details…</p> : null}
      {currentContact?.status === "available" && currentContact.phoneNumber ? <a className="mt-3 flex items-center gap-2 font-bold text-primary" href={`tel:${currentContact.phoneNumber}`}><Phone aria-hidden="true" className="size-4" />{currentContact.phoneNumber}</a> : null}
      {currentContact?.status === "unavailable" ? <p className="mt-3 text-sm text-muted-foreground" role="status">The owner&apos;s phone number is not available.</p> : null}
      {currentContact?.status === "error" ? <p className="mt-3 text-sm text-destructive" role="alert">Contact details could not be loaded. Try again.</p> : null}
    </div>
  );
}

function Fact({ label, value, Icon }: { label: string; value: string; Icon: typeof CalendarDays }) {
  return <div className="flex items-start gap-3 rounded-2xl bg-accent p-3"><Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p><p className="mt-1 font-bold">{value}</p></div></div>;
}
