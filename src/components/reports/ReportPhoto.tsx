import type { AnimalType } from "@/components/reports/lostReportValidation";
import { DEFAULT_ANIMAL_IMAGES } from "@/components/reports/animalTypeImages";

export function ReportPhoto({
  src,
  alt,
  animalType,
  className,
  loading = "lazy",
  priority = false,
  sizes,
}: {
  src: string | null;
  alt: string;
  animalType: AnimalType;
  className: string;
  loading?: "eager" | "lazy";
  priority?: boolean;
  sizes?: string;
}) {
  const defaultImage = DEFAULT_ANIMAL_IMAGES[animalType];
  const hasUploadedPhoto = Boolean(src);

  return (
    <>
      <img
        src={src || defaultImage.src}
        alt={hasUploadedPhoto ? alt : `Illustration of a ${defaultImage.label}; default image, not an actual report photograph`}
        loading={priority ? "eager" : loading}
        fetchPriority={priority ? "high" : "auto"}
        sizes={sizes}
        className={className}
      />
      {!hasUploadedPhoto ? (
        <span className="absolute bottom-3 right-3 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-bold text-foreground shadow-sm backdrop-blur">
          Illustration
        </span>
      ) : null}
    </>
  );
}
