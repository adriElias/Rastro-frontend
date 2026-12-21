import { LoaderCircle, MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { CurrentLocationError } from "@/hooks/useCurrentLocation";

type CurrentLocationButtonProps = {
  isLoading: boolean;
  error: CurrentLocationError | null;
  onRequest: () => void;
};

export function CurrentLocationButton({ isLoading, error, onRequest }: CurrentLocationButtonProps) {
  const { t } = useTranslation("map");

  return (
    <div className="mt-3">
      <button
        type="button"
        disabled={isLoading}
        aria-busy={isLoading}
        onClick={onRequest}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-extrabold text-info disabled:cursor-wait disabled:opacity-70"
      >
        {isLoading ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <MapPin className="size-4" aria-hidden="true" />}
        {isLoading ? t("location.loading") : t("location.useCurrent")}
      </button>
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{t(`location.errors.${error}`)}</p> : null}
    </div>
  );
}
