import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Coordinates } from "@/components/reports/locationValidation";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";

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
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition } as unknown as Geolocation,
  });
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

function LocationProbe({ onLocation }: { onLocation: (coordinates: Coordinates) => void }) {
  const currentLocation = useCurrentLocation(onLocation);
  return (
    <div>
      <button type="button" onClick={currentLocation.requestCurrentLocation}>Request location</button>
      <button type="button" onClick={currentLocation.cancelPendingRequest}>Select manually</button>
      <span data-testid="loading">{String(currentLocation.isLoading)}</span>
      {currentLocation.error ? <p role="alert">{currentLocation.error}</p> : null}
    </div>
  );
}

afterEach(() => {
  cleanup();
  restoreGeolocation?.();
  vi.restoreAllMocks();
});

describe("useCurrentLocation", () => {
  it("normalizes coordinates and ignores callbacks invalidated by a later manual selection", () => {
    const geo = mockGeolocation();
    const onLocation = vi.fn();
    render(<LocationProbe onLocation={onLocation} />);

    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    expect(screen.getByTestId("loading")).toHaveTextContent("true");
    act(() => geo.successCallbacks[0]?.({
      coords: { latitude: 41.4033884, longitude: 2.1740354 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(onLocation).toHaveBeenLastCalledWith({ latitude: 41.403388, longitude: 2.174035 });
    expect(screen.getByTestId("loading")).toHaveTextContent("false");

    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    fireEvent.click(screen.getByRole("button", { name: "Select manually" }));
    act(() => geo.successCallbacks[1]?.({
      coords: { latitude: 40, longitude: 1 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(onLocation).toHaveBeenCalledOnce();
    expect(geo.getCurrentPosition).toHaveBeenCalledTimes(2);
  });

  it.each([
    [1, /permission was denied/i],
    [2, /location is unavailable/i],
    [3, /timed out/i],
  ])("shows a recoverable message for native geolocation error %s", (code, message) => {
    const geo = mockGeolocation();
    const onLocation = vi.fn();
    render(<LocationProbe onLocation={onLocation} />);
    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    act(() => geo.errorCallbacks[0]?.({ code, message: "native failure" } as GeolocationPositionError));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(onLocation).not.toHaveBeenCalled();
  });

  it("handles unsupported and insecure contexts without requesting browser location", () => {
    const geo = mockGeolocation();
    const onLocation = vi.fn();
    render(<LocationProbe onLocation={onLocation} />);
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: false });
    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/secure browser context/i);
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();

    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: undefined });
    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/does not support location access/i);
    expect(geo.getCurrentPosition).not.toHaveBeenCalled();
  });

  it("rejects invalid coordinates and ignores success after unmount", () => {
    const geo = mockGeolocation();
    const onLocation = vi.fn();
    const { unmount } = render(<LocationProbe onLocation={onLocation} />);
    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    act(() => geo.successCallbacks[0]?.({
      coords: { latitude: 91, longitude: 1 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(screen.getByRole("alert")).toHaveTextContent(/invalid coordinates/i);
    expect(onLocation).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Request location" }));
    unmount();
    act(() => geo.successCallbacks[1]?.({
      coords: { latitude: 40, longitude: 1 } as GeolocationCoordinates,
      timestamp: Date.now(),
    } as GeolocationPosition));
    expect(onLocation).not.toHaveBeenCalled();
  });

  it("does not start duplicate concurrent requests", () => {
    const geo = mockGeolocation();
    render(<LocationProbe onLocation={vi.fn()} />);
    const request = screen.getByRole("button", { name: "Request location" });
    act(() => {
      fireEvent.click(request);
      fireEvent.click(request);
    });
    expect(geo.getCurrentPosition).toHaveBeenCalledOnce();
    expect(screen.getByTestId("loading")).toHaveTextContent("true");
  });
});
