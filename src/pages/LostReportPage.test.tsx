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

function formatLocalDate(date: Date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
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

  it("keeps animal type selection controlled and accessible", () => {
    const { container } = renderPage();
    const content = within(container);
    const dog = content.getByRole("radio", { name: "Dog" });
    const cat = content.getByRole("radio", { name: "Cat" });

    expect(dog).toBeChecked();
    expect(cat).not.toBeChecked();
    fireEvent.click(cat);

    expect(cat).toBeChecked();
    expect(dog).not.toBeChecked();
  });

  it("preserves raw title and description input while editing", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });
    const description = content.getByRole("textbox", { name: "Description" });

    fireEvent.change(title, { target: { value: "  Lost  Milo  " } });
    fireEvent.change(description, { target: { value: "  Brown dog\nwith a blue collar.  " } });

    expect(title).toHaveValue("  Lost  Milo  ");
    expect(description).toHaveValue("  Brown dog\nwith a blue collar.  ");
  });

  it("provides a controlled optional numeric age and unit selector", () => {
    const { container } = renderPage();
    const content = within(container);
    const age = content.getByLabelText(/approximate age/i);
    const ageUnit = content.getByRole("combobox", { name: "Age unit" });

    expect(age).toHaveAttribute("type", "text");
    expect(age).toHaveAttribute("inputmode", "numeric");
    expect(ageUnit).toHaveValue("");
    expect(content.getByText(/leave blank if unknown/i)).toBeInTheDocument();

    fireEvent.change(age, { target: { value: "3" } });
    fireEvent.change(ageUnit, { target: { value: "MONTHS" } });
    expect(age).toHaveValue("3");
    expect(ageUnit).toHaveValue("MONTHS");

    fireEvent.change(age, { target: { value: "" } });
    expect(age).toHaveValue("");
  });

  it("keeps lost date and approximate time controlled and required", () => {
    const { container } = renderPage();
    const content = within(container);
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    expect(date).toHaveValue("");
    expect(time).toHaveValue("");
    expect(time).toBeRequired();
    expect(content.getByText(/time may be approximate/i)).toBeInTheDocument();

    fireEvent.change(date, { target: { value: "2026-11-20" } });
    fireEvent.change(time, { target: { value: "17:30" } });
    expect(date).toHaveValue("2026-11-20");
    expect(time).toHaveValue("17:30");
  });

  it("does not show required validation errors before interaction", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(content.queryByText("Enter a report title")).not.toBeInTheDocument();
    expect(content.queryByText("Enter a description")).not.toBeInTheDocument();
    expect(content.queryByText("Enter the date your pet was lost")).not.toBeInTheDocument();
    expect(content.queryByText("Enter the approximate time your pet was lost")).not.toBeInTheDocument();
    expect(content.queryByText("Select a valid location")).not.toBeInTheDocument();
    expect(content.queryByText("Select a supported search radius")).not.toBeInTheDocument();
  });

  it("shows a title error after blur and clears it after correction", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });

    fireEvent.blur(title);
    expect(content.getByText("Enter a report title")).toBeInTheDocument();
    expect(title).toHaveAttribute("aria-invalid", "true");
    expect(title.getAttribute("aria-describedby")?.split(" ")).toContain(
      content.getByText("Enter a report title").id,
    );

    fireEvent.change(title, { target: { value: "  Milo  " } });
    expect(content.queryByText("Enter a report title")).not.toBeInTheDocument();
    expect(title).not.toHaveAttribute("aria-invalid");
    expect(title).toHaveValue("  Milo  ");
  });

  it("displays zero title characters for an empty or whitespace-only title", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });

    expect(content.getByText("0/150")).toBeInTheDocument();
    fireEvent.change(title, { target: { value: "   " } });
    expect(content.getByText("0/150")).toBeInTheDocument();

    fireEvent.blur(title);
    expect(content.getByText("Enter a report title")).toBeInTheDocument();
    expect(title).toHaveValue("   ");
  });

  it("displays exactly 150 significant title characters as 150/150", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });

    fireEvent.change(title, { target: { value: "x".repeat(150) } });

    expect(content.getByText("150/150")).toBeInTheDocument();
  });

  it("counts a trimmed title with surrounding whitespace and preserves its raw value", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });
    const rawTitle = `  ${"x".repeat(150)}  `;

    fireEvent.change(title, { target: { value: rawTitle } });
    expect(content.getByText("150/150")).toBeInTheDocument();
    expect(title).toHaveValue(rawTitle);

    fireEvent.blur(title);
    expect(content.queryByText("Title must not exceed 150 characters")).not.toBeInTheDocument();
    expect(title).toHaveValue(rawTitle);
  });

  it("counts meaningful internal title whitespace and displays the trimmed maximum error", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });
    const titleWithInternalWhitespace = `Lost  ${"x".repeat(145)}`;

    fireEvent.change(title, { target: { value: titleWithInternalWhitespace } });
    expect(content.getByText("151/150")).toBeInTheDocument();

    const oversizedTitle = ` ${"x".repeat(151)} `;
    fireEvent.change(title, { target: { value: oversizedTitle } });
    expect(content.getByText("151/150")).toBeInTheDocument();
    fireEvent.blur(title);
    expect(content.getByText("Title must not exceed 150 characters")).toBeInTheDocument();
    expect(title).toHaveValue(oversizedTitle);
  });

  it("validates an oversized title without truncating it", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });
    const oversizedTitle = "x".repeat(151);

    fireEvent.change(title, { target: { value: oversizedTitle } });
    fireEvent.blur(title);

    expect(content.getByText("Title must not exceed 150 characters")).toBeInTheDocument();
    expect(content.getByText("151/150")).toBeInTheDocument();
    expect(title).toHaveValue(oversizedTitle);
  });

  it("shows and clears the description error after interaction", () => {
    const { container } = renderPage();
    const content = within(container);
    const description = content.getByRole("textbox", { name: "Description" });

    fireEvent.blur(description);
    expect(content.getByText("Enter a description")).toBeInTheDocument();
    expect(description).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(description, { target: { value: "  Shy around strangers\n  " } });
    expect(content.queryByText("Enter a description")).not.toBeInTheDocument();
    expect(description).not.toHaveAttribute("aria-invalid");
    expect(description).toHaveValue("  Shy around strangers\n  ");
  });

  it("updates approximate age and unit errors as their dependent values change", () => {
    const { container } = renderPage();
    const content = within(container);
    const age = content.getByLabelText(/approximate age/i);
    const ageUnit = content.getByRole("combobox", { name: "Age unit" });

    fireEvent.blur(age);
    expect(content.queryByText("Select months or years")).not.toBeInTheDocument();

    fireEvent.change(age, { target: { value: "2.5" } });
    fireEvent.blur(age);
    expect(content.getByText("Enter a positive whole number")).toBeInTheDocument();
    expect(age).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(age, { target: { value: "3" } });
    expect(content.queryByText("Enter a positive whole number")).not.toBeInTheDocument();
    expect(content.getByText("Select months or years")).toBeInTheDocument();

    fireEvent.change(ageUnit, { target: { value: "MONTHS" } });
    expect(content.queryByText("Select months or years")).not.toBeInTheDocument();

    fireEvent.change(age, { target: { value: "" } });
    expect(content.queryByText("Select months or years")).not.toBeInTheDocument();
  });

  it("shows both date and time errors after group blur and clears each error independently", () => {
    const { container } = renderPage();
    const content = within(container);
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.blur(date);
    expect(content.getByText("Enter the date your pet was lost")).toBeInTheDocument();
    expect(content.getByText("Enter the approximate time your pet was lost")).toBeInTheDocument();
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(time).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(date, { target: { value: "2020-05-01" } });
    expect(content.queryByText("Enter the date your pet was lost")).not.toBeInTheDocument();
    expect(content.getByText("Enter the approximate time your pet was lost")).toBeInTheDocument();
    expect(date).not.toHaveAttribute("aria-invalid");
    expect(time).toHaveAttribute("aria-invalid", "true");

    fireEvent.change(time, { target: { value: "12:30" } });
    expect(content.queryByText("Enter the approximate time your pet was lost")).not.toBeInTheDocument();
    expect(time).not.toHaveAttribute("aria-invalid");
  });

  it("keeps the date error visible when the time is corrected first", () => {
    const { container } = renderPage();
    const content = within(container);
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.blur(time);
    expect(content.getByText("Enter the date your pet was lost")).toBeInTheDocument();
    expect(content.getByText("Enter the approximate time your pet was lost")).toBeInTheDocument();

    fireEvent.change(time, { target: { value: "12:30" } });

    expect(content.getByText("Enter the date your pet was lost")).toBeInTheDocument();
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(time).not.toHaveAttribute("aria-invalid");
  });

  it("associates both grouped validation errors with their own controls", () => {
    const { container } = renderPage();
    const content = within(container);
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.blur(date);

    const dateError = content.getByText("Enter the date your pet was lost");
    const timeError = content.getByText("Enter the approximate time your pet was lost");
    expect(date).toHaveAttribute("aria-invalid", "true");
    expect(time).toHaveAttribute("aria-invalid", "true");
    expect(date.getAttribute("aria-describedby")?.split(" ")).toContain(dateError.id);
    expect(time.getAttribute("aria-describedby")?.split(" ")).toContain(timeError.id);
  });

  it("does not show unrelated errors when quick-date interaction validates the date-time group", () => {
    const { container } = renderPage();
    const content = within(container);

    fireEvent.click(content.getByRole("button", { name: "Yesterday" }));

    expect(content.getByText("Enter the approximate time your pet was lost")).toBeInTheDocument();
    expect(content.queryByText("Enter a report title")).not.toBeInTheDocument();
    expect(content.queryByText("Enter a description")).not.toBeInTheDocument();
  });

  it("shows a future date-time error using the current reference clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.change(date, { target: { value: "2026-12-02" } });
    fireEvent.change(time, { target: { value: "12:00" } });
    fireEvent.blur(date);

    expect(content.getByText("Lost date and time cannot be in the future")).toBeInTheDocument();
    expect(time).toHaveAttribute("aria-invalid", "true");
    vi.useRealTimers();
  });

  it("does not display errors for untouched unrelated fields", () => {
    const { container } = renderPage();
    const content = within(container);
    const title = content.getByRole("textbox", { name: "Report title" });
    const description = content.getByRole("textbox", { name: "Description" });

    fireEvent.blur(title);

    expect(content.getByText("Enter a report title")).toBeInTheDocument();
    expect(content.queryByText("Enter a description")).not.toBeInTheDocument();
    expect(description).not.toHaveAttribute("aria-invalid");
  });

  it("validates animal type and radius after their groups are interacted with", () => {
    const { container } = renderPage();
    const content = within(container);
    const animal = content.getByRole("radio", { name: "Dog" });
    const radius = content.getByRole("radio", { name: "5 km" });

    fireEvent.blur(animal);
    fireEvent.blur(radius);

    expect(content.getByRole("group", { name: "Animal type" })).toBeInTheDocument();
    expect(animal).toBeChecked();
    expect(radius).toHaveAttribute("aria-describedby");
    expect(content.getByText("Select a supported search radius")).toBeInTheDocument();
  });

  it("shows a location error after interacting with the location group and clears it after map selection", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });

    fireEvent.blur(content.getByRole("button", { name: "Retiro" }));
    expect(content.getByText("Select a valid location")).toBeInTheDocument();

    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    expect(content.queryByText("Select a valid location")).not.toBeInTheDocument();
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
  });

  it("preserves location and radius while other controlled fields change", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });

    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    fireEvent.click(content.getByRole("radio", { name: "10 km" }));
    fireEvent.change(content.getByRole("textbox", { name: "Report title" }), {
      target: { value: "New title" },
    });
    fireEvent.change(content.getByRole("textbox", { name: "Description" }), {
      target: { value: "New description" },
    });

    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
    expect(map).toHaveAttribute("data-search-radius", "10");
  });

  it("keeps submission, draft saving and image selection unavailable", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(content.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
    expect(content.getByRole("button", { name: "Choose from gallery" })).toBeDisabled();
    expect(content.queryByLabelText(/upload photo/i)).not.toBeInTheDocument();
  });

  it.each([
    { label: "Today", offset: 0 },
    { label: "Yesterday", offset: -1 },
    { label: "2 days ago", offset: -2 },
  ])("selecting $label updates the date input and selected quick-date state", ({ label, offset }) => {
    const referenceTime = new Date("2026-03-01T00:30:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(referenceTime);
    const { container } = renderPage();
    const content = within(container);
    const quickDates = content.getByRole("group", { name: "Quick date" });
    const dateInput = content.getByLabelText("Date lost");
    const selectedDate = new Date(referenceTime.getTime());
    selectedDate.setDate(selectedDate.getDate() + offset);
    const quickDateButton = within(quickDates).getByRole("button", { name: label });

    fireEvent.click(quickDateButton);

    expect(dateInput).toHaveValue(formatLocalDate(selectedDate));
    expect(quickDateButton).toHaveAttribute("aria-pressed", "true");
    for (const otherLabel of ["Today", "Yesterday", "2 days ago"]) {
      if (otherLabel !== label) {
        expect(within(quickDates).getByRole("button", { name: otherLabel })).toHaveAttribute("aria-pressed", "false");
      }
    }
  });

  it("keeps manual date changes synchronized with quick-date selection", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const quickDates = content.getByRole("group", { name: "Quick date" });
    const today = within(quickDates).getByRole("button", { name: "Today" });
    const yesterday = within(quickDates).getByRole("button", { name: "Yesterday" });
    const dateInput = content.getByLabelText("Date lost");

    fireEvent.click(yesterday);
    expect(yesterday).toHaveAttribute("aria-pressed", "true");

    fireEvent.change(dateInput, { target: { value: "2020-05-01" } });
    expect(yesterday).toHaveAttribute("aria-pressed", "false");
    expect(today).toHaveAttribute("aria-pressed", "false");

    fireEvent.change(dateInput, { target: { value: formatLocalDate(new Date()) } });
    expect(today).toHaveAttribute("aria-pressed", "true");
  });

  it("preserves the entered time when a quick date is selected", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.change(time, { target: { value: "10:15" } });
    fireEvent.click(content.getByRole("button", { name: "Yesterday" }));

    expect(time).toHaveValue("10:15");
  });

  it("keeps an empty time empty and shows its related validation error after quick-date selection", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.click(content.getByRole("button", { name: "Yesterday" }));

    expect(time).toHaveValue("");
    expect(content.getByText("Enter the approximate time your pet was lost")).toBeInTheDocument();
  });

  it("clears the previous date error while keeping a future time combination invalid", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const dateInput = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);

    fireEvent.blur(dateInput);
    expect(content.getByText("Enter the date your pet was lost")).toBeInTheDocument();

    fireEvent.change(time, { target: { value: "23:59" } });
    fireEvent.click(content.getByRole("button", { name: "Today" }));

    expect(content.queryByText("Enter the date your pet was lost")).not.toBeInTheDocument();
    expect(content.getByText("Lost date and time cannot be in the future")).toBeInTheDocument();
    expect(time).toHaveValue("23:59");
  });

  it("preserves other form fields, map location and radius when a quick date is selected", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:00.000Z"));
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });
    const animal = content.getByRole("radio", { name: "Cat" });
    const title = content.getByRole("textbox", { name: "Report title" });
    const description = content.getByRole("textbox", { name: "Description" });
    const age = content.getByLabelText(/approximate age/i);
    const ageUnit = content.getByRole("combobox", { name: "Age unit" });

    fireEvent.click(animal);
    fireEvent.change(title, { target: { value: "  Milo  " } });
    fireEvent.change(description, { target: { value: "  Brown dog  " } });
    fireEvent.change(age, { target: { value: "4" } });
    fireEvent.change(ageUnit, { target: { value: "YEARS" } });
    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    fireEvent.click(content.getByRole("radio", { name: "20 km" }));

    const quickDateButton = content.getByRole("button", { name: "2 days ago" });
    fireEvent.click(quickDateButton);
    fireEvent.click(quickDateButton);

    expect(animal).toBeChecked();
    expect(title).toHaveValue("  Milo  ");
    expect(description).toHaveValue("  Brown dog  ");
    expect(age).toHaveValue("4");
    expect(ageUnit).toHaveValue("YEARS");
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
    expect(map).toHaveAttribute("data-search-radius", "20");
    expect(quickDateButton).toHaveAttribute("aria-pressed", "true");
  });
});
