import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "@/auth/useAuth";
import { PageContainer, PageHeader } from "@/components/layout/page-parts";
import { PetCard } from "@/components/pets/pet-card";
import { action, card } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { useReportPagination } from "@/hooks/useReportPagination";
import { listMyReports, type MyReportType } from "@/services/myReports";

const PAGE_SIZE = 12;
const VISIBLE_PAGE_COUNT = 5;
type ReportFilter = "ALL" | MyReportType;

const filters: Array<{ value: ReportFilter; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "LOST", label: "Lost" },
  { value: "FOUND", label: "Found" },
];

type AllTotal = { sessionVersion: number; total: number };
type AllCheckState = { key: string; status: "error" } | null;

export function MyReportsPage() {
  const auth = useAuth();
  const sessionVersion = auth.sessionVersion ?? 0;
  const [filter, setFilter] = useState<ReportFilter>("ALL");
  const [allTotalState, setAllTotalState] = useState<AllTotal | null>(null);
  const [allCheckRetry, setAllCheckRetry] = useState(0);
  const [allCheckState, setAllCheckState] = useState<AllCheckState>(null);
  const type = filter === "ALL" ? undefined : filter;
  const loader = useCallback(
    (page: number, size: number, signal?: AbortSignal) => listMyReports(page, size, type, signal),
    [type],
  );
  const { page, result, loading, error, retry, navigateToPage } = useReportPagination(
    loader,
    PAGE_SIZE,
    `${sessionVersion}:${filter}`,
  );
  const knownAllTotal = allTotalState?.sessionVersion === sessionVersion ? allTotalState.total : null;

  const needsAllCheck = filter !== "ALL" && result !== null && !loading && !error
    && result.content.length === 0 && result.totalElements === 0 && knownAllTotal === null;
  const allCheckKey = `${sessionVersion}:${filter}:${allCheckRetry}`;

  useEffect(() => {
    if (!needsAllCheck) return;
    const controller = new AbortController();
    listMyReports(0, 1, undefined, controller.signal).then((allReports) => {
      if (controller.signal.aborted) return;
      setAllTotalState({ sessionVersion, total: allReports.totalElements });
      setAllCheckState(null);
    }).catch(() => {
      if (!controller.signal.aborted) setAllCheckState({ key: allCheckKey, status: "error" });
    });
    return () => controller.abort();
  }, [allCheckKey, needsAllCheck, sessionVersion]);

  const totalPages = result?.totalPages ?? 0;
  const startPage = Math.max(0, Math.min(page - Math.floor(VISIBLE_PAGE_COUNT / 2), totalPages - VISIBLE_PAGE_COUNT));
  const visiblePages = Array.from({ length: Math.min(VISIBLE_PAGE_COUNT, totalPages) }, (_, index) => startPage + index);
  const allCheckCurrent = allCheckState?.key === allCheckKey ? allCheckState : null;
  const checkingAll = needsAllCheck && allCheckCurrent?.status !== "error";
  const globalEmpty = !loading && !error && result?.totalElements === 0
    && (filter === "ALL" || knownAllTotal === 0);
  const filteredEmpty = filter !== "ALL" && !loading && !error && result?.content.length === 0
    && knownAllTotal !== null && knownAllTotal > 0;
  const pageOutOfRange = !loading && !error && result !== null && result.content.length === 0
    && result.totalElements > 0;

  function changeFilter(nextFilter: ReportFilter) {
    if (nextFilter === filter) return;
    if (filter === "ALL" && result && !loading && !error) {
      setAllTotalState({ sessionVersion, total: result.totalElements });
    }
    setFilter(nextFilter);
    setAllCheckState(null);
    navigateToPage(0);
  }

  return (
    <PageContainer className="pt-10 sm:pt-14">
      <PageHeader eyebrow="Your animal reports" title="My Reports" description="Manage the lost and found reports you have published.">
        <Link to="/report" className={action({ size: "md" })}>Create report</Link>
      </PageHeader>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-2xl border border-border bg-card p-1 shadow-[var(--shadow-soft)]" role="group" aria-label="Filter reports by type">
          {filters.map(({ value, label }) => {
            const selected = filter === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => changeFilter(value)}
                className={cn(
                  "rounded-xl border px-4 py-2 text-sm font-bold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                  selected ? "border-primary bg-accent text-accent-foreground" : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
        <p className="text-sm font-semibold text-muted-foreground" aria-live="polite">
          {result ? `${result.totalElements} ${result.totalElements === 1 ? "report" : "reports"}` : " "}
        </p>
      </div>

      {loading ? <p className="mt-8" role="status">Loading your reports…</p> : null}
      {error ? (
        <div className="mt-8 rounded-3xl border border-border bg-card p-6" role="alert">
          <p>Your reports could not be loaded.</p>
          <button type="button" className={cn(action({ variant: "outline" }), "mt-4")} onClick={retry}>Try again</button>
        </div>
      ) : null}
      {checkingAll ? <p className="mt-8" role="status">Checking your reports…</p> : null}
      {allCheckCurrent?.status === "error" ? (
        <div className="mt-8 rounded-3xl border border-border bg-card p-6" role="alert">
          <p>Your reports could not be checked.</p>
          <button type="button" className={cn(action({ variant: "outline" }), "mt-4")} onClick={() => setAllCheckRetry((value) => value + 1)}>Try again</button>
        </div>
      ) : null}

      {globalEmpty ? (
        <section className={cn(card, "mt-8 flex flex-col items-center bg-[#ffd163] px-6 py-8 text-center sm:px-10")}>
          <img
            src="/images/pets/no-reports.jpeg"
            alt="A friendly illustration for an empty report list"
            className="mb-5 max-h-72 w-auto max-w-full object-contain"
          />
          <h2 className="text-2xl font-extrabold">No reports yet</h2>
          <p className="mt-2 max-w-md text-foreground">Create a lost or found report to help an animal get home.</p>
          <Link to="/report" className={cn(action(), "mt-6 text-white focus-visible:ring-foreground")}>Create report</Link>
        </section>
      ) : null}
      {filteredEmpty && !checkingAll ? (
        <section className={cn(card, "mt-8 px-6 py-10 text-center sm:px-10")}>
          <h2 className="text-2xl font-extrabold">{filter === "LOST" ? "No lost reports yet" : "No found reports yet"}</h2>
          <p className="mt-2 text-muted-foreground">Create a report to get started.</p>
          <Link to="/report" className={cn(action(), "mt-6")}>Create report</Link>
        </section>
      ) : null}
      {pageOutOfRange ? (
        <div className="mt-8 rounded-3xl border border-border bg-card p-6 text-center">
          <p className="text-muted-foreground">There are no reports on this page.</p>
          <button type="button" className={cn(action({ variant: "outline" }), "mt-4")} onClick={() => navigateToPage(0)}>Go to first page</button>
        </div>
      ) : null}
      {!loading && !error && !checkingAll && result && result.content.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.content.map((report) => <PetCard key={`${report.type}:${report.id}`} report={report} />)}
        </div>
      ) : null}

      {!loading && !error && result && totalPages > 1 ? (
        <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="My reports pages">
          <button type="button" className={action({ variant: "outline" })} onClick={() => navigateToPage(page - 1)} disabled={page === 0 || result.first}>Previous</button>
          {visiblePages.map((pageNumber) => (
            <button
              key={pageNumber}
              type="button"
              className={cn(action({ variant: pageNumber === page ? "primary" : "outline" }), "min-w-10")}
              aria-current={pageNumber === page ? "page" : undefined}
              onClick={() => navigateToPage(pageNumber)}
            >
              {pageNumber + 1}
            </button>
          ))}
          <button type="button" className={action({ variant: "outline" })} onClick={() => navigateToPage(page + 1)} disabled={result.last}>Next</button>
        </nav>
      ) : null}
    </PageContainer>
  );
}
