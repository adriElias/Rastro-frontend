import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, Share2 } from "lucide-react";
import { action } from "@/lib/ui";
import { cn } from "@/lib/utils";

export function ReportShareAction({ title }: { title: string }) {
  const { t } = useTranslation("reports");
  const [message, setMessage] = useState<"shared" | "copied" | "copyPrompt" | "">("");
  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        setMessage("shared");
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("copied");
    } catch {
      setMessage("copyPrompt");
    }
  };

  return (
    <>
      <button type="button" onClick={share} className={cn(action({ variant: "outline" }), "mt-4 w-full")}>
        <Share2 aria-hidden="true" />{t("shareAction.share")}
      </button>
      {message ? <div className="mt-3 text-sm" role="status">
        <p>{t(`shareAction.${message}`)}</p>
        {message === "copyPrompt" ? <div className="mt-2 flex gap-2">
          <input aria-label={t("shareAction.link")} readOnly value={window.location.href} className="min-w-0 flex-1 rounded-xl border border-border bg-card px-2" onFocus={(event) => event.currentTarget.select()} />
          <button type="button" className={cn(action({ variant: "outline", size: "icon" }))} aria-label={t("shareAction.select")} onClick={(event) => event.currentTarget.previousElementSibling instanceof HTMLInputElement && event.currentTarget.previousElementSibling.select()}><Copy aria-hidden="true" /></button>
        </div> : null}
      </div> : null}
    </>
  );
}
