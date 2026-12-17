import { normalizeSearchRadiusKm } from "@/components/reports/locationValidation";
import { cn } from "@/lib/utils";

type SearchRadiusSelectorProps = {
  selectedRadiusKm: number | null;
  options: readonly number[];
  maximumRadiusKm?: number;
  error?: string;
  onRadiusChange: (radius: number | null) => void;
  onBlur?: () => void;
};

export function SearchRadiusSelector({
  selectedRadiusKm,
  options,
  maximumRadiusKm = 20,
  error,
  onRadiusChange,
  onBlur,
}: SearchRadiusSelectorProps) {
  return (
    <fieldset
      className="mt-6"
      role="radiogroup"
      aria-label="Search radius"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? "radius-description radius-error" : "radius-description"}
    >
      <legend className="text-sm font-bold">Search radius</legend>
      <p id="radius-description" className="mt-1 text-xs text-muted-foreground">
        {selectedRadiusKm === null
          ? "Choose a radius to alert nearby neighbours."
          : `Neighbours within ${selectedRadiusKm} km get alerted`}
      </p>
      <div className="mt-2 grid grid-cols-4 gap-1 rounded-full border border-border bg-card p-1">
        {options.map((radius) => {
          const isSelected = selectedRadiusKm === radius;
          return (
            <label key={radius} className="cursor-pointer">
              <input
                className="peer sr-only"
                type="radio"
                name="searchRadiusKm"
                value={radius}
                checked={isSelected}
                required
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? "radius-description radius-error" : "radius-description"}
                onBlur={onBlur}
                onClick={() => {
                  if (isSelected) onRadiusChange(null);
                }}
                onChange={() => {
                  const normalizedRadius = normalizeSearchRadiusKm(radius, maximumRadiusKm);
                  if (normalizedRadius !== null) onRadiusChange(normalizedRadius);
                }}
              />
              <span
                className={cn(
                  "flex h-10 items-center justify-center rounded-full text-xs font-extrabold transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-ring/30",
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-[var(--shadow-lift)]"
                    : "text-foreground hover:bg-muted",
                )}
              >
                {radius} km
              </span>
            </label>
          );
        })}
      </div>
      {error ? <p id="radius-error" className="mt-2 text-sm font-semibold text-destructive">{error}</p> : null}
    </fieldset>
  );
}
