import { useState } from "react";
import { Copy, Share2 } from "lucide-react";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function ReportShareAction({ title }: { title: string }) {
  const [message, setMessage] = useState("");
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        setMessage("Report shared.");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Report link copied.");
    } catch {
      setMessage("Copy this report link:");
    }
  };

  return (
    <>
      <button type="button" onClick={share} className={cn(action({ variant: "outline" }), "mt-4 w-full")}>
        <Share2 aria-hidden="true" />Share report
      </button>
      {message ? <div className="mt-3 text-sm" role="status">
        <p>{message}</p>
        {message === "Copy this report link:" ? <div className="mt-2 flex gap-2">
          <input aria-label="Report link" readOnly value={window.location.href} className="min-w-0 flex-1 rounded-xl border border-border bg-card px-2" onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className={cn(action({ variant: "outline", size: "icon" }))} aria-label="Select report link" onClick={(event) => event.currentTarget.previousElementSibling instanceof HTMLInputElement && event.currentTarget.previousElementSibling.select()}><Copy aria-hidden="true" /></button>
        </div> : null}
      </div> : null}
    </>
  );
}
