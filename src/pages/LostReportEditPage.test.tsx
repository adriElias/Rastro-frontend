import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import * as lostReports from "@/services/lostReports";
import { LostReportPage } from "@/pages/LostReportPage";
import { LostReportDetailPage } from "@/pages/LostReportDetailPage";
import { i18n } from "@/i18n";

vi.mock("@/components/reports/LocationMapPicker", () => ({
  LocationMapPicker: ({
    selectedLocation,
    onLocationChange,
  }: {
    selectedLocation: { latitude: number; longitude: number } | null;
    onLocationChange?: (location: { latitude: number; longitude: number }) => void;
  }) => (
    <div role="region" aria-label="Lost report location map">
      <span>{selectedLocation ? `${selectedLocation.latitude},${selectedLocation.longitude}` : "No location"}</span>
      <button type="button" onClick={() => onLocationChange?.({ latitude: 42, longitude: 3 })}>Change location</button>
    </div>
  ),
}));

vi.mock("@/components/reports/ReadOnlyLocationMap", () => ({
  ReadOnlyLocationMap: () => <div role="region" aria-label="Approximate report map" />,
}));

const editData = {
  id: "report-1",
  createdAt: "2026-11-20T17:31:00Z",
  title: "Lost dog near the park",
  description: "Brown coat, blue collar",
  animalType: "DOG" as const,
  lostAt: "2026-11-20T17:30:45Z",
  latitude: 41.387401,
  longitude: 2.168601,
  searchRadiusKm: 30.25,
  approxAge: 4,
  ageUnit: "YEARS" as const,
  photoUrl: "https://res.cloudinary.com/demo/dog.jpg",
  ownerContactAllowed: true,
};

const publicReport = {
  id: "report-1",
  title: "Updated lost dog",
  description: "Brown coat, blue collar",
  animalType: "DOG" as const,
  approxAge: 4,
  ageUnit: "YEARS" as const,
  lostAt: editData.lostAt,
  searchRadiusKm: 30.25,
  photoUrl: editData.photoUrl,
  status: "ACTIVE",
  createdAt: "2026-11-20T17:31:00Z",
  approximateLatitude: 41.39,
  approximateLongitude: 2.17,
  isOwner: true,
};

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
let nextPreviewId = 0;

function createImageFile(name: string, type: string) {
  return new File([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], name, { type });
}

function renderEdit() {
  return render(
    <AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/pets/report-1/edit"]}>
        <Routes>
          <Route path="/pets/:id/edit" element={<LostReportPage mode="edit" />} />
          <Route path="/pets/:id" element={<LostReportDetailPage />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function localDate(value: string) {
  const date = new Date(value);
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function localTime(value: string) {
  const date = new Date(value);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  if (originalCreateObjectUrl) Object.defineProperty(URL, "createObjectURL", originalCreateObjectUrl);
  else Reflect.deleteProperty(URL, "createObjectURL");
  await i18n.changeLanguage("en");
});

beforeEach(() => {
  nextPreviewId = 0;
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: vi.fn(() => `blob:edit-preview-${++nextPreviewId}`),
  });
});

describe("lost report editing", () => {
  it("localizes EDIT LOST while preserving loaded report values", async () => {
    await i18n.changeLanguage("es");
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    renderEdit();

    expect(await screen.findByRole("heading", { name: "Editar aviso de mascota perdida" })).toBeInTheDocument();
    const title = screen.getByRole("textbox", { name: "Título del aviso" });
    expect(title).toHaveValue(editData.title);
    await i18n.changeLanguage("ca");

    expect(screen.getByRole("heading", { name: "Edita l'avís de mascota perduda" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Títol de l'avís" })).toHaveValue(editData.title);
    expect(screen.getByRole("button", { name: "Desa els canvis" })).toBeInTheDocument();
  });

  it("prefills owner data, shows the original photograph read-only and preserves untouched values", async () => {
    const getEdit = vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(publicReport);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    const { container } = renderEdit();

    expect(await screen.findByRole("heading", { name: "Edit lost animal report" })).toBeInTheDocument();
    const actions = screen.getByRole("group", { name: "Report actions" });
    expect(actions).toHaveClass("sticky", "bottom-[var(--mobile-actions-offset)]", "lg:bottom-0");
    expect(actions).toHaveClass("w-full", "before:w-screen", "before:left-1/2", "before:-translate-x-1/2");
    expect(actions).not.toHaveClass("w-screen", "left-1/2", "-translate-x-1/2");
    expect(actions).not.toHaveClass("fixed");
    expect(actions.closest("form")).not.toHaveClass("contents");
    expect(actions.firstElementChild).toHaveClass("mx-auto", "max-w-3xl");
    expect(actions.querySelector("p")).toHaveClass("text-center");
    expect(screen.getByRole("img", { name: /person on their phone thinking of their golden retriever/i })).toHaveAttribute(
      "src",
      "/images/lost-report-hero.png",
    );
    expect(screen.getByRole("link", { name: "Cancel and return to report" })).toHaveAttribute("href", "/pets/report-1");
    expect(screen.queryByRole("link", { name: "Back to report types" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Report title" })).toHaveValue(editData.title);
    expect(screen.getByRole("textbox", { name: "Description" })).toHaveValue(editData.description);
    expect(screen.getByLabelText("Date lost")).toHaveValue(localDate(editData.lostAt));
    expect(screen.getByLabelText(/approx\. time/i)).toHaveValue(localTime(editData.lostAt));
    expect(screen.getByRole("checkbox", { name: /I agree to show my phone number/i })).toBeChecked();
    expect(screen.getByRole("img", { name: "Existing lost report photograph" })).toHaveAttribute("src", editData.photoUrl);
    expect(screen.getByRole("img", { name: "Existing lost report photograph" })).toHaveClass("object-contain");
    expect(container.querySelector("img[aria-hidden='true']")).toHaveAttribute("src", editData.photoUrl);
    expect(screen.getByLabelText("Choose replacement photo")).toBeInTheDocument();
    expect(getEdit).toHaveBeenCalledWith("report-1", expect.any(AbortSignal));

    fireEvent.change(screen.getByRole("textbox", { name: "Report title" }), { target: { value: "Updated lost dog" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByRole("heading", { name: "Updated lost dog" });
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({
      title: "Updated lost dog",
      description: editData.description,
      lostAt: editData.lostAt,
      latitude: editData.latitude,
      longitude: editData.longitude,
      searchRadiusKm: editData.searchRadiusKm,
      approxAge: editData.approxAge,
      ageUnit: editData.ageUnit,
      ownerContactAllowed: true,
      photoAction: "KEEP",
    }), undefined);
    expect(update.mock.calls[0][1]).not.toHaveProperty("createdAt");
    expect(await screen.findByRole("status")).toHaveTextContent("Report updated successfully.");
    expect(lostReports.getLostReport).toHaveBeenCalledWith("report-1", expect.any(AbortSignal));
  });

  it("previews and replaces an existing photograph only when saving", async () => {
    const newPhotoUrl = "https://res.cloudinary.com/demo/replaced-dog.png";
    const replacementReport = { ...publicReport, photoUrl: newPhotoUrl };
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(replacementReport);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(replacementReport);
    const { container } = renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    const replacement = createImageFile("replacement.png", "image/png");
    fireEvent.change(screen.getByLabelText("Choose replacement photo"), { target: { files: [replacement] } });

    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(screen.getByRole("img", { name: "Existing lost report photograph" })).toHaveAttribute("src", editData.photoUrl);
    fireEvent.load(container.querySelector("img[src^='blob:']") as HTMLImageElement);
    expect(screen.getByRole("img", { name: `Selected replacement photo: ${replacement.name}` })).toHaveAttribute("src", "blob:edit-preview-1");
    expect(screen.getByRole("img", { name: `Selected replacement photo: ${replacement.name}` })).toHaveClass("object-contain");

    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("img", { name: "Updated lost dog" })).toHaveAttribute("src", newPhotoUrl);
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ photoAction: "REPLACE" }), replacement);
  });

  it("adds a photograph to a report that did not have one", async () => {
    const withoutPhoto = { ...editData, photoUrl: null };
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(withoutPhoto);
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(publicReport);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    const { container } = renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    expect(screen.getByText("No photograph is currently attached to this report.")).toBeInTheDocument();
    const photo = createImageFile("added.jpg", "image/jpeg");
    fireEvent.change(screen.getByLabelText("Add photo"), { target: { files: [photo] } });
    fireEvent.load(container.querySelector("img[src^='blob:']") as HTMLImageElement);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByRole("heading", { name: "Updated lost dog" });
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ photoAction: "REPLACE" }), photo);
  });

  it("keeps the existing photograph selected when a replacement fails validation", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(publicReport);
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    fireEvent.change(screen.getByLabelText("Choose replacement photo"), {
      target: { files: [createImageFile("unsupported.gif", "image/gif")] },
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Choose a JPEG, PNG or WebP image.");
    expect(screen.getByRole("img", { name: "Existing lost report photograph" })).toHaveAttribute("src", editData.photoUrl);
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await screen.findByRole("heading", { name: "Updated lost dog" });
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ photoAction: "KEEP" }), undefined);
  });

  it("removes a photograph or restores the original before saving", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const removeResponse = { ...publicReport, photoUrl: null };
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(removeResponse);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(removeResponse);
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });

    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(screen.getByText("This photograph will be removed when you save.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep existing photo" }));
    expect(screen.getByRole("img", { name: "Existing lost report photograph" })).toHaveAttribute("src", editData.photoUrl);
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("img", { name: /Illustration of a dog/i })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ photoAction: "REMOVE" }), undefined);
  });

  it("changes the illustrative default with the animal type when there is no uploaded photo", async () => {
    const withoutPhoto = { ...editData, photoUrl: null };
    const catReport = { ...publicReport, animalType: "CAT" as const, photoUrl: null };
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(withoutPhoto);
    const update = vi.spyOn(lostReports, "updateLostReport").mockResolvedValue(catReport);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(catReport);
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });

    expect(screen.queryByText("Illustration")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: "Cat" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("img", { name: /Illustration of a cat/i })).toHaveAttribute("src", "/images/pets/cat.jpeg");
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ animalType: "CAT", photoAction: "KEEP" }), undefined);
  });

  it("allows clearing approximate age and prevents duplicate updates", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    let resolveUpdate!: (value: typeof publicReport) => void;
    const update = vi.spyOn(lostReports, "updateLostReport").mockReturnValue(new Promise((resolve) => { resolveUpdate = resolve; }));
    renderEdit();

    const age = await screen.findByLabelText(/approximate age/i);
    fireEvent.change(age, { target: { value: "" } });
    fireEvent.change(screen.getByRole("combobox", { name: "Age unit" }), { target: { value: "" } });
    fireEvent.submit(screen.getByRole("button", { name: "Save changes" }).closest("form")!);
    fireEvent.submit(screen.getByRole("button", { name: "Saving changes…" }).closest("form")!);

    expect(update).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith("report-1", expect.objectContaining({ approxAge: null, ageUnit: null }), undefined);
    await act(async () => resolveUpdate(publicReport));
    await screen.findByRole("heading", { name: "Updated lost dog" });
  });

  it("blocks invalid edits before making an update request", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport");
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    fireEvent.change(screen.getByRole("textbox", { name: "Report title" }), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText("Enter a report title")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("rejects an edit lost time later than the original report creation time", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport");
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    const afterCreation = new Date(new Date(editData.createdAt).getTime() + 60_000).toISOString();
    fireEvent.change(screen.getByLabelText("Date lost"), { target: { value: localDate(afterCreation) } });
    fireEvent.change(screen.getByLabelText(/approx\. time/i), { target: { value: localTime(afterCreation) } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByLabelText(/approx\. time/i)).toHaveAttribute("aria-invalid", "true");
    expect(await screen.findByText("The lost date and time cannot be later than the report creation date.")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });

  it("cancels unsaved changes without issuing a PUT", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport");
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    const title = screen.getByRole("textbox", { name: "Report title" });
    fireEvent.change(title, { target: { value: "Unsaved title" } });
    const replacement = createImageFile("unsaved-replacement.png", "image/png");
    fireEvent.change(screen.getByLabelText("Choose replacement photo"), { target: { files: [replacement] } });
    fireEvent.load(document.querySelector("img[src^='blob:']") as HTMLImageElement);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(await screen.findByRole("heading", { name: "Updated lost dog" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Updated lost dog" })).toHaveAttribute("src", editData.photoUrl);
    expect(update).not.toHaveBeenCalled();
  });

  it("blocks unsafe immediate resubmission when the update outcome is uncertain", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(lostReports, "updateLostReport").mockRejectedValue(
      new lostReports.LostReportUpdateError("Update could not be confirmed.", "uncertain", 503, "REPORT_UPDATE_UNCERTAIN"),
    );
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { name: "Update could not be confirmed" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument();
    expect(update).toHaveBeenCalledOnce();
  });

  it("cancel returns to the detail without updating and recoverable errors keep edits", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockResolvedValue(editData);
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(publicReport);
    const update = vi.spyOn(lostReports, "updateLostReport").mockRejectedValue(
      new lostReports.LostReportUpdateError("Some report details need correction.", "recoverable", 400),
    );
    renderEdit();
    await screen.findByRole("heading", { name: "Edit lost animal report" });
    fireEvent.change(screen.getByRole("textbox", { name: "Report title" }), { target: { value: "My changed title" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Some report details need correction. Review the highlighted fields.");
    expect(screen.getByRole("textbox", { name: "Report title" })).toHaveValue("My changed title");
    expect(update).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("heading", { name: "Updated lost dog" })).toBeInTheDocument();
    expect(update).toHaveBeenCalledOnce();
  });

  it("renders a not-found or unauthorized owner-only edit response", async () => {
    vi.spyOn(lostReports, "getLostReportForEdit").mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    renderEdit();
    expect(await screen.findByRole("heading", { name: "Report unavailable" })).toBeInTheDocument();
  });
});
