import { useState } from "react";
import { cn } from "@/lib/utils";

export type PhotoPresentation = "cover" | "contain-blur";

type LayeredPhotoProps = {
  src: string;
  alt: string;
  className?: string;
  backgroundClassName?: string;
  backgroundEnabled?: boolean;
  presentation?: PhotoPresentation;
  resetKey?: string;
  foregroundAriaHidden?: boolean;
  loading?: "eager" | "lazy";
  priority?: boolean;
  sizes?: string;
  onLoad?: () => void;
  onError?: () => void;
};

export function LayeredPhoto({
  src,
  alt,
  className,
  backgroundClassName,
  backgroundEnabled = true,
  presentation = "contain-blur",
  resetKey = src,
  foregroundAriaHidden = false,
  loading = "lazy",
  priority = false,
  sizes,
  onLoad,
  onError,
}: LayeredPhotoProps) {
  const [failedLayerKey, setFailedLayerKey] = useState<string | null>(null);
  const imageKey = `${resetKey}:${src}`;
  const showBackground = presentation === "contain-blur" && backgroundEnabled && failedLayerKey !== imageKey;

  const handleLayerError = () => {
    setFailedLayerKey(imageKey);
    onError?.();
  };

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {showBackground ? (
          <img
            src={src}
            alt=""
            aria-hidden="true"
            loading={priority ? "eager" : loading}
            decoding="async"
            className={cn(
              "absolute inset-0 h-full w-full scale-110 object-cover blur-md",
              backgroundClassName,
            )}
            onError={handleLayerError}
          />
        ) : null}
      </div>
      <img
        src={src}
        alt={alt}
        aria-hidden={foregroundAriaHidden || undefined}
        loading={priority ? "eager" : loading}
        fetchPriority={priority ? "high" : "auto"}
        sizes={sizes}
        className={cn(
          "absolute inset-0 h-full w-full",
          className,
          presentation === "cover" ? "object-cover" : "object-contain",
        )}
        onLoad={onLoad}
        onError={handleLayerError}
      />
    </>
  );
}
