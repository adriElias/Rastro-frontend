import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { StrictMode, useState, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LocationMapPicker } from "@/components/reports/LocationMapPicker";
import type { Coordinates } from "@/components/reports/locationValidation";

let geolocationDescriptor: PropertyDescriptor | undefined;
const leafletTestState = vi.hoisted(() => ({
  mapClickHandler: null as null | ((event: { latlng: { lat: number; lng: number } }) => void),
  markerIcons: [] as unknown[],
  mapListeners: new Map<string, Set<() => void>>(),
  map: {
    fitBounds: vi.fn(),
    getZoom: vi.fn(() => 12),
    setView: vi.fn(),
    on: vi.fn((event: string, handler: () => void) => {
      const listeners = leafletTestState.mapListeners.get(event) ?? new Set();
      listeners.add(handler);
      leafletTestState.mapListeners.set(event, listeners);
    }),
    off: vi.fn((event: string, handler: () => void) => {
      leafletTestState.mapListeners.get(event)?.delete(handler);
    }),
    fire: (event: string) => {
      leafletTestState.mapListeners.get(event)?.forEach((handler) => handler());
    },
  },
}));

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
  Marker: ({
    position,
    icon,
    title,
    keyboard,
  }: {
    position: [number, number];
    icon: { options: { className: string; html: string; iconAnchor: [number, number] } };
    title: string;
    keyboard: boolean;
  }) => {
    leafletTestState.markerIcons.push(icon);
    return (
      <div
        data-position={JSON.stringify(position)}
        data-icon-class={icon.options.className}
        data-icon-html={icon.options.html}
        data-icon-anchor={JSON.stringify(icon.options.iconAnchor)}
        data-title={title}
        data-keyboard={keyboard}
        data-testid="leaflet-marker"
      />
    );
  },
  Circle: ({ center, radius, pane, pathOptions }: {
    center: [number, number];
    radius: number;
    pane?: string;
    pathOptions: {
      color: string;
      fillColor: string;
      fillOpacity: number;
      weight: number;
      interactive: boolean;
    };
  }) => (
    <div
      data-testid="leaflet-circle"
      data-center={JSON.stringify(center)}
      data-radius={radius}
      data-pane={pane}
      data-path-options={JSON.stringify(pathOptions)}
    />
  ),
  useMapEvents: (handlers: {
    click?: (event: { latlng: { lat: number; lng: number } }) => void;
  }) => {
    leafletTestState.mapClickHandler = handlers.click ?? null;
    return null;
  },
  useMap: () => leafletTestState.map,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  leafletTestState.mapClickHandler = null;
  leafletTestState.markerIcons = [];
  leafletTestState.mapListeners.clear();
  leafletTestState.map.fitBounds.mockClear();
  leafletTestState.map.getZoom.mockClear();
  leafletTestState.map.setView.mockClear();
  leafletTestState.map.on.mockClear();
  leafletTestState.map.off.mockClear();
  vi.unstubAllGlobals();
  if (geolocationDescriptor) {
    Object.defineProperty(navigator, "geolocation", geolocationDescriptor);
  } else {
    Reflect.deleteProperty(navigator, "geolocation");
  }
  geolocationDescriptor = undefined;
});

function renderUnselectedPicker() {
  return render(
    <LocationMapPicker
      selectedLocation={null}
      searchRadiusKm={null}
      onLocationChange={vi.fn()}
    />,
  );
}

describe("LocationMapPicker", () => {
  it("renders a navigable Geoapify map with the configured raster tiles", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    renderUnselectedPicker();

    const accessibleMap = screen.getByRole("region", { name: "Lost report location map" });
    const map = screen.getByTestId("leaflet-map");
    const tileLayer = screen.getByTestId("tile-layer");

    expect(accessibleMap).toContainElement(map);
    expect(accessibleMap).toHaveClass("lost-report-map");
    expect(map).toHaveAttribute("data-center", "[41.3874,2.1686]");
    expect(map).toHaveAttribute("data-zoom", "12");
    expect(map).toHaveAttribute("data-zoom-control", "true");
    expect(map).toHaveAttribute("data-keyboard", "true");
    expect(map).toHaveClass("h-64", "sm:h-80");
    expect(tileLayer).toHaveAttribute(
      "data-url",
      "https://maps.geoapify.com/v1/tile/positron/{z}/{x}/{y}.png?apiKey=test-geoapify-key",
    );

    const attribution = tileLayer.getAttribute("data-attribution") ?? "";
    expect(attribution).toContain("Geoapify");
    expect(attribution).toContain("OpenStreetMap");
    expect(attribution).toContain("OpenMapTiles");
  });

  it("shows a controlled configuration message without a Geoapify key", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "");

    renderUnselectedPicker();

    expect(screen.getByRole("status")).toHaveTextContent(
      "The map is unavailable until VITE_GEOAPIFY_API_KEY is configured.",
    );
    expect(screen.queryByTestId("leaflet-map")).not.toBeInTheDocument();
  });

  it("centres on a selected location even before a search radius is chosen", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    render(<LocationMapPicker
      selectedLocation={{ latitude: 40.123457, longitude: -74.987654 }}
      searchRadiusKm={null}
      onLocationChange={vi.fn()}
    />);

    expect(leafletTestState.map.setView).toHaveBeenCalledWith(
      [40.123457, -74.987654], 14, { animate: false },
    );
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute("data-position", "[40.123457,-74.987654]");
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
  });

  it("removes a cleared search circle without moving the map or marker", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const location = { latitude: 40.123457, longitude: -74.987654 };
    const onLocationChange = vi.fn();
    const { rerender } = render(<LocationMapPicker
      selectedLocation={location}
      searchRadiusKm={5}
      onLocationChange={onLocationChange}
    />);
    const setViewCalls = leafletTestState.map.setView.mock.calls.length;
    expect(screen.getByTestId("leaflet-circle")).toBeInTheDocument();

    rerender(<LocationMapPicker
      selectedLocation={location}
      searchRadiusKm={null}
      onLocationChange={onLocationChange}
    />);

    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute("data-position", "[40.123457,-74.987654]");
    expect(leafletTestState.map.setView).toHaveBeenCalledTimes(setViewCalls);
  });

  it("reports tile loading errors without removing the map", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    renderUnselectedPicker();
    fireEvent.click(screen.getByTestId("simulate-tile-error"));

    expect(screen.getByRole("region", { name: "Lost report location map" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Map tiles could not be loaded. You can continue using the rest of the form.",
    );
  });

  it("starts with an orientative view and no report location selection", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    renderUnselectedPicker();

    expect(screen.getByTestId("leaflet-map")).toHaveAttribute(
      "data-center",
      "[41.3874,2.1686]",
    );
    expect(screen.queryByTestId("leaflet-marker")).not.toBeInTheDocument();
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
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

    renderUnselectedPicker();

    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(within(screen.getByTestId("leaflet-map")).getByTestId("tile-layer"))
      .toBeInTheDocument();
  });

  it("notifies the controlled owner when the user selects a map point", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();

    render(
      <LocationMapPicker
        selectedLocation={null}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );

    act(() => {
      leafletTestState.mapClickHandler?.({
        latlng: { lat: 41.4033876, lng: 2.1740349 },
      });
    });

    expect(onLocationChange).toHaveBeenCalledExactlyOnceWith({
      latitude: 41.403388,
      longitude: 2.174035,
    });
  });

  it("does not notify an invalid map point or replace the current marker", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 10, longitude: 20 }}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );

    act(() => {
      leafletTestState.mapClickHandler?.({ latlng: { lat: 90.0000001, lng: 21 } });
    });

    expect(onLocationChange).not.toHaveBeenCalled();
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute(
      "data-position",
      "[10,20]",
    );
  });

  it("renders one marker from controlled props and follows prop updates", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();
    const { rerender } = render(
      <LocationMapPicker
        selectedLocation={null}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );

    expect(screen.queryByTestId("leaflet-marker")).not.toBeInTheDocument();

    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );
    expect(screen.getAllByTestId("leaflet-marker")).toHaveLength(1);
    const marker = screen.getByTestId("leaflet-marker");
    expect(marker).toHaveAttribute("data-position", "[41,2]");
    expect(marker).toHaveAttribute("data-icon-class", "rastro-location-marker");
    expect(marker).toHaveAttribute("data-icon-anchor", "[22,46]");
    expect(marker).toHaveAttribute("data-title", "Selected report location");
    expect(marker).toHaveAttribute("data-keyboard", "true");
    const markerHtml = marker.getAttribute("data-icon-html") ?? "";
    expect(markerHtml).toContain("rastro-location-marker__paw");
    expect(markerHtml).toContain('aria-label="Selected report location"');
    expect(markerHtml).not.toContain("http");

    const firstMarkerIcon = leafletTestState.markerIcons.at(-1);
    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 42, longitude: 3 }}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );
    expect(screen.getAllByTestId("leaflet-marker")).toHaveLength(1);
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute("data-position", "[42,3]");
    expect(leafletTestState.markerIcons.at(-1)).toBe(firstMarkerIcon);
  });

  it("renders no circle when only a location or only a radius is selected", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();

    const { rerender } = render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={null}
        onLocationChange={onLocationChange}
      />,
    );
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();

    rerender(
      <LocationMapPicker
        selectedLocation={null}
        searchRadiusKm={5}
        onLocationChange={onLocationChange}
      />,
    );
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
  });

  it("renders one non-interactive circle in meters only when location and radius exist", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41.4, longitude: 2.17 }}
        searchRadiusKm={5}
        onLocationChange={onLocationChange}
      />,
    );

    const circles = screen.getAllByTestId("leaflet-circle");
    expect(circles).toHaveLength(1);
    expect(circles[0]).toHaveAttribute("data-center", "[41.4,2.17]");
    expect(circles[0]).toHaveAttribute("data-radius", "5000");
    expect(circles[0]).toHaveAttribute("data-pane", "overlayPane");
    expect(circles[0].getAttribute("data-path-options")).toContain('"color":"var(--primary)"');
    expect(circles[0].getAttribute("data-path-options")).toContain('"fillOpacity":0.12');
    expect(circles[0].getAttribute("data-path-options")).toContain('"weight":2');
    expect(circles[0].getAttribute("data-path-options")).toContain('"interactive":false');
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute("data-position", "[41.4,2.17]");
  });

  it("updates circle radius and center from controlled props without duplicating it", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();
    const { rerender } = render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={1}
        onLocationChange={onLocationChange}
      />,
    );

    expect(screen.getByTestId("leaflet-circle")).toHaveAttribute("data-radius", "1000");

    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 42, longitude: 3 }}
        searchRadiusKm={20}
        onLocationChange={onLocationChange}
      />,
    );

    expect(screen.getAllByTestId("leaflet-circle")).toHaveLength(1);
    expect(screen.getByTestId("leaflet-circle")).toHaveAttribute("data-center", "[42,3]");
    expect(screen.getByTestId("leaflet-circle")).toHaveAttribute("data-radius", "20000");
    expect(screen.getByTestId("leaflet-marker")).toHaveAttribute("data-position", "[42,3]");
  });

  it("does not render a circle for an invalid controlled radius", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={20.01}
        onLocationChange={vi.fn()}
      />,
    );

    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
  });

  it("does not fit bounds for an invalid controlled location", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 91, longitude: 2 }}
        searchRadiusKm={5}
        onLocationChange={vi.fn()}
      />,
    );

    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
    expect(screen.queryByTestId("leaflet-circle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("leaflet-marker")).not.toBeInTheDocument();
  });

  it("fits the full search area with padding and a maximum zoom when location and radius exist", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41.4, longitude: 2.17 }}
        searchRadiusKm={5}
        onLocationChange={vi.fn()}
      />,
    );

    expect(leafletTestState.map.fitBounds).toHaveBeenCalledOnce();
    const [bounds, options] = leafletTestState.map.fitBounds.mock.calls[0];
    expect(bounds.contains([41.4, 2.17])).toBe(true);
    expect(bounds.getNorthEast().lat).toBeGreaterThan(41.4);
    expect(bounds.getSouthWest().lat).toBeLessThan(41.4);
    expect(options).toMatchObject({
      padding: [24, 24],
      maxZoom: 16,
      animate: true,
    });
  });

  it("refits when the radius or selected location changes", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();
    const { rerender } = render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={1}
        onLocationChange={onLocationChange}
      />,
    );

    const firstBounds = leafletTestState.map.fitBounds.mock.calls[0][0];
    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={20}
        onLocationChange={onLocationChange}
      />,
    );
    const expandedBounds = leafletTestState.map.fitBounds.mock.calls[1][0];
    expect(expandedBounds.getNorthEast().lat - expandedBounds.getSouthWest().lat)
      .toBeGreaterThan(firstBounds.getNorthEast().lat - firstBounds.getSouthWest().lat);

    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 42, longitude: 3 }}
        searchRadiusKm={20}
        onLocationChange={onLocationChange}
      />,
    );
    expect(leafletTestState.map.fitBounds).toHaveBeenCalledTimes(3);
    expect(leafletTestState.map.fitBounds.mock.calls[2][0].getCenter().lat).toBeCloseTo(42, 2);
    expect(leafletTestState.map.fitBounds.mock.calls[2][0].getCenter().lng).toBeCloseTo(3, 2);
  });

  it("does not refit for unchanged effective values or manual map movement", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    const onLocationChange = vi.fn<(location: Coordinates) => void>();
    const { rerender } = render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={5}
        onLocationChange={onLocationChange}
      />,
    );

    expect(leafletTestState.map.fitBounds).toHaveBeenCalledOnce();
    leafletTestState.map.fitBounds.mockClear();
    leafletTestState.map.fire("moveend");
    leafletTestState.map.fire("zoomend");
    rerender(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={5}
        onLocationChange={onLocationChange}
      />,
    );

    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
    expect(leafletTestState.map.on).not.toHaveBeenCalled();
  });

  it("does not refit when an unrelated form field changes", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    function FormHarness() {
      const [title, setTitle] = useState("");
      return (
        <div>
          <input
            aria-label="Unrelated form field"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <LocationMapPicker
            selectedLocation={{ latitude: 41, longitude: 2 }}
            searchRadiusKm={5}
            onLocationChange={vi.fn()}
          />
        </div>
      );
    }

    render(<FormHarness />);
    expect(leafletTestState.map.fitBounds).toHaveBeenCalledOnce();
    leafletTestState.map.fitBounds.mockClear();

    fireEvent.change(screen.getByRole("textbox", { name: "Unrelated form field" }), {
      target: { value: "Pet title" },
    });

    expect(leafletTestState.map.fitBounds).not.toHaveBeenCalled();
  });

  it("does not animate fitBounds when reduced motion is preferred", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true }) as MediaQueryList),
    );

    render(
      <LocationMapPicker
        selectedLocation={{ latitude: 41, longitude: 2 }}
        searchRadiusKm={5}
        onLocationChange={vi.fn()}
      />,
    );

    expect(leafletTestState.map.fitBounds).toHaveBeenCalledOnce();
    expect(leafletTestState.map.fitBounds.mock.calls[0][1]).toMatchObject({
      animate: false,
      padding: [24, 24],
      maxZoom: 16,
    });
  });

  it("fits only once when mounted under React StrictMode", () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

    render(
      <StrictMode>
        <LocationMapPicker
          selectedLocation={{ latitude: 41, longitude: 2 }}
          searchRadiusKm={5}
          onLocationChange={vi.fn()}
        />
      </StrictMode>,
    );

    expect(leafletTestState.map.fitBounds).toHaveBeenCalledOnce();
  });
});
