import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";

let geolocationDescriptor: PropertyDescriptor | undefined;

vi.mock("react-leaflet", () => ({
  MapContainer: ({
    children,
    center,
    zoom,
    zoomControl,
    keyboard,
    className,
  }: {
    children: ReactNode;
    center: [number, number];
    zoom: number;
    zoomControl?: boolean;
    keyboard?: boolean;
    className?: string;
  }) => (
    <div
      className={className}
      data-center={JSON.stringify(center)}
      data-testid="leaflet-map"
      data-zoom={zoom}
      data-zoom-control={zoomControl}
      data-keyboard={keyboard}
    >
      {children}
    </div>
  ),
  TileLayer: ({
    url,
    attribution,
    eventHandlers,
  }: {
    url: string;
    attribution: string;
    eventHandlers?: { tileerror?: () => void; tileload?: () => void };
  }) => (
    <div data-attribution={attribution} data-testid="tile-layer" data-url={url}>
      <button
        type="button"
        onClick={() => eventHandlers?.tileerror?.()}
        data-testid="simulate-tile-error"
      >
        Simulate tile error
      </button>
      <button
        type="button"
        onClick={() => eventHandlers?.tileload?.()}
        data-testid="simulate-tile-load"
      >
        Simulate tile load
      </button>
    </div>
  ),
  Marker: () => <div data-testid="leaflet-marker" />,
  Circle: () => <div data-testid="leaflet-circle" />,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  if (geolocationDescriptor) {
    Object.defineProperty(navigator, "geolocation", geolocationDescriptor);
  } else {
    Reflect.deleteProperty(navigator, "geolocation");
  }
  geolocationDescriptor = undefined;
});

describe("LocationMapPicker", () => {
  it("renders a navigable Geoapify map with the configured raster tiles", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(<LocationMapPicker />);

    const accessibleMap = screen.getByRole("region", { name: "Lost report location map" });
    const map = screen.getByTestId("leaflet-map");
    const tileLayer = screen.getByTestId("tile-layer");

    expect(accessibleMap).toContainElement(map);
    expect(map).toHaveAttribute("data-center", "[0,0]");
    expect(map).toHaveAttribute("data-zoom", "2");
    expect(map).toHaveAttribute("data-zoom-control", "true");
    expect(map).toHaveAttribute("data-keyboard", "true");
    expect(map).toHaveClass("h-64", "sm:h-80");
    expect(tileLayer).toHaveAttribute(
      "data-url",
      "https://maps.geoapify.com/v1/tile/osm-carto/{z}/{x}/{y}.png?apiKey=test-geoapify-key",
    );

    const attribution = tileLayer.getAttribute("data-attribution") ?? "";
    expect(attribution).toContain("Geoapify");
    expect(attribution).toContain("OpenStreetMap");
  });

  it("shows a controlled configuration message without a Geoapify key", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "");

    render(<LocationMapPicker />);

    expect(screen.getByRole("status")).toHaveTextContent(
      "The map is unavailable until VITE_GEOAPIFY_API_KEY is configured.",
    );
    expect(screen.queryByTestId("leaflet-map")).not.toBeInTheDocument();
  });

  it("reports tile loading errors without removing the map", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(<LocationMapPicker />);
    fireEvent.click(screen.getByTestId("simulate-tile-error"));

    expect(screen.getByRole("region", { name: "Lost report location map" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Map tiles could not be loaded. You can continue using the rest of the form.",
    );
  });

  it("starts with an orientative view and no report location selection", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(<LocationMapPicker />);

    expect(screen.getByTestId("leaflet-map")).toHaveAttribute("data-center", "[0,0]");
    expect(screen.queryByTestId("leaflet-marker")).not.toBeInTheDocument();
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(screen.getByText("No location selected yet.")).toBeInTheDocument();
  });

  it("does not request geolocation when the map mounts", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    geolocationDescriptor = Object.getOwnPropertyDescriptor(navigator, "geolocation");
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition },
    });

    render(<LocationMapPicker />);

    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("leaflet-map")).getByTestId("tile-layer"))
      .toBeInTheDocument();
  });
});
