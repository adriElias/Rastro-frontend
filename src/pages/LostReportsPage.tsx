import { useLocation } from "react-router";
import { PageContainer, PageHeader } from "@/components/layout/page-parts";
import { PetCard } from "@/components/pets/pet-card";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { listLostReports } from "@/services/lostReports";
import { useReportPagination } from "@/hooks/useReportPagination";

const PAGE_SIZE = 12;
const VISIBLE_PAGE_COUNT = 5;

export function LostReportsPage() {
  const location = useLocation();
  const reportDeleted = (location.state as { reportDeleted?: boolean } | null)?.reportDeleted === true;
  const deletionStatusUncertain = (location.state as { deletionStatusUncertain?: boolean } | null)?.deletionStatusUncertain === true;
  const { page, result, loading, error, retry, navigateToPage } = useReportPagination(listLostReports, PAGE_SIZE);

  const totalPages = result?.totalPages ?? 0;
  const startPage = Math.max(0, Math.min(page - Math.floor(VISIBLE_PAGE_COUNT / 2), totalPages - VISIBLE_PAGE_COUNT));
  const visiblePages = Array.from(
    { length: Math.min(VISIBLE_PAGE_COUNT, totalPages) },
    (_, index) => startPage + index,
  );

  return (
    <PageContainer className="pt-10 sm:pt-14">
      <PageHeader
        eyebrow="Lost animal reports"
        title="Lost pets"
        description="Browse active reports from pet owners looking for help."
      />
      {reportDeleted ? <p className="mt-4 rounded-2xl border border-success/30 bg-success/10 p-4 text-sm font-semibold text-success" role="status">Report deleted successfully.</p> : null}
      {deletionStatusUncertain ? <p className="mt-4 rounded-2xl border border-border bg-accent p-4 text-sm font-semibold" role="status">Deletion could not be confirmed. Review this listing to verify whether the report is still available.</p> : null}
      <p className="mt-6 text-sm font-semibold text-muted-foreground" aria-live="polite">
        {result ? `${result.totalElements} ${result.totalElements === 1 ? "report" : "reports"}` : " "}
      </p>

      {loading ? <p className="mt-8" role="status">Loading lost reports…</p> : null}
      {error ? (
        <div className="mt-8 rounded-3xl border border-border bg-card p-6" role="alert">
          <p>Lost reports could not be loaded.</p>
          <button type="button" className={cn(action({ variant: "outline" }), "mt-4")} onClick={retry}>
            Try again
          </button>
        </div>
      ) : null}
      {!loading && !error && result?.content.length === 0 ? (
        <p className="mt-8 rounded-3xl border border-border bg-card p-8 text-muted-foreground">No active lost reports on this page.</p>
      ) : null}
      {!loading && !error && result && result.content.length > 0 ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {result.content.map((report) => <PetCard key={report.id} report={report} />)}
        </div>
      ) : null}

      {!loading && !error && totalPages > 1 ? (
        <nav className="mt-10 flex flex-wrap items-center justify-center gap-2" aria-label="Lost reports pages">
          <button type="button" className={action({ variant: "outline" })} onClick={() => navigateToPage(page - 1)} disabled={page === 0 || result?.first}>
            Previous
          </button>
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
          <button type="button" className={action({ variant: "outline" })} onClick={() => navigateToPage(page + 1)} disabled={result?.last}>
            Next
          </button>
        </nav>
      ) : null}
    </PageContainer>
  );
}
