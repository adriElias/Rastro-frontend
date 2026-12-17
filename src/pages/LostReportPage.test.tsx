import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { LostReportPage } from "@/pages/LostReportPage";
import * as lostReports from "@/services/lostReports";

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

function renderPageInStrictMode() {
  vi.stubEnv("VITE_GEOAPIFY_API_KEY", "test-geoapify-key");

  return render(
    <StrictMode>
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
      </AuthContext.Provider>
    </StrictMode>,
  );
}

function formatLocalDate(date: Date) {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function completeReportForm(container: HTMLElement) {
  const content = within(container);
  fireEvent.change(content.getByRole("textbox", { name: "Report title" }), {
    target: { value: "Luna, golden retriever" },
  });
  fireEvent.change(content.getByRole("textbox", { name: "Description" }), {
    target: { value: "Golden coat and red collar" },
  });
  fireEvent.change(content.getByLabelText("Date lost"), {
    target: { value: formatLocalDate(new Date()) },
  });
  fireEvent.change(content.getByLabelText(/approx\. time/i), { target: { value: "00:00" } });
  fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
  fireEvent.click(content.getByRole("radio", { name: "5 km" }));
}

function createImageFile(name: string, type: string, size = 1) {
  return new File([new Uint8Array(size)], name, { type });
}

function selectImage(input: HTMLInputElement, file: File) {
  fireEvent.change(input, { target: { files: [file] } });
}

let objectUrlMocks: ReturnType<typeof mockObjectUrlApis> | null = null;

function mockObjectUrlApis() {
  let nextId = 0;
  const created: Array<{ file: Blob; url: string }> = [];
  const revoked: string[] = [];
  const referencedAtRevoke: Array<{ url: string; referenced: boolean }> = [];
  const createDescriptor = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  const revokeDescriptor = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  const createObjectURL = vi.fn((file: Blob) => {
    const url = `blob:test-image-${++nextId}`;
    created.push({ file, url });
    return url;
  });
  const revokeObjectURL = vi.fn((url: string) => {
    revoked.push(url);
    referencedAtRevoke.push({
      url,
      referenced: Array.from(document.querySelectorAll("img[src]"))
        .some((image) => image.getAttribute("src") === url),
    });
  });

  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: revokeObjectURL,
  });

  return {
    created,
    revoked,
    referencedAtRevoke,
    createObjectURL,
    restore() {
      if (createDescriptor) Object.defineProperty(URL, "createObjectURL", createDescriptor);
      else Reflect.deleteProperty(URL, "createObjectURL");
      if (revokeDescriptor) Object.defineProperty(URL, "revokeObjectURL", revokeDescriptor);
      else Reflect.deleteProperty(URL, "revokeObjectURL");
    },
  };
}

function installObjectUrlMocks() {
  objectUrlMocks = mockObjectUrlApis();
  return objectUrlMocks;
}

function getPreview(container: HTMLElement, url: string) {
  return container.querySelector<HTMLImageElement>(`img[src="${url}"]`);
}

function dispatchSelection(input: HTMLInputElement, file: File) {
  Object.defineProperty(input, "files", {
    configurable: true,
    value: [file],
  });
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

afterEach(() => {
  cleanup();
  objectUrlMocks?.restore();
  objectUrlMocks = null;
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
    expect(content.getByRole("link", { name: "Back to report types" })).toHaveAttribute("href", "/report");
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

  it("toggles the selected search radius without changing the selected coordinates", () => {
    const { container } = renderPage();
    const content = within(container);
    const map = content.getByRole("region", { name: "Lost report location map" });
    const fiveKm = content.getByRole("radio", { name: "5 km" });

    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    fireEvent.click(content.getByRole("radio", { name: "10 km" }));
    expect(map).toHaveAttribute("data-search-radius", "10");
    fireEvent.click(content.getByRole("radio", { name: "10 km" }));
    expect(content.getByRole("radio", { name: "10 km" })).not.toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "none");
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");

    fireEvent.click(fiveKm);
    expect(fiveKm).toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "5");
    fireEvent.click(fiveKm);
    expect(fiveKm).not.toBeChecked();
    expect(map).toHaveAttribute("data-search-radius", "none");
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
  });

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

  it("allows submission to validate the form and keeps draft saving disabled", () => {
    const { container } = renderPage();
    const content = within(container);

    expect(content.getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("offers one accessible native file input for choosing a supported image", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery");
    const activationLabel = content.getByText("Choose from gallery").closest("label");

    expect(input).toHaveAttribute("type", "file");
    expect(input).toHaveAttribute("accept", ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp");
    expect(input).not.toHaveAttribute("multiple");
    expect(input).not.toHaveAttribute("capture");
    expect(input).toHaveAccessibleName("Choose from gallery");
    expect(input).toHaveAttribute("aria-describedby");
    expect(activationLabel).toHaveAttribute("for", input.id);
    expect(input).toHaveClass("peer");
    expect(activationLabel).toHaveClass("peer-focus-visible:outline");
    expect(content.getByText("JPG, PNG or WebP · Max. 5 MiB")).toBeInTheDocument();
    expect(content.queryByText(/drag it here/i)).not.toBeInTheDocument();
  });

  it.each([
    ["photo.jpg", "image/jpeg"],
    ["photo.png", "image/png"],
    ["photo.webp", "image/webp"],
  ])("retains metadata-valid %s as a pending candidate", (name, type) => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;
    const file = createImageFile(name, type);

    selectImage(input, file);

    expect(content.getByRole("status")).toHaveTextContent(`Loading photo preview: ${name}`);
    expect(content.queryByRole("img", { name: /selected photo/i })).not.toBeInTheDocument();
    expect(input.value).toBe("");
    expect(content.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it.each([
    {
      name: "oversized file",
      file: createImageFile("large.png", "image/png", 5_242_881),
      message: "Image must be 5 MiB or smaller.",
    },
    {
      name: "empty file",
      file: createImageFile("empty.jpg", "image/jpeg", 0),
      message: "Choose a non-empty image file.",
    },
    {
      name: "unsupported format",
      file: createImageFile("animation.gif", "image/gif"),
      message: "Choose a JPEG, PNG or WebP image.",
    },
    {
      name: "missing MIME metadata",
      file: createImageFile("unknown.jpg", ""),
      message: "The image file type is not supported.",
    },
  ])("rejects an invalid $name with accessible feedback", ({ file, message }) => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery");

    selectImage(input as HTMLInputElement, file);

    const error = content.getByRole("alert");
    expect(error).toHaveTextContent(message);
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input.getAttribute("aria-describedby")?.split(" ")).toContain(error.id);
    expect(input).toHaveValue("");
    expect(content.queryByText(/selected for preview:/i)).not.toBeInTheDocument();
    expect(content.getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("replaces a pending candidate with a newly selected valid file", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("first.jpg", "image/jpeg"));
    selectImage(input, createImageFile("second.webp", "image/webp"));

    expect(content.queryByText("Loading photo preview: first.jpg")).not.toBeInTheDocument();
    expect(content.getByText("Loading photo preview: second.webp")).toBeInTheDocument();
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("invalidates an earlier pending candidate when a new selection is rejected", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("first.jpg", "image/jpeg"));
    selectImage(input, createImageFile("second.gif", "image/gif"));

    expect(content.queryByText("Loading photo preview: first.jpg")).not.toBeInTheDocument();
    expect(content.queryByText("Loading photo preview: second.gif")).not.toBeInTheDocument();
    expect(content.getByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image.");
  });

  it("preserves the pending candidate when the picker returns no file", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("pending.png", "image/png"));
    fireEvent.change(input, { target: { files: [] } });

    expect(content.getByText("Loading photo preview: pending.png")).toBeInTheDocument();
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("clears validation feedback after a valid candidate is selected", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("bad.gif", "image/gif"));
    selectImage(input, createImageFile("good.jpg", "image/jpeg"));

    expect(content.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-invalid");
    expect(content.getByText("Loading photo preview: good.jpg")).toBeInTheDocument();
  });

  it("allows selecting the same file again after input reset", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;
    const file = createImageFile("same.jpg", "image/jpeg");

    selectImage(input, file);
    expect(input.value).toBe("");
    selectImage(input, file);

    expect(content.getByText("Loading photo preview: same.jpg")).toBeInTheDocument();
    expect(input.value).toBe("");
  });

  it("removes a pending candidate and clears its feedback without changing other fields", () => {
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("bad.gif", "image/gif"));
    selectImage(input, createImageFile("pending.jpg", "image/jpeg"));
    fireEvent.click(content.getByRole("button", { name: "Remove photo" }));

    expect(content.queryByText("Loading photo preview: pending.jpg")).not.toBeInTheDocument();
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it("preserves all existing form values when an image candidate is selected, rejected or removed", () => {
    const { container } = renderPage();
    const content = within(container);
    const animal = content.getByRole("radio", { name: "Cat" });
    const title = content.getByRole("textbox", { name: "Report title" });
    const description = content.getByRole("textbox", { name: "Description" });
    const age = content.getByLabelText(/approximate age/i);
    const ageUnit = content.getByRole("combobox", { name: "Age unit" });
    const date = content.getByLabelText("Date lost");
    const time = content.getByLabelText(/approx\. time/i);
    const map = content.getByRole("region", { name: "Lost report location map" });
    const radius = content.getByRole("radio", { name: "10 km" });
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    fireEvent.click(animal);
    fireEvent.change(title, { target: { value: "Milo" } });
    fireEvent.change(description, { target: { value: "Brown coat" } });
    fireEvent.change(age, { target: { value: "3" } });
    fireEvent.change(ageUnit, { target: { value: "YEARS" } });
    fireEvent.change(date, { target: { value: "2024-01-02" } });
    fireEvent.change(time, { target: { value: "10:30" } });
    fireEvent.click(content.getByRole("button", { name: "Simulate map selection" }));
    fireEvent.click(radius);

    selectImage(input, createImageFile("first.jpg", "image/jpeg"));
    selectImage(input, createImageFile("second.png", "image/png"));
    selectImage(input, createImageFile("invalid.gif", "image/gif"));
    selectImage(input, createImageFile("third.webp", "image/webp"));
    fireEvent.click(content.getByRole("button", { name: "Remove photo" }));

    expect(animal).toBeChecked();
    expect(title).toHaveValue("Milo");
    expect(description).toHaveValue("Brown coat");
    expect(age).toHaveValue("3");
    expect(ageUnit).toHaveValue("YEARS");
    expect(date).toHaveValue("2024-01-02");
    expect(time).toHaveValue("10:30");
    expect(map).toHaveAttribute("data-selected-location", "41.40338,2.17403");
    expect(map).toHaveAttribute("data-search-radius", "10");
    expect(radius).toBeChecked();
    expect(content.getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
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

describe("LostReportPage image preview lifecycle", () => {
  it("creates a local URL for a metadata-valid pending candidate without accepting it", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;
    const file = createImageFile("pending.jpg", "image/jpeg");

    selectImage(input, file);

    expect(urls.createObjectURL).toHaveBeenCalledWith(file);
    expect(urls.created).toHaveLength(1);
    const candidatePreview = getPreview(container, urls.created[0].url);
    expect(candidatePreview).toBeInTheDocument();
    expect(candidatePreview).toHaveAttribute("aria-hidden", "true");
    expect(content.getByRole("status")).toHaveTextContent("Loading photo preview: pending.jpg");
    expect(content.queryByRole("img", { name: "Selected photo: pending.jpg" })).not.toBeInTheDocument();
    expect(content.getByRole("button", { name: "Continue" })).toBeDisabled();
  });

  it("rejects invalid metadata without creating an Object URL", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("unsupported.gif", "image/gif"));

    expect(urls.createObjectURL).not.toHaveBeenCalled();
    expect(content.getByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image.");
    expect(container.querySelector("img[src^='blob:']")).not.toBeInTheDocument();
  });

  it("promotes a loaded candidate and preserves its image DOM node and URL", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("promoted.png", "image/png"));
    const url = urls.created[0].url;
    const candidatePreview = getPreview(container, url);
    expect(candidatePreview).toBeInTheDocument();

    fireEvent.load(candidatePreview as HTMLImageElement);

    const acceptedPreview = getPreview(container, url);
    expect(acceptedPreview).toBe(candidatePreview);
    expect(acceptedPreview).toHaveAccessibleName("Selected photo: promoted.png");
    expect(urls.revoked).not.toContain(url);
    expect(content.getByText("Accepted photo: promoted.png")).toBeInTheDocument();
    expect(content.queryByText(/loading photo preview:/i)).not.toBeInTheDocument();
  });

  it("ignores duplicate load and error events after promotion", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("once.webp", "image/webp"));
    const url = urls.created[0].url;
    const candidatePreview = getPreview(container, url) as HTMLImageElement;
    act(() => {
      fireEvent.load(candidatePreview);
      fireEvent.load(candidatePreview);
      fireEvent.error(candidatePreview);
    });

    expect(getPreview(container, url)).toBe(candidatePreview);
    expect(urls.revoked).not.toContain(url);
    expect(within(container).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("rejects a failed initial preview and releases its candidate URL", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("broken.jpg", "image/jpeg"));
    const url = urls.created[0].url;
    fireEvent.error(getPreview(container, url) as HTMLImageElement);

    expect(getPreview(container, url)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(url);
    expect(content.getByRole("alert")).toHaveTextContent("Could not load the photo preview.");
    expect(content.queryByText(/accepted photo:/i)).not.toBeInTheDocument();
  });

  it("shows feedback and preserves the accepted image if URL creation fails", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("obsolete-candidate.png", "image/png"));
    const obsoleteCandidateUrl = urls.created[1].url;
    urls.createObjectURL.mockImplementationOnce(() => {
      throw new Error("browser allocation failed");
    });

    selectImage(input, createImageFile("replacement.png", "image/png"));

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(getPreview(container, obsoleteCandidateUrl)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(obsoleteCandidateUrl);
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(content.getByText("Accepted photo: accepted.jpg")).toBeInTheDocument();
    expect(content.getByRole("alert")).toHaveTextContent("Could not prepare the replacement photo preview. Your previous photo was kept.");
    expect(content.queryByText(/loading photo preview:/i)).not.toBeInTheDocument();
    expect(urls.created).toHaveLength(2);
  });

  it("keeps the accepted preview visible and active while a replacement loads", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("first.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    const acceptedImage = getPreview(container, acceptedUrl);

    selectImage(input, createImageFile("replacement.webp", "image/webp"));
    const candidateUrl = urls.created[1].url;

    expect(getPreview(container, acceptedUrl)).toBe(acceptedImage);
    expect(getPreview(container, candidateUrl)).toBeInTheDocument();
    expect(content.getByText("Accepted photo: first.jpg")).toBeInTheDocument();
    expect(content.getByText("Loading photo preview: replacement.webp")).toBeInTheDocument();
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(content.getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(content.getByRole("button", { name: "Save draft" })).toBeDisabled();
  });

  it("preserves an accepted image when replacement metadata is rejected", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("kept.png", "image/png"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("invalid.gif", "image/gif"));

    expect(urls.createObjectURL).toHaveBeenCalledTimes(1);
    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(content.getByText("Accepted photo: kept.png")).toBeInTheDocument();
    expect(content.getByRole("alert")).toHaveTextContent("Your replacement was rejected: Choose a JPEG, PNG or WebP image. Your previous photo was kept.");

    selectImage(input, createImageFile("recovered.webp", "image/webp"));
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
    expect(content.getByText("Accepted photo: kept.png")).toBeInTheDocument();
    expect(content.getByText("Loading photo preview: recovered.webp")).toBeInTheDocument();
  });

  it("preserves an accepted image when a replacement preview fails", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("kept.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("bad-replacement.png", "image/png"));
    const candidateUrl = urls.created[1].url;
    fireEvent.error(getPreview(container, candidateUrl) as HTMLImageElement);

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(urls.revoked).toContain(candidateUrl);
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(urls.referencedAtRevoke).toContainEqual({ url: candidateUrl, referenced: false });
    expect(content.getByRole("alert")).toHaveTextContent("The replacement preview could not be loaded. Your previous photo was kept.");
  });

  it("promotes a successful replacement and releases the previous URL after commit", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("old.jpg", "image/jpeg"));
    const oldUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, oldUrl) as HTMLImageElement);
    selectImage(input, createImageFile("new.png", "image/png"));
    const newUrl = urls.created[1].url;
    const candidateNode = getPreview(container, newUrl);

    expect(getPreview(container, oldUrl)).toBeInTheDocument();
    fireEvent.load(candidateNode as HTMLImageElement);

    expect(getPreview(container, newUrl)).toBe(candidateNode);
    expect(getPreview(container, oldUrl)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(oldUrl);
    expect(urls.revoked).not.toContain(newUrl);
    expect(urls.referencedAtRevoke).toContainEqual({ url: oldUrl, referenced: false });
    expect(content.getByText("Accepted photo: new.png")).toBeInTheDocument();
  });

  it("cancels a replacement while preserving the accepted image and only releasing the candidate", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.webp", "image/webp"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("candidate.jpg", "image/jpeg"));
    const candidateUrl = urls.created[1].url;

    const candidateNode = getPreview(container, candidateUrl) as HTMLImageElement;
    input.addEventListener("focus", () => {
      expect(candidateNode.isConnected).toBe(true);
      fireEvent.error(candidateNode);
    }, { once: true });
    fireEvent.click(content.getByRole("button", { name: "Cancel replacement" }));

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(getPreview(container, candidateUrl)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(candidateUrl);
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(content.getByText("Accepted photo: accepted.webp")).toBeInTheDocument();
  });

  it("preserves accepted and pending images when the native picker returns no file", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("pending.png", "image/png"));
    const candidateUrl = urls.created[1].url;
    fireEvent.change(input, { target: { files: [] } });

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(getPreview(container, candidateUrl)).toBeInTheDocument();
    expect(urls.createObjectURL).toHaveBeenCalledTimes(2);
    expect(urls.revoked).toEqual([]);
    expect(content.getByText("Loading photo preview: pending.png")).toBeInTheDocument();
  });

  it("preserves accepted image and validation feedback when the native picker is cancelled", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("invalid.gif", "image/gif"));
    const previousFeedback = content.getByRole("alert").textContent;
    fireEvent.change(input, { target: { files: [] } });

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(content.getByRole("alert")).toHaveTextContent(previousFeedback ?? "");
    expect(urls.revoked).not.toContain(acceptedUrl);
  });

  it("ignores a late load from an obsolete candidate while its node is still connected", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("candidate-a.jpg", "image/jpeg"));
    const oldUrl = urls.created[0].url;
    const oldNode = getPreview(container, oldUrl) as HTMLImageElement;

    const createObjectURL = urls.createObjectURL.getMockImplementation();
    urls.createObjectURL.mockImplementationOnce((file) => {
      expect(oldNode.isConnected).toBe(true);
      fireEvent.load(oldNode);
      return createObjectURL!(file);
    });
    dispatchSelection(input, createImageFile("candidate-b.png", "image/png"));

    expect(getPreview(container, oldUrl)).not.toBeInTheDocument();
    expect(getPreview(container, urls.created[1].url)).toBeInTheDocument();
    expect(content.getByText("Loading photo preview: candidate-b.png")).toBeInTheDocument();
    expect(content.queryByText("Accepted photo: candidate-a.jpg")).not.toBeInTheDocument();
  });

  it("ignores a late error from an obsolete candidate while its node is still connected", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("candidate-a.jpg", "image/jpeg"));
    const oldUrl = urls.created[0].url;
    const oldNode = getPreview(container, oldUrl) as HTMLImageElement;

    const createObjectURL = urls.createObjectURL.getMockImplementation();
    urls.createObjectURL.mockImplementationOnce((file) => {
      expect(oldNode.isConnected).toBe(true);
      fireEvent.error(oldNode);
      return createObjectURL!(file);
    });
    dispatchSelection(input, createImageFile("candidate-b.png", "image/png"));

    expect(getPreview(container, urls.created[1].url)).toBeInTheDocument();
    expect(content.getByText("Loading photo preview: candidate-b.png")).toBeInTheDocument();
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("distinguishes separate files with identical filenames", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;

    const firstFile = createImageFile("same-name.jpg", "image/jpeg");
    const secondFile = createImageFile("same-name.jpg", "image/jpeg");
    selectImage(input, firstFile);
    const firstUrl = urls.created[0].url;
    selectImage(input, secondFile);
    const secondUrl = urls.created[1].url;

    expect(firstFile).not.toBe(secondFile);
    expect(urls.created.map(({ file }) => file)).toEqual([firstFile, secondFile]);
    expect(getPreview(container, firstUrl)).not.toBeInTheDocument();
    expect(getPreview(container, secondUrl)).toBeInTheDocument();
    expect(urls.revoked).toContain(firstUrl);
  });

  it("assigns a new identity and URL when the same File is selected again", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;
    const sameFile = createImageFile("same.jpg", "image/jpeg");

    selectImage(input, sameFile);
    const firstUrl = urls.created[0].url;
    selectImage(input, sameFile);
    const secondUrl = urls.created[1].url;

    expect(urls.created).toHaveLength(2);
    expect(getPreview(container, firstUrl)).not.toBeInTheDocument();
    expect(getPreview(container, secondUrl)).toBeInTheDocument();
    expect(urls.revoked).toContain(firstUrl);
    expect(urls.revoked).not.toContain(secondUrl);
  });

  it("invalidates an earlier candidate on an invalid new selection", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("pending.jpg", "image/jpeg"));
    const pendingUrl = urls.created[0].url;
    dispatchSelection(input, createImageFile("invalid.gif", "image/gif"));

    expect(getPreview(container, pendingUrl)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(pendingUrl);
    expect(content.getByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image.");
  });

  it("removes accepted and pending resources and prevents later promotion", () => {
    const urls = installObjectUrlMocks();
    const { container } = renderPage();
    const content = within(container);
    const input = content.getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("pending.png", "image/png"));
    const candidateUrl = urls.created[1].url;
    const candidateNode = getPreview(container, candidateUrl) as HTMLImageElement;

    input.addEventListener("focus", () => {
      expect(candidateNode.isConnected).toBe(true);
      fireEvent.load(candidateNode);
    }, { once: true });
    fireEvent.click(content.getByRole("button", { name: "Remove photo" }));

    expect(getPreview(container, acceptedUrl)).not.toBeInTheDocument();
    expect(getPreview(container, candidateUrl)).not.toBeInTheDocument();
    expect(urls.revoked).toContain(acceptedUrl);
    expect(urls.revoked).toContain(candidateUrl);
    expect(urls.referencedAtRevoke).toContainEqual({ url: acceptedUrl, referenced: false });
    expect(urls.referencedAtRevoke).toContainEqual({ url: candidateUrl, referenced: false });
    expect(content.queryByRole("alert")).not.toBeInTheDocument();
    expect(input).toHaveFocus();
  });

  it("releases all remaining accepted and candidate URLs on actual unmount", () => {
    const urls = installObjectUrlMocks();
    const { container, unmount } = renderPage();
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("pending.webp", "image/webp"));
    const candidateUrl = urls.created[1].url;

    unmount();

    expect(urls.revoked).toContain(acceptedUrl);
    expect(urls.revoked).toContain(candidateUrl);
    expect(urls.referencedAtRevoke.every(({ referenced }) => !referenced)).toBe(true);
    expect(urls.revoked.filter((url) => url === acceptedUrl)).toHaveLength(1);
    expect(urls.revoked.filter((url) => url === candidateUrl)).toHaveLength(1);
  });

  it("does not revoke active resources during StrictMode effect replay or replacement", () => {
    const urls = installObjectUrlMocks();
    const { container, unmount } = renderPageInStrictMode();
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;

    selectImage(input, createImageFile("strict-accepted.jpg", "image/jpeg"));
    const acceptedUrl = urls.created[0].url;
    fireEvent.load(getPreview(container, acceptedUrl) as HTMLImageElement);
    selectImage(input, createImageFile("strict-candidate.png", "image/png"));
    const candidateUrl = urls.created[1].url;

    expect(getPreview(container, acceptedUrl)).toBeInTheDocument();
    expect(getPreview(container, candidateUrl)).toBeInTheDocument();
    expect(urls.createObjectURL).toHaveBeenCalledTimes(2);
    expect(within(container).getByLabelText("Replace photo")).toHaveAttribute("type", "file");
    expect(urls.revoked).not.toContain(acceptedUrl);
    expect(urls.revoked).not.toContain(candidateUrl);

    unmount();
    expect(urls.revoked).toContain(acceptedUrl);
    expect(urls.revoked).toContain(candidateUrl);
  });
});

describe("LostReportPage creation flow", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sets the LOST creation location from browser geolocation while preserving the chosen radius", async () => {
    const navigatorDescriptor = Object.getOwnPropertyDescriptor(navigator, "geolocation");
    const secureContextDescriptor = Object.getOwnPropertyDescriptor(window, "isSecureContext");
    const successCallbacks: PositionCallback[] = [];
    const getCurrentPosition = vi.fn((success: PositionCallback) => { successCallbacks.push(success); });
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition } as unknown as Geolocation,
    });
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const content = within(container);
    const locationButton = content.getByRole("button", { name: "Use my current location" });
    const map = content.getByRole("region", { name: "Lost report location map" });

    try {
      expect(locationButton).toBeEnabled();
      expect(getCurrentPosition).not.toHaveBeenCalled();
      fireEvent.click(locationButton);
      expect(getCurrentPosition).toHaveBeenCalledOnce();
      await act(async () => successCallbacks[0]?.({
        coords: { latitude: 40.12345678, longitude: -74.9876543 } as GeolocationCoordinates,
        timestamp: Date.now(),
      } as GeolocationPosition));

      expect(map).toHaveAttribute("data-selected-location", "40.123457,-74.987654");
      expect(map).toHaveAttribute("data-search-radius", "5");
      expect(create).not.toHaveBeenCalled();
      fireEvent.click(content.getByRole("button", { name: "Continue" }));
      await waitFor(() => expect(create).toHaveBeenCalledOnce());
      expect(create.mock.calls[0][0]).toMatchObject({
        location: { latitude: 40.123457, longitude: -74.987654 },
        searchRadiusKm: 5,
      });
    } finally {
      if (navigatorDescriptor) Object.defineProperty(navigator, "geolocation", navigatorDescriptor);
      else delete (navigator as Navigator & { geolocation?: Geolocation }).geolocation;
      if (secureContextDescriptor) Object.defineProperty(window, "isSecureContext", secureContextDescriptor);
      else delete (window as Window & { isSecureContext?: boolean }).isSecureContext;
    }
  });

  function mockCreation() {
    return vi.spyOn(lostReports, "createLostReport").mockResolvedValue({
      id: "report-123",
      title: "Luna, golden retriever",
      description: "Golden coat and red collar",
      animalType: "DOG",
      lostAt: new Date().toISOString(),
      latitude: 41.40338,
      longitude: 2.17403,
      searchRadiusKm: 5,
      approxAge: null,
      ageUnit: null,
      photoUrl: null,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    });
  }

  it("validates all required form data before making a request", async () => {
    const create = mockCreation();
    const { container } = renderPage();

    await act(async () => {
      fireEvent.click(within(container).getByRole("button", { name: "Continue" }));
    });

    expect(create).not.toHaveBeenCalled();
    expect(within(container).getByText("Enter a report title")).toBeInTheDocument();
    expect(within(container).getByText("Select a valid location")).toBeInTheDocument();
  });

  it("requires a search radius again after the selected radius is cleared", async () => {
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const content = within(container);
    fireEvent.click(content.getByRole("radio", { name: "5 km" }));

    fireEvent.click(content.getByRole("button", { name: "Continue" }));

    expect(create).not.toHaveBeenCalled();
    expect(content.getByText("Select a supported search radius")).toBeInTheDocument();
  });

  it("blocks submission until the selected photo preview is accepted", async () => {
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;
    selectImage(input, createImageFile("luna.jpg", "image/jpeg"));

    expect(within(container).getByRole("button", { name: "Continue" })).toBeDisabled();
    expect(create).not.toHaveBeenCalled();
  });

  it("submits normalized form data once and confirms successful creation", async () => {
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const form = container.querySelector("form") as HTMLFormElement;
    let resolveRequest!: (value: Awaited<ReturnType<typeof lostReports.createLostReport>>) => void;
    create.mockReturnValue(new Promise((resolve) => { resolveRequest = resolve; }));

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(create).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      title: "Luna, golden retriever",
      animalType: "DOG",
      location: { latitude: 41.40338, longitude: 2.17403 },
      searchRadiusKm: 5,
    }), undefined);
    expect(within(container).getByRole("button", { name: "Creating report…" })).toBeDisabled();

    await act(async () => {
      resolveRequest({
        id: "report-123", title: "Luna", description: "Golden coat", animalType: "DOG",
        lostAt: new Date().toISOString(), latitude: 41.40338, longitude: 2.17403,
        searchRadiusKm: 5, approxAge: null, ageUnit: null, photoUrl: null,
        status: "ACTIVE", createdAt: new Date().toISOString(),
      });
    });

    expect(within(container).getByText("Your report was created")).toBeInTheDocument();
    expect(within(container).getByRole("button", { name: "Create another report" })).toBeInTheDocument();
    expect(create).toHaveBeenCalledOnce();
  });

  it("submits only the accepted photo", async () => {
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const input = within(container).getByLabelText("Choose from gallery") as HTMLInputElement;
    const photo = createImageFile("luna.png", "image/png");
    selectImage(input, photo);
    fireEvent.load(container.querySelector("img[src^='blob:']") as HTMLImageElement);

    await act(async () => {
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    });

    expect(create).toHaveBeenCalledWith(expect.anything(), photo);
  });

  it("keeps phone disclosure opt-in unchecked by default and submits explicit permission", async () => {
    const create = mockCreation();
    const { container } = renderPage();
    completeReportForm(container);
    const permission = within(container).getByRole("checkbox", {
      name: /I agree to show my phone number to signed-in visitors/i,
    });
    expect(permission).not.toBeChecked();
    fireEvent.click(permission);

    await act(async () => {
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    });

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ ownerContactAllowed: true }), undefined);
  });

  it("preserves form values after a recoverable failure", async () => {
    const create = mockCreation().mockRejectedValue(
      new lostReports.LostReportCreationError("Image storage is temporarily unavailable.", "recoverable"),
    );
    const { container } = renderPage();
    completeReportForm(container);

    await act(async () => {
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    });

    expect(within(container).getByRole("alert")).toHaveTextContent("Image storage is temporarily unavailable.");
    expect(within(container).getByRole("textbox", { name: "Report title" })).toHaveValue("Luna, golden retriever");
    expect(within(container).getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(create).toHaveBeenCalledOnce();
  });

  it("does not retry or permit immediate resubmission after an uncertain outcome", async () => {
    const create = mockCreation().mockRejectedValue(
      new lostReports.LostReportCreationError("We could not confirm whether your report was created.", "uncertain"),
    );
    const { container } = renderPage();
    completeReportForm(container);

    await act(async () => {
      fireEvent.submit(container.querySelector("form") as HTMLFormElement);
    });

    expect(create).toHaveBeenCalledOnce();
    expect(within(container).getByRole("heading", { name: "Creation could not be confirmed" })).toBeInTheDocument();
    expect(within(container).getByRole("button", { name: "Return to reports" })).toBeInTheDocument();
    expect(within(container).queryByRole("button", { name: "Continue" })).not.toBeInTheDocument();
  });
});
