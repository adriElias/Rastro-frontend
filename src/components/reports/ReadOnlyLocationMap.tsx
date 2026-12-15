import { useState } from "react";
import { Circle, CircleMarker, MapContainer, TileLayer } from "react-leaflet";
import type { Coordinates } from "@/components/reports/locationValidation";
import "@/components/reports/LocationMapPicker.css";

const TILE_URL = "https://maps.geoapify.com/v1/tile/positron/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | &copy; <a href="https://www.geoapify.com/">Geoapify</a>';

export function ReadOnlyLocationMap({ location, radiusKm }: { location: Coordinates; radiusKm: number }) {
  const [tileError, setTileError] = useState(false);
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY?.trim();

  if (!apiKey) {
    return <p className="rounded-3xl border border-border bg-accent p-8 text-center text-sm text-muted-foreground">The approximate map is unavailable until VITE_GEOAPIFY_API_KEY is configured.</p>;
  }

  return (
    <div className="lost-report-map overflow-hidden rounded-3xl border border-border bg-accent">
      <MapContainer
        center={[location.latitude, location.longitude]}
        zoom={12}
        zoomControl
        dragging={false}
        scrollWheelZoom={false}
        doubleClickZoom={false}
        keyboard={false}
        className="h-72 w-full"
      >
        <TileLayer
          url={`${TILE_URL}?apiKey=${encodeURIComponent(apiKey)}`}
          attribution={ATTRIBUTION}
          maxZoom={20}
          eventHandlers={{ tileerror: () => setTileError(true), tileload: () => setTileError(false) }}
        />
        <Circle center={[location.latitude, location.longitude]} radius={radiusKm * 1000} pathOptions={{ color: "var(--primary)", fillColor: "var(--primary)", fillOpacity: 0.12 }} />
        <CircleMarker center={[location.latitude, location.longitude]} radius={7} pathOptions={{ color: "white", fillColor: "var(--primary)", fillOpacity: 1, weight: 3 }} />
      </MapContainer>
      <div className="border-t border-border bg-card px-4 py-3 text-center text-xs text-muted-foreground">
        <p>Approximate area only · coordinates rounded to two decimal places</p>
        <p className="mt-1">Search radius: {radiusKm} km</p>
        {tileError ? <p role="status" className="mt-1">Map tiles could not be loaded.</p> : null}
      </div>
    </div>
  );
}
