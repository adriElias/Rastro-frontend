export function ReportPhoto({
  src,
  alt,
  fallbackAlt = "No report photo available",
  className,
  loading = "lazy",
  priority = false,
  sizes,
}: {
  src: string | null;
  alt: string;
  fallbackAlt?: string;
  className: string;
  loading?: "eager" | "lazy";
  priority?: boolean;
  sizes?: string;
}) {
  return <img
    src={src || "/placeholder.svg"}
    alt={src ? alt : fallbackAlt}
    loading={priority ? "eager" : loading}
    fetchPriority={priority ? "high" : "auto"}
    sizes={sizes}
    className={className}
  />;
}
