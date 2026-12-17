import { LoaderCircle, MapPin } from "lucide-react";

type CurrentLocationButtonProps = {
  isLoading: boolean;
  error: string | null;
  onRequest: () => void;
};

export function CurrentLocationButton({ isLoading, error, onRequest }: CurrentLocationButtonProps) {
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
        {isLoading ? "Getting your location…" : "Use my current location"}
      </button>
      {error ? <p role="alert" className="mt-2 text-sm font-semibold text-destructive">{error}</p> : null}
    </div>
  );
}
