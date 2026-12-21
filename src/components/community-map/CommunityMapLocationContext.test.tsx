import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { StrictMode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityMapLocationProvider, useCommunityMapLocation } from "@/components/community-map/CommunityMapLocationContext";

let restoreGeolocation: (() => void) | null = null;

function mockGeolocation() {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  const secureDescriptor = Object.getOwnPropertyDescriptor(window, "isSecureContext");
  const successCallbacks: PositionCallback[] = [];
  const errorCallbacks: PositionErrorCallback[] = [];
  const getCurrentPosition = vi.fn((success: PositionCallback, error?: PositionErrorCallback) => {
    successCallbacks.push(success);
    if (error) errorCallbacks.push(error);
  });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition } });
  Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
  restoreGeolocation = () => {
    if (navigatorDescriptor) Object.defineProperty(navigator, "geolocation", navigatorDescriptor);
    else delete (navigator as Navigator & { geolocation?: Geolocation }).geolocation;
    if (secureDescriptor) Object.defineProperty(window, "isSecureContext", secureDescriptor);
    else delete (window as Window & { isSecureContext?: boolean }).isSecureContext;
    restoreGeolocation = null;
  };
  return { getCurrentPosition, successCallbacks, errorCallbacks };
}

function LocationControls() {
  const location = useCommunityMapLocation();
  return (
    <div>
      <button type="button" onClick={location.requestInitialLocation}>Initialize map location</button>
      <button type="button" onClick={location.requestCurrentLocation}>Recenter manually</button>
      <button type="button" onClick={location.cancelPendingRequest}>Move map manually</button>
      <output>{location.location ? `${location.location.latitude},${location.location.longitude}` : "No current location"}</output>
      {location.error ? <p role="status">{location.error}</p> : null}
    </div>
  );
}

afterEach(() => {
  cleanup();
  restoreGeolocation?.();
  vi.restoreAllMocks();
});

describe("CommunityMapLocationProvider", () => {
  it("reuses one automatic location request across Home and map-page mounts and ignores a delayed callback after manual movement", async () => {
    const geo = mockGeolocation();
    function App() {
      const [mapPage, setMapPage] = useState(false);
      return (
        <CommunityMapLocationProvider>
          <button type="button" onClick={() => setMapPage((value) => !value)}>Switch map page</button>
          {mapPage ? <LocationControls key="map" /> : <LocationControls key="home" />}
        </CommunityMapLocationProvider>
      );
    }
    render(<StrictMode><App /></StrictMode>);

    fireEvent.click(screen.getByRole("button", { name: "Initialize map location" }));
    await waitFor(() => expect(geo.getCurrentPosition).toHaveBeenCalledOnce());
    act(() => geo.successCallbacks[0]?.({
      coords: { latitude: 40.7, longitude: -73.9 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(screen.getByText("40.7,-73.9")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Switch map page" }));
    fireEvent.click(screen.getByRole("button", { name: "Initialize map location" }));
    expect(geo.getCurrentPosition).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Recenter manually" }));
    fireEvent.click(screen.getByRole("button", { name: "Move map manually" }));
    act(() => geo.successCallbacks[1]?.({
      coords: { latitude: 41.3, longitude: 2.1 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(screen.getByText("40.7,-73.9")).toBeInTheDocument();
  });

  it("exposes permission denial and keeps location unset", async () => {
    const geo = mockGeolocation();
    render(<CommunityMapLocationProvider><LocationControls /></CommunityMapLocationProvider>);

    fireEvent.click(screen.getByRole("button", { name: "Initialize map location" }));
    await waitFor(() => expect(geo.getCurrentPosition).toHaveBeenCalledOnce());
    act(() => geo.errorCallbacks[0]?.({ code: 1, message: "denied" } as GeolocationPositionError));

    expect(screen.getByText(/permission was denied/i)).toBeInTheDocument();
    expect(screen.getByText("No current location")).toBeInTheDocument();
  });
});
