import { useEffect, useRef, useState } from "react";
import L, { type LeafletMouseEvent, type PathOptions } from "leaflet";
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import {
  normalizeCoordinates,
  normalizeSearchRadiusKm,
  type Coordinates,
} from "@/components/reports/locationValidation";
import "@/components/reports/LocationMapPicker.css";

const INITIAL_VIEW: [number, number] = [41.3874, 2.1686];
const INITIAL_ZOOM = 12;
const GEOAPIFY_STYLE = "positron";
const GEOAPIFY_TILE_URL = `https://maps.geoapify.com/v1/tile/${GEOAPIFY_STYLE}/{z}/{x}/{y}.png`;
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors | &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> | Powered by <a href="https://www.geoapify.com/">Geoapify</a>';
const SEARCH_RADIUS_PATH_OPTIONS: PathOptions = {
  color: "var(--primary)",
  fillColor: "var(--primary)",
  fillOpacity: 0.12,
  opacity: 0.7,
  weight: 2,
  interactive: false,
};

const locationMarkerMarkup =
  '<span class="rastro-location-marker__pin" role="img" aria-label="Selected report location"><span class="rastro-location-marker__paw" aria-hidden="true"></span></span>';

const locationMarkerIcon = L.divIcon({
  className: "rastro-location-marker",
  html: locationMarkerMarkup,
  iconSize: [44, 48],
  iconAnchor: [22, 46],
});

type LocationMapPickerProps = {
  selectedLocation: Coordinates | null;
  searchRadiusKm: number | null;
  onLocationChange: (location: Coordinates) => void;
  maxSearchRadiusKm?: number;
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

type SearchAreaViewportControllerProps = {
  latitude: number;
  longitude: number;
  radiusMeters: number;
};

function SearchAreaViewportController({
  latitude,
  longitude,
  radiusMeters,
}: SearchAreaViewportControllerProps) {
  const map = useMap();
  const lastFitRef = useRef<{
    map: typeof map;
    latitude: number;
    longitude: number;
    radiusMeters: number;
  } | null>(null);

  useEffect(() => {
    const previousFit = lastFitRef.current;
    if (
      previousFit?.map === map &&
      previousFit.latitude === latitude &&
      previousFit.longitude === longitude &&
      previousFit.radiusMeters === radiusMeters
    ) {
      return;
    }

    const bounds = L.latLng(latitude, longitude).toBounds(radiusMeters * 2);
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

    lastFitRef.current = { map, latitude, longitude, radiusMeters };
    map.fitBounds(bounds, {
      padding: [24, 24],
      maxZoom: 16,
      animate: !prefersReducedMotion,
      duration: prefersReducedMotion ? 0 : 0.35,
    });
  }, [map, latitude, longitude, radiusMeters]);

  return null;
}

function SelectedLocationViewportController({
  location,
  hasSearchRadius,
}: {
  location: Coordinates;
  hasSearchRadius: boolean;
}) {
  const map = useMap();
  const { latitude, longitude } = location;
  const lastLocationRef = useRef<Coordinates | null>(null);

  useEffect(() => {
    if (lastLocationRef.current?.latitude === latitude
        && lastLocationRef.current.longitude === longitude) return;
    lastLocationRef.current = { latitude, longitude };
    if (hasSearchRadius) return;
    map.setView([latitude, longitude], Math.max(map.getZoom(), 14), { animate: false });
  }, [hasSearchRadius, latitude, longitude, map]);

  return null;
}

export function LocationMapPicker({
  selectedLocation,
  searchRadiusKm,
  onLocationChange,
  maxSearchRadiusKm = 20,
}: LocationMapPickerProps) {
  const [tileError, setTileError] = useState(false);
  const apiKey = import.meta.env.VITE_GEOAPIFY_API_KEY?.trim();
  const mapLocation = selectedLocation
    ? normalizeCoordinates(selectedLocation.latitude, selectedLocation.longitude)
    : null;
  const validSearchRadiusKm =
    searchRadiusKm === null ? null : normalizeSearchRadiusKm(searchRadiusKm, maxSearchRadiusKm);
  const searchRadiusMeters =
    validSearchRadiusKm === null ? null : validSearchRadiusKm * 1000;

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
      className="lost-report-map relative isolate overflow-hidden rounded-3xl border border-border bg-accent"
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
        {mapLocation ? (
          <SelectedLocationViewportController
            location={mapLocation}
            hasSearchRadius={searchRadiusMeters !== null}
          />
        ) : null}
        {mapLocation && searchRadiusMeters !== null ? (
          <>
            <Circle
              center={[mapLocation.latitude, mapLocation.longitude]}
              radius={searchRadiusMeters}
              pane="overlayPane"
              pathOptions={SEARCH_RADIUS_PATH_OPTIONS}
            />
            <SearchAreaViewportController
              latitude={mapLocation.latitude}
              longitude={mapLocation.longitude}
              radiusMeters={searchRadiusMeters}
            />
          </>
        ) : null}
        {mapLocation ? (
          <Marker
            position={[mapLocation.latitude, mapLocation.longitude]}
            icon={locationMarkerIcon}
            title="Selected report location"
            keyboard={true}
            pane="markerPane"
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
        {mapLocation
          ? `Selected location: ${mapLocation.latitude.toFixed(6)}, ${mapLocation.longitude.toFixed(6)}`
          : "No location selected yet."}
      </p>
    </div>
  );
}
