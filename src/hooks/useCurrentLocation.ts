import { useCallback, useEffect, useRef, useState } from "react";
import { normalizeCoordinates, type Coordinates } from "@/components/reports/locationValidation";

export type CurrentLocationState = {
  isLoading: boolean;
  error: CurrentLocationError | null;
  requestCurrentLocation: () => void;
  cancelPendingRequest: () => void;
};

export type CurrentLocationError =
  | "secureContext"
  | "unsupported"
  | "invalidCoordinates"
  | "permissionDenied"
  | "timeout"
  | "unavailable";

function errorCode(code: number): CurrentLocationError {
  if (code === 1) return "permissionDenied";
  if (code === 3) return "timeout";
  return "unavailable";
}

export function useCurrentLocation(onLocation: (coordinates: Coordinates) => void): CurrentLocationState {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<CurrentLocationError | null>(null);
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
      setError("secureContext");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation
        || typeof navigator.geolocation.getCurrentPosition !== "function") {
      setError("unsupported");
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
          setError("invalidCoordinates");
          return;
        }
        onLocation(coordinates);
      },
      (positionError) => {
        if (!mountedRef.current || activeRequestIdRef.current !== requestId) return;
        activeRequestIdRef.current = null;
        setIsLoading(false);
        setError(errorCode(positionError.code));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }, [onLocation]);

  return { isLoading, error, requestCurrentLocation, cancelPendingRequest };
}
