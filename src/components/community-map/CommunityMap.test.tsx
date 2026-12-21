import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { CommunityMap } from "@/components/community-map/CommunityMap";
import type { CommunityMapReport } from "@/components/community-map/geography";
import { i18n } from "@/i18n";
import type { CurrentLocationError } from "@/hooks/useCurrentLocation";

const leafletState = vi.hoisted(() => {
  const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
  const bounds = { west: 2.165, south: 41.385, east: 2.174, north: 41.394 };
  const map = {
    getBounds: vi.fn(() => ({
      getWest: () => bounds.west,
      getSouth: () => bounds.south,
      getEast: () => bounds.east,
      getNorth: () => bounds.north,
    })),
    on: vi.fn((eventOrHandlers: string | Record<string, (...args: unknown[]) => void>, handler?: (...args: unknown[]) => void) => {
      if (typeof eventOrHandlers === "string" && handler) {
        const eventListeners = listeners.get(eventOrHandlers) ?? new Set();
        eventListeners.add(handler);
        listeners.set(eventOrHandlers, eventListeners);
      } else if (typeof eventOrHandlers !== "string") {
        Object.entries(eventOrHandlers).forEach(([event, listener]) => {
          const eventListeners = listeners.get(event) ?? new Set();
          eventListeners.add(listener);
          listeners.set(event, eventListeners);
        });
      }
      return map;
    }),
    off: vi.fn((eventOrHandlers: string | Record<string, (...args: unknown[]) => void>, handler?: (...args: unknown[]) => void) => {
      if (typeof eventOrHandlers === "string" && handler) listeners.get(eventOrHandlers)?.delete(handler);
      else if (typeof eventOrHandlers !== "string") {
        Object.entries(eventOrHandlers).forEach(([event, listener]) => listeners.get(event)?.delete(listener));
      }
      return map;
    }),
    setView: vi.fn(),
    invalidateSize: vi.fn(),
  };
  return {
    map,
    bounds,
    listeners,
    locationValue: {
      location: null as { latitude: number; longitude: number } | null,
      isLoading: false,
       error: null as CurrentLocationError | null,
      requestInitialLocation: vi.fn(),
      requestCurrentLocation: vi.fn(),
      cancelPendingRequest: vi.fn(),
    },
  };
});

vi.mock("react-leaflet", async () => {
  const React = await import("react");
  return {
    MapContainer: ({ children, center, zoom, className }: React.PropsWithChildren<{ center: number[]; zoom: number; className?: string }>) => (
      <div data-testid="leaflet-map" data-center={JSON.stringify(center)} data-zoom={zoom} className={className}>{children}</div>
    ),
    TileLayer: (props: { url: string; attribution: string; eventHandlers?: { tileerror?: () => void } }) => (
      <div data-testid="tile-layer" data-url={props.url} data-attribution={props.attribution}>
        <button type="button" aria-label="Fail map tiles" onClick={() => props.eventHandlers?.tileerror?.()} />
      </div>
    ),
    Marker: ({ children, title, alt, position, icon }: React.PropsWithChildren<{
      title: string; alt?: string; position: number[]; icon: { options?: { className?: string; html?: string } };
    }>) => {
      const [isOpen, setIsOpen] = React.useState(false);
      return (
        <div data-testid="map-marker" data-position={JSON.stringify(position)} data-icon-class={icon.options?.className}
          data-icon-html={icon.options?.html}>
          <button type="button" aria-label={alt ?? title} onClick={() => setIsOpen((open) => !open)}>{title}</button>
          {isOpen ? children : null}
        </div>
      );
    },
    Popup: ({ children }: React.PropsWithChildren) => <div role="dialog">{children}</div>,
    useMap: () => leafletState.map,
    useMapEvents: (handlers: Record<string, (...args: unknown[]) => void>) => {
      React.useEffect(() => {
        leafletState.map.on(handlers);
        return () => { leafletState.map.off(handlers); };
      }, [handlers]);
      return leafletState.map;
    },
  };
});

vi.mock("@/components/community-map/CommunityMapLocationContext", () => ({
  useCommunityMapLocation: () => leafletState.locationValue,
}));

const lostReport: CommunityMapReport = {
  id: "lost-1", type: "LOST", title: "Missing dog", animalType: "DOG", approxAge: 4, ageUnit: "YEARS",
  reportDate: "2026-12-01T10:00:00Z", photoUrl: null, approximateLatitude: 41.39, approximateLongitude: 2.17,
};
const foundReport: CommunityMapReport = {
  ...lostReport, id: "found-1", type: "FOUND", title: "Found cat", animalType: "CAT", approxAge: null, ageUnit: null,
};

function renderMap(props: Partial<React.ComponentProps<typeof CommunityMap>> = {}) {
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-map-key");
  return render(<MemoryRouter><CommunityMap {...props} /></MemoryRouter>);
}

function fireMapEvent(event: string) {
  act(() => leafletState.listeners.get(event)?.forEach((listener) => listener()));
}

beforeEach(() => {
  leafletState.listeners.clear();
  leafletState.bounds.west = 2.165;
  leafletState.bounds.south = 41.385;
  leafletState.bounds.east = 2.174;
  leafletState.bounds.north = 41.394;
  leafletState.locationValue.location = null;
  leafletState.locationValue.isLoading = false;
  leafletState.locationValue.error = null;
  leafletState.locationValue.requestInitialLocation.mockClear();
  leafletState.locationValue.requestCurrentLocation.mockClear();
  leafletState.locationValue.cancelPendingRequest.mockClear();
  leafletState.map.getBounds.mockClear();
  leafletState.map.setView.mockClear();
  leafletState.map.invalidateSize.mockClear();
});

afterEach(async () => {
  cleanup();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await i18n.changeLanguage("en");
});

describe("CommunityMap", () => {
  it("loads published reports for the initial viewport and shows the configured Geoapify tiles", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [lostReport], limitReached: false,
    });

    renderMap({ compact: true });

    expect(await screen.findByRole("button", { name: /1 lost animal report/i })).toBeInTheDocument();
    expect(screen.getByTestId("tile-layer")).toHaveAttribute("data-url", expect.stringContaining("/v1/tile/positron/"));
    expect(screen.getByTestId("tile-layer")).toHaveAttribute("data-url", expect.stringContaining("apiKey=test-map-key"));
    expect(leafletState.locationValue.requestInitialLocation).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /1 lost animal report/i }).closest("[data-testid='map-marker']"))
      .toHaveAttribute("data-icon-html", expect.stringContaining("lucide-dog"));
  });

  it("uses blue found markers with the animal-specific cat icon", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [foundReport], limitReached: false,
    });
    renderMap({ filter: "FOUND" });

    expect((await screen.findByRole("button", { name: /1 found animal report/i })).closest("[data-testid='map-marker']"))
      .toHaveAttribute("data-icon-class", expect.stringContaining("found"));
    expect(screen.getByRole("button", { name: /1 found animal report/i }).closest("[data-testid='map-marker']"))
      .toHaveAttribute("data-icon-html", expect.stringContaining("lucide-cat"));
  });

  it("uses the required animal-specific icon for DOG, CAT, BIRD and OTHER", async () => {
    const reports = (["DOG", "CAT", "BIRD", "OTHER"] as const).map((animalType, index) => ({
      ...lostReport,
      id: animalType,
      animalType,
      approximateLatitude: Number((41.39 + index * 0.01).toFixed(2)),
    }));
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports, limitReached: false,
    });
    renderMap();

    await screen.findAllByRole("button", { name: /1 lost animal report at an approximate location/i });
    const expectedIcons = ["lucide-dog", "lucide-cat", "lucide-bird", "lucide-paw-print"];
    for (const [index, animalType] of ["DOG", "CAT", "BIRD", "OTHER"].entries()) {
      const matchingMarker = Array.from(document.querySelectorAll<HTMLElement>("[data-testid='map-marker']"))
        .find((element) => element.dataset.position === JSON.stringify([Number((41.39 + index * 0.01).toFixed(2)), 2.17]));
      expect(matchingMarker, `marker for ${animalType}`).toBeInTheDocument();
      expect(matchingMarker).toHaveAttribute("data-icon-html", expect.stringContaining(expectedIcons[index]));
    }
  });

  it("groups coincident reports and exposes each report summary and existing detail route", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [lostReport, foundReport], limitReached: false,
    });
    renderMap();

    const marker = await screen.findByRole("button", { name: /2 lost and found animal reports/i });
    expect(marker.closest("[data-testid='map-marker']")).toHaveAttribute("data-position", "[41.39,2.17]");
    fireEvent.click(marker);

    const popup = within(screen.getByRole("dialog"));
    expect(popup.getByText("2 reports share this approximate location")).toBeInTheDocument();
    expect(popup.getByRole("link", { name: "View lost report" })).toHaveAttribute("href", "/pets/lost-1");
    expect(popup.getByRole("link", { name: "View found report" })).toHaveAttribute("href", "/found/found-1");
    expect(popup.getAllByText("Illustration")).toHaveLength(2);
    expect(popup.getByText(/4 years/)).toBeInTheDocument();
    expect(popup.getByText(/Lost:.*Dec 1, 2026/)).toBeInTheDocument();
  });

  it("shows an honest result-limit notice and keeps all reports returned by the API in grouped summaries", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [lostReport, foundReport], limitReached: true,
    });
    renderMap();

    expect(await screen.findByText(/at least one viewport request reached the 200-report limit/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /2 lost and found animal reports/i }));
    expect(within(screen.getByRole("dialog")).getAllByRole("link", { name: /view .* report/i })).toHaveLength(2);
    expect(screen.getByRole("status")).toHaveTextContent(/sharing an approximate location can still exceed the limit/i);
  });

  it("requests refreshed results after the visible viewport changes and supports manual refresh", async () => {
    const request = vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    renderMap();
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));

    expect(leafletState.listeners.get("moveend")?.size).toBeGreaterThan(0);
    leafletState.bounds.west = 2.175;
    leafletState.bounds.east = 2.184;
    fireMapEvent("moveend");
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 1000 });
    fireEvent.click(screen.getByRole("button", { name: "Refresh reports in this area" }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(3));
  });

  it("prevents an obsolete response from replacing reports for a newer viewport", async () => {
    let resolveFirst: ((value: { reports: CommunityMapReport[]; limitReached: boolean }) => void) | undefined;
    let firstSignal: AbortSignal | undefined;
    const request = vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports")
      .mockImplementationOnce((_query, _filter, signal) => {
        firstSignal = signal;
        return new Promise((resolve) => { resolveFirst = resolve; });
      })
      .mockResolvedValueOnce({ reports: [{ ...lostReport, id: "new-report", approximateLatitude: 41.4, approximateLongitude: 2.21 }], limitReached: false });
    renderMap();
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(leafletState.listeners.get("moveend")?.size).toBeGreaterThan(0);
    leafletState.bounds.west = 2.2;
    leafletState.bounds.east = 2.21;
    fireMapEvent("movestart");
    expect(firstSignal?.aborted).toBe(true);
    fireMapEvent("moveend");
    await act(async () => new Promise((resolve) => setTimeout(resolve, 350)));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 1000 });
    await screen.findByRole("button", { name: /1 lost animal report/i });
    await act(async () => resolveFirst?.({ reports: [lostReport], limitReached: false }));
    expect(screen.getByRole("button", { name: /1 lost animal report/i }).closest("[data-testid='map-marker']"))
      .toHaveAttribute("data-position", "[41.4,2.21]");
  });

  it("recenter uses the remembered location and manual map navigation cancels a pending location request", async () => {
    leafletState.locationValue.location = { latitude: 40.7, longitude: -73.9 };
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    renderMap();
    expect(await screen.findByRole("button", { name: "Your current location" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Recenter map on your current location" }));
    await waitFor(() => expect(leafletState.map.setView).toHaveBeenCalledWith([40.7, -73.9], 13, { animate: true }));
    fireMapEvent("movestart");
    expect(leafletState.locationValue.cancelPendingRequest).toHaveBeenCalled();
  });

  it("offers manual location access when no current location is available", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    renderMap();

    fireEvent.click(screen.getByRole("button", { name: "Recenter map on your current location" }));
    expect(leafletState.locationValue.requestCurrentLocation).toHaveBeenCalledOnce();
    expect(screen.getByTestId("leaflet-map")).toHaveAttribute("data-center", "[41.3874,2.1686]");
  });

  it("shows an error and recovers when a later filter request succeeds", async () => {
    const request = vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports")
      .mockRejectedValueOnce(new Error("network error"))
      .mockResolvedValueOnce({ reports: [], limitReached: false });
    const { rerender } = renderMap();
    expect(await screen.findByRole("alert")).toHaveTextContent(/could not be loaded/i);
    rerender(<MemoryRouter><CommunityMap filter="FOUND" /></MemoryRouter>);
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(await screen.findByText(/no lost or found reports/i)).toBeInTheDocument();
  });

  it("shows the empty state and retains accessible controls", async () => {
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    const { rerender } = renderMap();
    expect(await screen.findByText(/no lost or found reports/i)).toBeInTheDocument();
    rerender(<MemoryRouter><CommunityMap filter="FOUND" /></MemoryRouter>);
    await waitFor(() => expect(screen.getByRole("button", { name: "Refresh reports in this area" })).toBeInTheDocument());
    expect(screen.getByText(/no lost or found reports/i)).toBeInTheDocument();
  });

  it("does not query an excessive viewport and prompts the visitor to zoom in", async () => {
    leafletState.bounds.east = 4.3;
    const request = vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports");
    renderMap();

    expect(await screen.findByText(/zoom in to discover animal reports/i)).toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it("handles missing map keys and tile-provider failures without breaking controls", async () => {
    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "");
    const { rerender } = render(<MemoryRouter><CommunityMap /></MemoryRouter>);
    expect(screen.getByRole("status")).toHaveTextContent(/VITE_GEOAPIFY_API_KEY/);

    vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-map-key");
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({ reports: [], limitReached: false });
    rerender(<MemoryRouter><CommunityMap /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Fail map tiles" }));
    expect(screen.getByText(/map tiles could not be loaded/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh reports in this area" })).toBeInTheDocument();
  });

  it("localizes map states and controls in Catalan", async () => {
    await i18n.changeLanguage("ca");
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    renderMap();

    expect(screen.getByRole("region", { name: "Mapa interactiu d'avisos d'animals" })).toBeInTheDocument();
    expect(await screen.findByText("Encara no hi ha avisos de mascotes perdudes o trobades en aquesta zona.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Actualitza els avisos d'aquesta zona" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Centra el mapa en la teva ubicació actual" })).toBeInTheDocument();
  });

  it("translates browser location errors without changing map data or controls", async () => {
    await i18n.changeLanguage("es");
    leafletState.locationValue.error = "permissionDenied";
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [], limitReached: false,
    });
    renderMap();

    expect(await screen.findByText("Se ha denegado el permiso de ubicación. Permite el acceso o elige un lugar en el mapa.")).toBeInTheDocument();
  });

  it("localizes marker summaries without changing report titles or detail destinations", async () => {
    await i18n.changeLanguage("es");
    vi.spyOn(await import("@/services/communityMap"), "getCommunityMapReports").mockResolvedValue({
      reports: [lostReport], limitReached: false,
    });
    renderMap();

    const marker = await screen.findByRole("button", { name: /1 aviso de mascota perdida/i });
    fireEvent.click(marker);
    const popup = within(screen.getByRole("dialog"));
    expect(popup.getByRole("heading", { name: "Missing dog" })).toBeInTheDocument();
    expect(popup.getByRole("link", { name: "Ver aviso de mascota perdida" })).toHaveAttribute("href", "/pets/lost-1");
    expect(popup.getByText("Perdida: 1 dic 2026")).toBeInTheDocument();
    expect(popup.getByText("Perro · 4 años")).toBeInTheDocument();
  });
});
