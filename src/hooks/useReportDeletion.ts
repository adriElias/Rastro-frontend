import { useRef, useState } from "react";
import { useNavigate } from "react-router";

type DeletionFailure = Error & { kind?: "recoverable" | "rejected" | "conflict" | "uncertain" };

export function useReportDeletion(
  deleteRequest: (reportId: string) => Promise<void>,
  destination: "/lost" | "/found",
) {
  const navigate = useNavigate();
  const pendingRef = useRef(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; uncertain: boolean } | null>(null);

  const confirm = async (reportId: string) => {
    if (pendingRef.current || error?.uncertain) return;
    pendingRef.current = true;
    setPending(true);
    setError(null);
    try {
      await deleteRequest(reportId);
      navigate(destination, { replace: true, state: { reportDeleted: true } });
    } catch (failure) {
      const deletionFailure = failure instanceof Error ? failure as DeletionFailure : null;
      setError({
        message: deletionFailure?.message || "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
        uncertain: deletionFailure?.kind !== "recoverable" && deletionFailure?.kind !== "rejected" && deletionFailure?.kind !== "conflict",
      });
      setDialogOpen(false);
    } finally {
      pendingRef.current = false;
      setPending(false);
    }
  };

  return {
    dialogOpen,
    pending,
    error,
    openDialog: () => { if (!error?.uncertain) setDialogOpen(true); },
    closeDialog: () => { if (!pending) setDialogOpen(false); },
    confirm,
  };
}
