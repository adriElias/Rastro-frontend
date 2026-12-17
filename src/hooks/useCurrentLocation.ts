import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeCoordinates, type Coordinates } from "@/components/reports/locationValidation";

export type CurrentLocationState = {
  isLoading: boolean;
  error: string | null;
  requestCurrentLocation: () => void;
  cancelPendingRequest: () => void;
};

function errorMessage(code: number): string {
  if (code === 1) return "Location permission was denied. Allow location access or select a place on the map.";
  if (code === 3) return "The location request timed out. Try again or select a place on the map.";
  return "Your location is unavailable right now. Try again or select a place on the map.";
}

export function useCurrentLocation(onLocation: (coordinates: Coordinates) => void): CurrentLocationState {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(false);
  const nextRequestIdRef = useRef(0);
  const activeRequestIdRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      activeRequestIdRef.current = null;
      nextRequestIdRef.current += 1;
    };
  }, []);

  const cancelPendingRequest = useCallback(() => {
    activeRequestIdRef.current = null;
    nextRequestIdRef.current += 1;
    setIsLoading(false);
    setError(null);
  }, []);

  const requestCurrentLocation = useCallback(() => {
    if (activeRequestIdRef.current !== null) return;
    setError(null);

    if (typeof window === "undefined" || window.isSecureContext === false) {
      setError("Location access requires a secure browser context (HTTPS or localhost). Select a place on the map instead.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation
        || typeof navigator.geolocation.getCurrentPosition !== "function") {
      setError("This browser does not support location access. Select a place on the map instead.");
      return;
    }

    const requestId = ++nextRequestIdRef.current;
    activeRequestIdRef.current = requestId;
    setIsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!mountedRef.current || activeRequestIdRef.current !== requestId) return;
        activeRequestIdRef.current = null;
        setIsLoading(false);
        const coordinates = normalizeCoordinates(position.coords.latitude, position.coords.longitude);
        if (!coordinates) {
          setError("Your browser returned invalid coordinates. Select a place on the map instead.");
          return;
        }
        onLocation(coordinates);
      },
      (positionError) => {
        if (!mountedRef.current || activeRequestIdRef.current !== requestId) return;
        activeRequestIdRef.current = null;
        setIsLoading(false);
        setError(errorMessage(positionError.code));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }, [onLocation]);

  return { isLoading, error, requestCurrentLocation, cancelPendingRequest };
}
