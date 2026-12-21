/* eslint-disable react-refresh/only-export-components -- this module pairs its context provider with the context hook. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import type { Coordinates } from "@/components/reports/locationValidation";

type CommunityMapLocationContextValue = {
  location: Coordinates | null;
  isLoading: boolean;
  error: string | null;
  requestInitialLocation: () => void;
  requestCurrentLocation: () => void;
  cancelPendingRequest: () => void;
};

const CommunityMapLocationContext = createContext<CommunityMapLocationContextValue | null>(null);

export function CommunityMapLocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<Coordinates | null>(null);
  const initialRequestStarted = useRef(false);
  const initialRequestTimer = useRef<number | null>(null);
  const onLocation = useCallback((coordinates: Coordinates) => setLocation(coordinates), []);
  const {
    isLoading,
    error,
    requestCurrentLocation,
    cancelPendingRequest: cancelPendingRequestFromHook,
  } = useCurrentLocation(onLocation);
  useEffect(() => () => {
    if (initialRequestTimer.current !== null) {
      window.clearTimeout(initialRequestTimer.current);
      initialRequestTimer.current = null;
      initialRequestStarted.current = false;
    }
  }, []);
  const requestInitialLocation = useCallback(() => {
    if (initialRequestStarted.current) return;
    initialRequestStarted.current = true;
    // Let StrictMode finish its development-only effect replay before starting native geolocation.
    initialRequestTimer.current = window.setTimeout(() => {
      initialRequestTimer.current = null;
      requestCurrentLocation();
    }, 0);
  }, [requestCurrentLocation]);
  const cancelPendingRequest = useCallback(() => {
    if (initialRequestTimer.current !== null) {
      window.clearTimeout(initialRequestTimer.current);
      initialRequestTimer.current = null;
    }
    cancelPendingRequestFromHook();
  }, [cancelPendingRequestFromHook]);
  const value = useMemo(() => ({
    location,
    isLoading,
    error,
    requestInitialLocation,
    requestCurrentLocation,
    cancelPendingRequest,
  }), [location, isLoading, error, requestInitialLocation, requestCurrentLocation, cancelPendingRequest]);

  return (
    <CommunityMapLocationContext.Provider value={value}>
      {children}
    </CommunityMapLocationContext.Provider>
  );
}

export function useCommunityMapLocation() {
  const context = useContext(CommunityMapLocationContext);
  if (!context) throw new Error("CommunityMap must be rendered inside CommunityMapLocationProvider");
  return context;
}
