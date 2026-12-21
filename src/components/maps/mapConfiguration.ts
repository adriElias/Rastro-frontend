export const GEOAPIFY_STYLE = "positron";
export const MAP_TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> | Powered by <a href="https://www.geoapify.com/">Geoapify</a>';

export function getGeoapifyApiKey(): string | null {
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY?.trim();
  return apiKey || null;
}

export function getGeoapifyTileUrl(apiKey: string): string {
  return `https://maps.geoapify.com/v1/tile/${GEOAPIFY_STYLE}/{z}/{x}/{y}.png?apiKey=${encodeURIComponent(apiKey)}`;
}
