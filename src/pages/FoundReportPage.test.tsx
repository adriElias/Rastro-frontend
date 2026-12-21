import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { FoundReportPage } from "@/pages/FoundReportPage";
import * as foundReports from "@/services/foundReports";
import { i18n } from "@/i18n";

vi.mock("@/components/reports/LocationMapPicker", () => ({
  LocationMapPicker: ({
    selectedLocation,
    searchRadiusKm,
    onLocationChange,
  }: {
    selectedLocation: { latitude: number; longitude: number } | null;
    searchRadiusKm: number | null;
    onLocationChange: (location: { latitude: number; longitude: number }) => void;
  }) => (
    <div data-testid="found-location-map"
      data-selected-location={selectedLocation ? `${selectedLocation.latitude},${selectedLocation.longitude}` : "none"}
      data-search-radius={searchRadiusKm ?? "none"}>
      <button type="button" onClick={() => onLocationChange({ latitude: 41.3874, longitude: 2.1686 })}>Choose map location</button>
      <button type="button" onClick={() => onLocationChange({ latitude: 42.1, longitude: 3.2 })}>Choose another map location</button>
    </div>
  ),
}));

function mockBrowserGeolocation() {
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, "isSecureContext");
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
  return {
    getCurrentPosition,
    successCallbacks,
    errorCallbacks,
    restore() {
      if (navigatorDescriptor) Object.defineProperty(navigator, "geolocation", navigatorDescriptor);
      else delete (navigator as Navigator & { geolocation?: Geolocation }).geolocation;
      if (secureContextDescriptor) Object.defineProperty(window, "isSecureContext", secureContextDescriptor);
      else delete (window as Window & { isSecureContext?: boolean }).isSecureContext;
    },
  };
}

function renderPage() {
  return render(<AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
    <MemoryRouter><FoundReportPage /></MemoryRouter>
  </AuthContext.Provider>);
}

function yesterdayLocalDate() {
  const date = new Date();
  date.setDate(date.getDate() - 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

afterEach(async () => { cleanup(); vi.restoreAllMocks(); await i18n.changeLanguage("en"); });

describe("FoundReportPage", () => {
  it("localizes CREATE FOUND and retains entered text when the language changes", async () => {
    await i18n.changeLanguage("ca");
    renderPage();
    expect(screen.getByRole("heading", { name: "Avisa d'una mascota trobada" })).toBeInTheDocument();
    const title = screen.getByRole("textbox", { name: "Títol de l'avís" });
    fireEvent.change(title, { target: { value: "Gos trobat al parc" } });

    await i18n.changeLanguage("es");

    expect(screen.getByRole("heading", { name: "Avisa de una mascota encontrada" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Título del aviso" })).toHaveValue("Gos trobat al parc");
    expect(screen.getByRole("button", { name: "Crear aviso" })).toBeInTheDocument();
  });

  it("shows translated FOUND field validation in Catalan", async () => {
    await i18n.changeLanguage("ca");
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Crea l'avís" }));

    expect(await screen.findByText("Escriu el títol de l'avís")).toBeInTheDocument();
    expect(screen.getByText("Indica la data en què s'ha trobat l'animal")).toBeInTheDocument();
  });

  it("renders a found-animal header illustration", () => {
    renderPage();

    expect(screen.getByRole("img", { name: /neighbour caring for a found dog/i }))
      .toHaveAttribute("src", "/images/found-report-hero.jpeg");
  });

  it("shows found-specific fields and an unchecked safekeeping option by default", () => {
    renderPage();

    expect(screen.getByRole("heading", { name: "Report a Found Pet" })).toBeInTheDocument();
    expect(screen.getByLabelText("Date found")).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Found location" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /I am currently taking care of this animal/i })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "20 km" })).toBeInTheDocument();
  });

  it("revalidates FOUND age immediately on unit changes and preserves the entered value", () => {
    renderPage();
    const age = screen.getByLabelText(/approximate age/i);
    const unit = screen.getByRole("combobox", { name: "Age unit" });

    fireEvent.change(age, { target: { value: "45" } });
    fireEvent.change(unit, { target: { value: "MONTHS" } });
    fireEvent.change(unit, { target: { value: "YEARS" } });

    expect(age).toHaveValue("45");
    expect(screen.getByText("Age must be a whole number between 1 and 40 years.")).toBeInTheDocument();

    fireEvent.change(unit, { target: { value: "MONTHS" } });
    expect(age).toHaveValue("45");
    expect(screen.queryByText("Age must be a whole number between 1 and 480 months.")).not.toBeInTheDocument();
  });

  it("keeps CREATE FOUND actions sticky within the form", () => {
    renderPage();
    const actions = screen.getByRole("group", { name: "Report actions" });

    expect(actions).toHaveClass("sticky", "bottom-[var(--mobile-actions-offset)]", "lg:bottom-0");
    expect(actions).toHaveClass("w-full", "before:w-screen", "before:left-1/2", "before:-translate-x-1/2");
    expect(actions).not.toHaveClass("w-screen", "left-1/2", "-translate-x-1/2");
    expect(actions).not.toHaveClass("fixed");
    expect(actions.closest("form")).not.toHaveClass("contents");
    expect(actions.firstElementChild).toHaveClass("mx-auto", "max-w-3xl");
    expect(actions.querySelector("p")).toHaveClass("text-center");
  });

  it("can clear and reselect a search radius while preserving the map location", () => {
    renderPage();
    const map = screen.getByTestId("found-location-map");
    const fiveKm = screen.getByRole("radio", { name: "5 km" });
    const tenKm = screen.getByRole("radio", { name: "10 km" });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));

    fireEvent.click(fiveKm);
    expect(fiveKm).toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "5");
    fireEvent.click(tenKm);
    expect(tenKm).toBeChecked();
    expect(fiveKm).not.toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "10");
    fireEvent.click(tenKm);
    expect(tenKm).not.toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "none");
    expect(map).toHaveAttribute("data-selected-location", "41.3874,2.1686");

    fireEvent.click(fiveKm);
    expect(fiveKm).toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "5");
  });

  it("requires a search radius again after the selection is cleared", async () => {
    const create = vi.spyOn(foundReports, "createFoundReport").mockResolvedValue({} as foundReports.FoundReportResponse);
    renderPage();
    fireEvent.change(screen.getByLabelText("Report title"), { target: { value: "Found dog" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Brown coat" } });
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: yesterdayLocalDate() } });
    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: "10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));
    const fiveKm = screen.getByRole("radio", { name: "5 km" });
    fireEvent.click(fiveKm);
    fireEvent.click(fiveKm);
    fireEvent.click(screen.getByRole("button", { name: "Create report" }));

    expect(await screen.findByText("Select a supported search radius")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });

  it("creates a sighting report with explicit false flags and shows success without redirecting to a detail route", async () => {
    const create = vi.spyOn(foundReports, "createFoundReport").mockResolvedValue({
      id: "found-123", title: "Dog found", description: "Brown coat", animalType: "DOG",
      foundAt: "2026-12-15T16:30:00Z", latitude: 41.3874, longitude: 2.1686, searchRadiusKm: 5,
      approxAge: null, ageUnit: null, isSafekeeping: false, ownerContactAllowed: false,
      photoUrl: null, status: "ACTIVE", createdAt: "2026-12-16T10:00:00Z",
    });
    renderPage();
    fireEvent.change(screen.getByRole("textbox", { name: "Report title" }), { target: { value: "Dog found near the park" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Brown dog wearing a blue collar" } });
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: yesterdayLocalDate() } });
    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: "17:30" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));
    fireEvent.click(screen.getByRole("radio", { name: "5 km" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /I agree to show my phone number/i }));
    fireEvent.click(screen.getByRole("button", { name: "Create report" }));

    await screen.findByText("Your report was created");
    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create.mock.calls[0][0]).toMatchObject({
      animalType: "DOG", searchRadiusKm: 5, isSafekeeping: false, ownerContactAllowed: true,
      location: { latitude: 41.3874, longitude: 2.1686 },
    });
    expect(create.mock.calls[0][0].foundAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(create.mock.calls[0][1]).toBeUndefined();
  });

  it("sends true when the animal is under the reporter's care", async () => {
    const create = vi.spyOn(foundReports, "createFoundReport").mockResolvedValue({
      id: "found-456", title: "Found pet", description: "Description", animalType: "DOG",
      foundAt: "2026-12-15T10:00:00Z", latitude: 41.3874, longitude: 2.1686, searchRadiusKm: 1,
      approxAge: null, ageUnit: null, isSafekeeping: true, ownerContactAllowed: false,
      photoUrl: null, status: "ACTIVE", createdAt: "2026-12-16T10:00:00Z",
    });
    renderPage();
    fireEvent.change(screen.getByRole("textbox", { name: "Report title" }), { target: { value: "Found pet" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Description" }), { target: { value: "Description" } });
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: yesterdayLocalDate() } });
    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: "10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));
    fireEvent.click(screen.getByRole("radio", { name: "1 km" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /I am currently taking care of this animal/i }));
    fireEvent.click(screen.getByRole("button", { name: "Create report" }));

    await waitFor(() => expect(create).toHaveBeenCalledOnce());
    expect(create.mock.calls[0][0].isSafekeeping).toBe(true);
    expect(create.mock.calls[0][0].ownerContactAllowed).toBe(false);
  });

  it("requests location only after a click and updates map coordinates without changing the radius", async () => {
    const geolocation = mockBrowserGeolocation();
    try {
      renderPage();
      fireEvent.click(screen.getByRole("radio", { name: "5 km" }));
      const map = screen.getByTestId("found-location-map");
      expect(map).toHaveAttribute("data-selected-location", "none");
      expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();

      fireEvent.click(screen.getByRole("button", { name: "Use my current location" }));
      expect(geolocation.getCurrentPosition).toHaveBeenCalledOnce();
      expect(screen.getByRole("button", { name: "Getting your location…" })).toBeDisabled();
      geolocation.successCallbacks[0]?.({
        coords: { latitude: 41.4033884, longitude: 2.1740354 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);

      await waitFor(() => expect(map).toHaveAttribute("data-selected-location", "41.403388,2.174035"));
      expect(map).toHaveAttribute("data-search-radius", "5");
    } finally {
      geolocation.restore();
    }
  });

  it("does not let a stale geolocation callback overwrite a newer manual map selection", async () => {
    const geolocation = mockBrowserGeolocation();
    try {
      renderPage();
      fireEvent.click(screen.getByRole("button", { name: "Use my current location" }));
      await act(async () => geolocation.successCallbacks[0]?.({
        coords: { latitude: 40, longitude: 1 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition));
      expect(screen.getByTestId("found-location-map")).toHaveAttribute("data-selected-location", "40,1");

      fireEvent.click(screen.getByRole("button", { name: "Use my current location" }));
      fireEvent.click(screen.getByRole("button", { name: "Choose another map location" }));
      geolocation.successCallbacks[1]?.({
        coords: { latitude: 39, longitude: 0 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition);

      await waitFor(() => expect(screen.getByTestId("found-location-map"))
        .toHaveAttribute("data-selected-location", "42.1,3.2"));
    } finally {
      geolocation.restore();
    }
  });

  it("keeps entered details after a recoverable server validation error", async () => {
    vi.spyOn(foundReports, "createFoundReport").mockRejectedValue(new foundReports.FoundReportCreationError(
      "Some report details need correction.", "recoverable", "INVALID_REQUEST",
      [{ field: "title", message: "must not be blank" }],
    ));
    renderPage();
    fireEvent.change(screen.getByLabelText("Report title"), { target: { value: "Dog near the park" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Brown coat" } });
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: yesterdayLocalDate() } });
    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: "10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));
    fireEvent.click(screen.getByRole("radio", { name: "5 km" }));
    fireEvent.click(screen.getByRole("button", { name: "Create report" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Some report details need correction. Review the highlighted fields. Report title: must not be blank");
    expect(screen.getByLabelText("Report title")).toHaveValue("Dog near the park");
    expect(screen.getByLabelText("Description")).toHaveValue("Brown coat");
  });

  it("treats ambiguous outcomes as final and does not retry automatically", async () => {
    const create = vi.spyOn(foundReports, "createFoundReport").mockRejectedValue(new foundReports.FoundReportCreationError(
      "We could not confirm whether your report was created. Do not submit it again yet.", "uncertain",
    ));
    renderPage();
    fireEvent.change(screen.getByLabelText("Report title"), { target: { value: "Dog near the park" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "Brown coat" } });
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: yesterdayLocalDate() } });
    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: "10:00" } });
    fireEvent.click(screen.getByRole("button", { name: "Choose map location" }));
    fireEvent.click(screen.getByRole("radio", { name: "5 km" }));
    fireEvent.click(screen.getByRole("button", { name: "Create report" }));

    expect(await screen.findByRole("heading", { name: "Creation could not be confirmed" })).toBeInTheDocument();
    expect(create).toHaveBeenCalledOnce();
    expect(screen.getByText(/Do not submit it again yet/)).toBeInTheDocument();
  });
});
