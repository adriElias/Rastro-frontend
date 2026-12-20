import { action } from "@/lib/ui";

export function ReportDeleteDialog({
  open,
  pending,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation">
      <section className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="delete-report-title" aria-describedby="delete-report-description">
        <h2 id="delete-report-title" className="text-xl font-extrabold">Delete report?</h2>
        <p id="delete-report-description" className="mt-3 text-sm text-muted-foreground">
          This action is permanent. The report and its location will be deleted and cannot be restored.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" className={action({ variant: "outline" })} onClick={onCancel} disabled={pending}>Cancel</button>
          <button type="button" className={action({ variant: "danger" })} onClick={onConfirm} disabled={pending}>
            {pending ? "Deleting report…" : "Delete report"}
          </button>
        </div>
      </section>
    </div>
  );
}
