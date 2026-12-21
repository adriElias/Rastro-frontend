import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle, LocateFixed, RefreshCw } from "lucide-react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { CommunityMapFilter, CommunityMapReports } from "@/services/communityMap";
import { getCommunityMapReports } from "@/services/communityMap";
import {
  getViewportQueries,
  groupReportsByLocation,
  viewportQueryKey,
  type CommunityMapReport,
} from "@/components/community-map/geography";
import { useCommunityMapLocation } from "@/components/community-map/CommunityMapLocationContext";
import { CommunityReportMarker } from "@/components/community-map/CommunityReportMarker";
import { currentLocationIcon } from "@/components/community-map/communityMapIcons";
import { getGeoapifyApiKey, getGeoapifyTileUrl, MAP_TILE_ATTRIBUTION } from "@/components/maps/mapConfiguration";
import "@/components/community-map/CommunityMap.css";
import { useTranslation } from "react-i18next";

const DEFAULT_VIEW: [number, number] = [41.3874, 2.1686];
const INITIAL_ZOOM = 13;
const REQUEST_DEBOUNCE_MS = 300;

type MapLoadState = {
  reports: CommunityMapReport[];
  isLoading: boolean;
  error: "request" | null;
  isTooLarge: boolean;
  limitReached: boolean;
};

function initialLoadState(): MapLoadState {
  return { reports: [], isLoading: true, error: null, isTooLarge: false, limitReached: false };
}

function MapRequestController({
  filter,
  refreshToken,
  onLoadState,
}: {
  filter: CommunityMapFilter;
  refreshToken: number;
  onLoadState: (state: MapLoadState) => void;
}) {
  const map = useMap();
  const location = useCommunityMapLocation();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeRequestRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const lastRequestKeyRef = useRef<string | null>(null);
  const filterRef = useRef(filter);
  useEffect(() => { filterRef.current = filter; }, [filter]);

  const requestViewport = useCallback(async (force: boolean) => {
    const mapBounds = map.getBounds();
    const query = getViewportQueries({
      west: mapBounds.getWest(),
      south: mapBounds.getSouth(),
      east: mapBounds.getEast(),
      north: mapBounds.getNorth(),
    });
    const filterValue = filterRef.current;
    if (query.kind === "too-large") {
      requestIdRef.current += 1;
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      lastRequestKeyRef.current = `too-large:${filterValue}`;
      onLoadState({ reports: [], isLoading: false, error: null, isTooLarge: true, limitReached: false });
      return;
    }

    const key = `${filterValue}:${viewportQueryKey(query)}`;
    if (!force && lastRequestKeyRef.current === key) return;
    lastRequestKeyRef.current = key;
    const requestId = ++requestIdRef.current;
    activeRequestRef.current?.abort();
    const controller = new AbortController();
    activeRequestRef.current = controller;
    onLoadState({ reports: [], isLoading: true, error: null, isTooLarge: false, limitReached: false });

    try {
      const result: CommunityMapReports = await getCommunityMapReports(query, filterValue, controller.signal);
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      onLoadState({ ...result, isLoading: false, error: null, isTooLarge: false });
    } catch {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      onLoadState({
        reports: [],
        isLoading: false,
        error: "request",
        isTooLarge: false,
        limitReached: false,
      });
    }
  }, [map, onLoadState]);

  useMapEvents({
    movestart: () => {
      location.cancelPendingRequest();
      if (timerRef.current) clearTimeout(timerRef.current);
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      requestIdRef.current += 1;
      lastRequestKeyRef.current = null;
    },
    zoomstart: () => {
      location.cancelPendingRequest();
      if (timerRef.current) clearTimeout(timerRef.current);
      activeRequestRef.current?.abort();
      activeRequestRef.current = null;
      requestIdRef.current += 1;
      lastRequestKeyRef.current = null;
    },
    moveend: () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => { void requestViewport(false); }, REQUEST_DEBOUNCE_MS);
    },
    zoomend: () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => { void requestViewport(false); }, REQUEST_DEBOUNCE_MS);
    },
  });

  useEffect(() => {
    void requestViewport(true);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      activeRequestRef.current?.abort();
      requestIdRef.current += 1;
    };
  }, [filter, refreshToken, requestViewport]);

  return null;
}

function CommunityMapContents({
  filter,
  refreshToken,
  recenterToken,
  reports,
  onLoadState,
}: {
  filter: CommunityMapFilter;
  refreshToken: number;
  recenterToken: number;
  reports: CommunityMapReport[];
  onLoadState: (state: MapLoadState) => void;
}) {
  const map = useMap();
  const { t } = useTranslation("map");
  const { location, requestInitialLocation } = useCommunityMapLocation();

  useEffect(() => {
    requestInitialLocation();
    const resize = window.setTimeout(() => map.invalidateSize(), 0);
    return () => window.clearTimeout(resize);
  }, [map, requestInitialLocation]);

  useEffect(() => {
    if (!location) return;
    map.setView([location.latitude, location.longitude], INITIAL_ZOOM, { animate: false });
  }, [location, map]);

  useEffect(() => {
    if (!location || recenterToken === 0) return;
    const prefersReducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    map.setView([location.latitude, location.longitude], INITIAL_ZOOM, { animate: !prefersReducedMotion });
  }, [location, map, recenterToken]);

  const groups = groupReportsByLocation(reports);
  return (
    <>
      <MapRequestController filter={filter} refreshToken={refreshToken} onLoadState={onLoadState} />
      {location ? (
        <Marker
          position={[location.latitude, location.longitude]}
          icon={currentLocationIcon}
          title={t("location.current")}
          alt={t("location.current")}
          keyboard
          zIndexOffset={1000}
        />
      ) : null}
      {groups.map((group) => (
        <CommunityReportMarker key={`${group.latitude.toFixed(2)},${group.longitude.toFixed(2)}`} group={group} />
      ))}
    </>
  );
}

export function CommunityMap({
  filter = "ALL",
  compact = false,
}: {
  filter?: CommunityMapFilter;
  compact?: boolean;
}) {
  const { t } = useTranslation("map");
  const apiKey = getGeoapifyApiKey();
  const location = useCommunityMapLocation();
  const [tileError, setTileError] = useState(false);
  const [refreshToken, setRefreshToken] = useState(0);
  const [recenterToken, setRecenterToken] = useState(0);
  const [loadState, setLoadState] = useState<MapLoadState>(initialLoadState);
  const onLoadState = useCallback((state: MapLoadState) => setLoadState(state), []);

  if (!apiKey) {
    return (
      <div role="status" className="rastro-community-map__unavailable">
        {t("errors.unavailable", { keyName: "VITE_GEOAPIFY_API_KEY" })}
      </div>
    );
  }

  return (
    <div className={`rastro-community-map ${compact ? "rastro-community-map--compact" : ""}`} role="region" aria-label={t("region")}>
      <MapContainer
        center={location.location ? [location.location.latitude, location.location.longitude] : DEFAULT_VIEW}
        zoom={INITIAL_ZOOM}
        minZoom={3}
        maxZoom={20}
        zoomControl
        keyboard
        scrollWheelZoom={!compact}
        className="rastro-community-map__leaflet"
      >
        <TileLayer
          url={getGeoapifyTileUrl(apiKey)}
          attribution={MAP_TILE_ATTRIBUTION}
          maxZoom={20}
          eventHandlers={{ tileerror: () => setTileError(true), tileload: () => setTileError(false) }}
        />
        <CommunityMapContents filter={filter} refreshToken={refreshToken} recenterToken={recenterToken}
          reports={loadState.reports} onLoadState={onLoadState} />
      </MapContainer>

      <div className="rastro-community-map__controls">
        <button type="button" className="rastro-community-map__control" aria-label={t("controls.recenter")}
          aria-busy={location.isLoading}
          onClick={() => {
            if (location.location) {
              setRecenterToken((value) => value + 1);
            } else {
              location.requestCurrentLocation();
            }
          }}>
          {location.isLoading ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <LocateFixed className="size-5" aria-hidden="true" />}
        </button>
        <button type="button" className="rastro-community-map__control" aria-label={t("controls.refresh")}
          onClick={() => setRefreshToken((value) => value + 1)}>
          <RefreshCw className="size-5" aria-hidden="true" />
        </button>
      </div>

      {location.error ? <p className="rastro-community-map__location-error" role="status">{t(`location.errors.${location.error}`)}</p> : null}
      {loadState.isLoading ? <p className="rastro-community-map__notice" role="status"><LoaderCircle className="mr-2 inline size-4 animate-spin" aria-hidden="true" />{t("states.loading")}</p> : null}
      {loadState.isTooLarge ? <p className="rastro-community-map__notice" role="status">{t("states.zoom")}</p> : null}
      {!loadState.isLoading && !loadState.isTooLarge && !loadState.error && loadState.reports.length === 0
        ? <p className="rastro-community-map__notice" role="status">{t("states.empty")}</p> : null}
      {loadState.error ? <p className="rastro-community-map__notice rastro-community-map__notice--error" role="alert">{t("errors.request")}</p> : null}
      {loadState.limitReached ? (
        <p className="rastro-community-map__notice rastro-community-map__notice--limit" role="status">
          {t("states.limit")}
        </p>
      ) : null}
      {tileError ? <p className="rastro-community-map__tile-error" role="status">{t("states.tilesError")}</p> : null}
    </div>
  );
}
