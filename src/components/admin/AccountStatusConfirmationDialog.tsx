import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { action } from "@/lib/ui";
import type { AdminUserDetails } from "@/services/adminUsers";

export type AccountStatusOperation = "block" | "reactivate";

type AccountStatusConfirmationDialogProps = {
  user: AdminUserDetails;
  operation: AccountStatusOperation | null;
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
};

export function AccountStatusConfirmationDialog({
  user,
  operation,
  pending,
  error,
  onCancel,
  onConfirm,
}: AccountStatusConfirmationDialogProps) {
  useEffect(() => {
    if (!operation || pending) return;
    function handleEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onCancel, operation, pending]);

  if (!operation) return null;
  const isBlocking = operation === "block";
  const title = isBlocking ? "Deactivate account?" : "Reactivate account?";
  const confirmation = isBlocking
    ? "Are you sure you want to deactivate this account?"
    : "Are you sure you want to reactivate this account?";

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/50 p-4" role="presentation">
      <section
        className="w-full max-w-md rounded-3xl border border-border bg-card p-5 shadow-xl sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-status-dialog-title"
        aria-describedby="account-status-dialog-description"
      >
        <h2 id="account-status-dialog-title" className="text-xl font-extrabold">{title}</h2>
        <div className="mt-4 rounded-2xl bg-muted/60 p-4">
          <p className="font-bold">{user.name} {user.lastName}</p>
          <p className="mt-1 break-words text-sm text-muted-foreground">{user.email}</p>
          <p className="mt-2 text-sm font-semibold">Current status: {user.accountStatus}</p>
        </div>
        <p id="account-status-dialog-description" className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {confirmation}
        </p>
        {error ? <p role="alert" className="mt-4 rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">{error}</p> : null}
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            className={action({ variant: "outline", size: "md" })}
            onClick={onCancel}
            disabled={pending}
            autoFocus
          >
            Cancel
          </button>
          <button
            type="button"
            className={action({ variant: isBlocking ? "danger" : "primary", size: "md" })}
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            {pending
              ? (isBlocking ? "Deactivating account…" : "Reactivating account…")
              : (isBlocking ? "Confirm deactivation" : "Confirm reactivation")}
          </button>
        </div>
      </section>
    </div>
  );
}
