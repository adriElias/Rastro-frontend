import { useState } from "react";
import L, { type LeafletMouseEvent } from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import markerIconUrl from "leaflet/dist/images/marker-icon.png";
import markerIconRetinaUrl from "leaflet/dist/images/marker-icon-2x.png";
import markerShadowUrl from "leaflet/dist/images/marker-shadow.png";
import {
  normalizeCoordinates,
  type Coordinates,
} from "@/components/reports/locationValidation";

const INITIAL_VIEW: [number, number] = [41.3874, 2.1686];
const INITIAL_ZOOM = 12;
const GEOAPIFY_STYLE = "osm-carto";
const GEOAPIFY_TILE_URL = `https://maps.geoapify.com/v1/tile/${GEOAPIFY_STYLE}/{z}/{x}/{y}.png`;
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | Powered by <a href="https://www.geoapify.com/">Geoapify</a>';

const locationMarkerIcon = L.icon({
  iconUrl: markerIconUrl,
  iconRetinaUrl: markerIconRetinaUrl,
  shadowUrl: markerShadowUrl,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  tooltipAnchor: [16, -28],
  shadowSize: [41, 41],
});

type LocationMapPickerProps = {
  selectedLocation: Coordinates | null;
  onLocationChange: (location: Coordinates) => void;
};

function MapLocationClickHandler({
  onLocationChange,
}: {
  onLocationChange: LocationMapPickerProps["onLocationChange"];
}) {
  useMapEvents({
    click: (event: LeafletMouseEvent) => {
      const location = normalizeCoordinates(event.latlng.lat, event.latlng.lng);
      if (location) onLocationChange(location);
    },
  });

  return null;
}

export function LocationMapPicker({
  selectedLocation,
  onLocationChange,
}: LocationMapPickerProps) {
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
        <MapLocationClickHandler onLocationChange={onLocationChange} />
        <TileLayer
          url={tileUrl}
          attribution={TILE_ATTRIBUTION}
          maxZoom={20}
          eventHandlers={{
            tileerror: () => setTileError(true),
            tileload: () => setTileError(false),
          }}
        />
        {selectedLocation ? (
          <Marker
            position={[selectedLocation.latitude, selectedLocation.longitude]}
            icon={locationMarkerIcon}
          />
        ) : null}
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
        {selectedLocation
          ? `Selected location: ${selectedLocation.latitude.toFixed(6)}, ${selectedLocation.longitude.toFixed(6)}`
          : "No location selected yet."}
      </p>
    </div>
  );
}
