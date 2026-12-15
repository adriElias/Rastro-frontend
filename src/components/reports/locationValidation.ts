export type Coordinates = {
  latitude: number;
  longitude: number;
};

export function normalizeCoordinates(
  latitude: unknown,
  longitude: unknown,
): Coordinates | null {
  if (
    typeof latitude !== "number" ||
    !Number.isFinite(latitude) ||
    latitude < -90 ||
    latitude > 90 ||
    typeof longitude !== "number" ||
    !Number.isFinite(longitude) ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return {
    latitude: Number(latitude.toFixed(6)),
    longitude: Number(longitude.toFixed(6)),
  };
}

export function normalizeSearchRadiusKm(value: unknown, maximumRadiusKm = 20): number | null {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value <= 0 ||
    value > maximumRadiusKm
  ) {
    return null;
  }

  const normalizedRadius = Number(value.toFixed(2));
  return normalizedRadius > 0 ? normalizedRadius : null;
}
