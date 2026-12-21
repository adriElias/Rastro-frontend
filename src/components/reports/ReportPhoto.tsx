import { useState } from "react";
import type { AnimalType } from "@/components/reports/lostReportValidation";
import { DEFAULT_ANIMAL_IMAGES } from "@/components/reports/animalTypeImages";
import { LayeredPhoto, type PhotoPresentation } from "@/components/reports/LayeredPhoto";
import { useTranslation } from "react-i18next";

export function ReportPhoto({
  src,
  alt,
  animalType,
  className,
  loading = "lazy",
  priority = false,
  sizes,
  reportId,
  presentation = "contain-blur",
}: {
  src: string | null;
  alt: string;
  animalType: AnimalType;
  className: string;
  loading?: "eager" | "lazy";
  priority?: boolean;
  sizes?: string;
  reportId?: string;
  presentation?: PhotoPresentation;
}) {
  const { t, i18n } = useTranslation("reports");
  const defaultImage = DEFAULT_ANIMAL_IMAGES[animalType];
  const normalizedSrc = src?.trim() || null;
  const photoKey = `${reportId ?? ""}:${animalType}:${normalizedSrc ?? ""}`;
  const [failedPhotoKey, setFailedPhotoKey] = useState<string | null>(null);
  const hasUploadedPhoto = Boolean(normalizedSrc) && failedPhotoKey !== photoKey;
  const imageSrc = hasUploadedPhoto ? normalizedSrc! : defaultImage.src;

  return (
    <>
      <LayeredPhoto
        key={photoKey}
        src={imageSrc}
        alt={hasUploadedPhoto ? alt : t("photo.alt", {
          animal: i18n.resolvedLanguage?.startsWith("en")
            ? defaultImage.label
            : t(`animals.${animalType}`).toLowerCase(),
        })}
        loading={loading}
        priority={priority}
        sizes={sizes}
        presentation={presentation}
        backgroundEnabled={hasUploadedPhoto}
        className={className}
        onError={() => {
          if (hasUploadedPhoto) setFailedPhotoKey(photoKey);
        }}
      />
      {!hasUploadedPhoto ? (
        <span className="absolute bottom-3 right-3 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-bold text-foreground shadow-sm backdrop-blur">
          {t("photo.illustration")}
        </span>
      ) : null}
    </>
  );
}
