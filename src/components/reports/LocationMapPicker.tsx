import { useState } from "react";
import { MapContainer, TileLayer } from "react-leaflet";

const INITIAL_VIEW: [number, number] = [0, 0];
const INITIAL_ZOOM = 2;
const GEOAPIFY_STYLE = "osm-carto";
const GEOAPIFY_TILE_URL = `https://maps.geoapify.com/v1/tile/${GEOAPIFY_STYLE}/{z}/{x}/{y}.png`;
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Powered by <a href="https://www.geoapify.com/">Geoapify</a>';

export function LocationMapPicker() {
  const [tileError, setTileError] = useState(false);
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY?.trim();

  if (!apiKey) {
    return (
      <div
        role="status"
        className="flex h-64 items-center justify-center rounded-3xl border border-border bg-accent px-5 text-center text-sm text-muted-foreground sm:h-80"
      >
        The map is unavailable until VITE_GEOAPIFY_API_KEY is configured.
      </div>
    );
  }

  const tileUrl = `${GEOAPIFY_TILE_URL}?apiKey=${encodeURIComponent(apiKey)}`;

  return (
    <div
      role="region"
      aria-label="Lost report location map"
      className="relative isolate overflow-hidden rounded-3xl border border-border bg-accent"
    >
      <MapContainer
        center={INITIAL_VIEW}
        zoom={INITIAL_ZOOM}
        zoomControl={true}
        keyboard={true}
        scrollWheelZoom={false}
        className="h-64 w-full sm:h-80"
      >
        <TileLayer
          url={tileUrl}
          attribution={TILE_ATTRIBUTION}
          maxZoom={20}
          eventHandlers={{
            tileerror: () => setTileError(true),
            tileload: () => setTileError(false),
          }}
        />
      </MapContainer>
      {tileError ? (
        <p
          role="status"
          className="absolute inset-x-3 bottom-10 z-[1000] mx-auto w-fit rounded-xl border border-border bg-card/95 px-3 py-2 text-center text-xs font-semibold text-muted-foreground shadow-sm"
        >
          Map tiles could not be loaded. You can continue using the rest of the form.
        </p>
      ) : null}
      <p className="border-t border-border bg-card px-4 py-2 text-center text-xs text-muted-foreground">
        No location selected yet.
      </p>
    </div>
  );
}
