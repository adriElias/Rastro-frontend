import { cleanup, fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { LostReportPage } from "@/pages/LostReportPage";

vi.mock("@/components/reports/LocationMapPicker", () => ({
  LocationMapPicker: ({
    selectedLocation,
    searchRadiusKm,
    onLocationChange,
  }: {
    selectedLocation: { latitude: number; longitude: number } | null;
    searchRadiusKm: number | null;
    onLocationChange?: (location: { latitude: number; longitude: number }) => void;
  }) => (
    <div
      role="region"
      aria-label="Lost report location map"
      data-selected-location={
        selectedLocation ? `${selectedLocation.latitude},${selectedLocation.longitude}` : "none"
      }
      data-search-radius={searchRadiusKm ?? "none"}
    >
      <button
        type="button"
        onClick={() => onLocationChange?.({ latitude: 41.40338, longitude: 2.17403 })}
      >
        Simulate map selection
      </button>
      <button
        type="button"
        onClick={() => onLocationChange?.({ latitude: 42.1, longitude: 3.2 })}
      >
        Simulate another map selection
      </button>
      <p>
        {selectedLocation
          ? `Selected location: ${selectedLocation.latitude.toFixed(6)}, ${selectedLocation.longitude.toFixed(6)}`
          : "No location selected yet."}
      </p>
    </div>
  ),
}));

function renderPage() {
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

  return render(
    <AuthContext.Provider
      value={{
        hasAccessToken: true,
        setAccessToken: () => true,
        logout: () => undefined,
      }}
    >
      <MemoryRouter>
        <LostReportPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("LostReportPage", () => {
  it("renders the lost report heading and progress indicator", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(
      content.getByRole("heading", { level: 1, name: /let's bring them back home/i }),
    ).toBeInTheDocument();
    expect(content.getByRole("progressbar", { name: /step 1 of 4/i })).toBeInTheDocument();
    expect(content.getByText("Step 1 of 4")).toBeInTheDocument();
  });

  it("renders the main report sections and original hero illustration", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(content.getByRole("heading", { name: /add a photo/i })).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "About your pet" })).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "When and where" })).toBeInTheDocument();

    expect(
      content.getByRole("img", { name: /person on their phone thinking of their golden retriever/i }),
    ).toHaveAttribute("src", "/images/lost-report-hero.png");
  });

  it("exposes the primary visual form controls without implementing submission", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(content.getByRole("group", { name: "Animal type" })).toBeInTheDocument();
    expect(content.getByRole("textbox", { name: "Report title" })).toBeInTheDocument();
    expect(content.getByRole("textbox", { name: "Description" })).toBeInTheDocument();
    expect(content.getByLabelText("Date lost")).toBeInTheDocument();
    expect(content.getByLabelText(/approx\. time/i)).toBeInTheDocument();
    expect(content.getByRole("region", { name: "Lost report location map" })).toBeInTheDocument();
    expect(content.getByRole("radiogroup", { name: "Search radius" })).toBeInTheDocument();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("reserves the mobile navigation space for the fixed form actions", () => {
    const { container } = renderPage();
    const content = within(container);
    const actions = content.getByRole("group", { name: "Report actions" });

    expect(actions).toHaveClass("bottom-[var(--mobile-actions-offset)]");
    expect(actions).toHaveClass("lg:bottom-0");
    expect(actions.parentElement).toHaveClass(
      "[--mobile-actions-offset:calc(5.5rem+env(safe-area-inset-bottom))]",
    );
  });

  it("starts without selected coordinates and controls location in page state", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });
    const titleInput = content.getByRole("textbox", { name: "Report title" });
    const searchRadius = content.getByRole("radio", { name: "5 km" });

    expect(map).toHaveAttribute("data-selected-location", "none");
    expect(content.getByText("No location selected yet.")).toBeInTheDocument();

    fireEvent.change(titleInput, { target: { value: "Milo, brown terrier" } });
    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));

    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
    expect(content.getByText("Selected location: 41.403380, 2.174030")).toBeInTheDocument();
    expect(titleInput).toHaveValue("Milo, brown terrier");
    expect(searchRadius).not.toBeChecked();
  });

  it("starts with no radius selected and offers only approved values", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });
    const radiogroup = content.getByRole("radiogroup", { name: "Search radius" });

    expect(map).toHaveAttribute("data-search-radius", "none");
    for (const radius of ["1 km", "5 km", "10 km", "20 km"]) {
      expect(within(radiogroup).getByRole("radio", { name: radius })).not.toBeChecked();
    }
    expect(within(radiogroup).queryByRole("radio", { name: "50 km" })).not.toBeInTheDocument();
  });

  it.each(["1 km", "5 km", "10 km", "20 km"])(
    "selects %s and exposes the accessible checked state",
    (radiusLabel) => {
      const { container } = renderPage();
      const content = within(container);
      const map = content.getByRole("region", { name: "Lost report location map" });
      const radio = content.getByRole("radio", { name: radiusLabel });
      const radius = Number.parseFloat(radiusLabel);

      fireEvent.click(radio);

      expect(radio).toBeChecked();
      expect(map).toHaveAttribute("data-search-radius", String(radius));
      expect(content.getByText(`Neighbours within ${radius} km get alerted`)).toBeInTheDocument();
      const fiveKmOption = content.getByRole("radio", { name: "5 km" });
      if (radius === 5) expect(fiveKmOption).toBeChecked();
      else expect(fiveKmOption).not.toBeChecked();
    },
  );

  it("allows choosing radius before location and preserves each value when the other changes", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });

    fireEvent.click(content.getByRole("radio", { name: "10 km" }));
    expect(map).toHaveAttribute("data-selected-location", "none");
    expect(map).toHaveAttribute("data-search-radius", "10");

    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
    expect(map).toHaveAttribute("data-search-radius", "10");

    fireEvent.click(content.getByRole("button", { name: "Simulate another map selection" }));
    expect(map).toHaveAttribute("data-selected-location", "42.1,3.2");
    expect(map).toHaveAttribute("data-search-radius", "10");

    fireEvent.click(content.getByRole("radio", { name: "20 km" }));
    expect(map).toHaveAttribute("data-selected-location", "42.1,3.2");
    expect(map).toHaveAttribute("data-search-radius", "20");
  });
});
