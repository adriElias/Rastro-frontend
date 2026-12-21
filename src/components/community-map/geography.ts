export type CommunityMapReport = {
  id: string;
  type: "LOST" | "FOUND";
  title: string;
  animalType: "DOG" | "CAT" | "BIRD" | "OTHER";
  approxAge: number | null;
  ageUnit: "MONTHS" | "YEARS" | null;
  reportDate: string;
  photoUrl: string | null;
  approximateLatitude: number;
  approximateLongitude: number;
};

export type ViewportBounds = { west: number; south: number; east: number; north: number };
export type ViewportQueryResult = { kind: "ready"; bounds: ViewportBounds[] } | { kind: "too-large" };
export type CommunityMapReportGroup = { latitude: number; longitude: number; reports: CommunityMapReport[] };

const MAX_SPAN_DEGREES = 2;
const COORDINATE_SCALE = 100;

function normalizeLongitude(longitude: number): number {
  return ((longitude + 180) % 360 + 360) % 360 - 180;
}

function roundDown(value: number): number {
  return Math.floor(value * COORDINATE_SCALE + Number.EPSILON * 16) / COORDINATE_SCALE;
}

function roundUp(value: number): number {
  return Math.ceil(value * COORDINATE_SCALE - Number.EPSILON * 16) / COORDINATE_SCALE;
}

function tooLarge(): ViewportQueryResult {
  return { kind: "too-large" };
}

export function getViewportQueries(viewport: ViewportBounds): ViewportQueryResult {
  const { west, south, east, north } = viewport;
  if (![west, south, east, north].every(Number.isFinite)
      || south < -90 || north > 90 || south >= north) return tooLarge();

  const normalizedWest = normalizeLongitude(west);
  const normalizedEast = normalizeLongitude(east);
  const longitudeSpan = west <= east
    ? east - west
    : normalizedWest <= normalizedEast
      ? normalizedEast - normalizedWest
      : 180 - normalizedWest + normalizedEast + 180;
  if (longitudeSpan <= 0 || longitudeSpan > MAX_SPAN_DEGREES) return tooLarge();

  const roundedSouth = Math.max(-90, roundDown(south));
  const roundedNorth = Math.min(90, roundUp(north));
  if (roundedNorth <= roundedSouth || roundedNorth - roundedSouth > MAX_SPAN_DEGREES) return tooLarge();

  const longitudeParts = normalizedWest <= normalizedEast
    ? [{ west: normalizedWest, east: normalizedEast }]
    : [
      { west: normalizedWest, east: 180 },
      { west: -180, east: normalizedEast },
    ];
  const bounds = longitudeParts.filter(({ west: partWest, east: partEast }) => partWest < partEast).map(({ west: partWest, east: partEast }) => ({
    west: Math.max(-180, roundDown(partWest)),
    south: roundedSouth,
    east: Math.min(180, roundUp(partEast)),
    north: roundedNorth,
  }));
  if (bounds.some((bound) => bound.west >= bound.east
      || bound.east - bound.west > MAX_SPAN_DEGREES)) return tooLarge();

  return { kind: "ready", bounds };
}

export function viewportQueryKey(query: ViewportQueryResult): string {
  if (query.kind === "too-large") return "too-large";
  return query.bounds
    .map(({ west, south, east, north }) => [west, south, east, north].map((value) => value.toFixed(2)).join(","))
    .join("|");
}

export function groupReportsByLocation(reports: CommunityMapReport[]): CommunityMapReportGroup[] {
  const groups = new Map<string, CommunityMapReportGroup>();
  for (const report of reports) {
    const latitude = report.approximateLatitude;
    const longitude = report.approximateLongitude;
    const key = `${latitude.toFixed(2)},${longitude.toFixed(2)}`;
    const group = groups.get(key);
    if (group) group.reports.push(report);
    else groups.set(key, { latitude, longitude, reports: [report] });
  }
  return Array.from(groups.values());
}
