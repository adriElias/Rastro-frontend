import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import * as foundReports from "@/services/foundReports";
import { FoundReportEditPage } from "@/pages/FoundReportEditPage";
import { FoundReportDetailPage } from "@/pages/FoundReportDetailPage";
import { i18n } from "@/i18n";

vi.mock("@/components/reports/LocationMapPicker", () => ({
  LocationMapPicker: ({ selectedLocation }: { selectedLocation: { latitude: number; longitude: number } | null }) =>
    <div role="region" aria-label="Found report location map">{selectedLocation ? `${selectedLocation.latitude},${selectedLocation.longitude}` : "No location"}</div>,
}));

const editData: foundReports.FoundReportEditData = {
  id: "found-1", title: "Found dog", description: "Brown coat", animalType: "DOG",
  foundAt: "2026-12-15T16:30:45Z", createdAt: "2026-12-15T17:30:45Z",
  latitude: 41.387401, longitude: 2.168601, searchRadiusKm: 30.25,
  approxAge: 4, ageUnit: "YEARS", isSafekeeping: true,
  photoUrl: "https://res.cloudinary.com/demo/dog.jpg", ownerContactAllowed: true,
};

const publicReport: foundReports.FoundReport = {
  id: "found-1", title: "Updated dog", description: "Brown coat", animalType: "DOG",
  foundAt: editData.foundAt, isSafekeeping: false, approxAge: null, ageUnit: null,
  searchRadiusKm: 30.25, photoUrl: editData.photoUrl, status: "ACTIVE", createdAt: editData.createdAt,
  approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: true,
};

const originalCreateObjectUrl = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
const originalRevokeObjectUrl = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");

function renderEdit() {
  return render(<AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
    <MemoryRouter initialEntries={["/found/found-1/edit"]}><Routes>
      <Route path="/found/:id/edit" element={<FoundReportEditPage/>}/>
      <Route path="/found/:id" element={<FoundReportDetailPage/>}/>
    </Routes></MemoryRouter>
  </AuthContext.Provider>);
}

function localParts(value: string) {
  const date = new Date(value);
  return { date: `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
    time: `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}` };
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  if (originalCreateObjectUrl) Object.defineProperty(URL, "createObjectURL", originalCreateObjectUrl);
  else Reflect.deleteProperty(URL, "createObjectURL");
  if (originalRevokeObjectUrl) Object.defineProperty(URL, "revokeObjectURL", originalRevokeObjectUrl);
  else Reflect.deleteProperty(URL, "revokeObjectURL");
  await i18n.changeLanguage("en");
});

describe("FOUND report editing", () => {
  it("localizes EDIT FOUND while preserving loaded report values", async () => {
    await i18n.changeLanguage("ca");
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    renderEdit();

    expect(await screen.findByRole("heading", { name: "Edita l'avís d'animal trobat" })).toBeInTheDocument();
    const title = screen.getByRole("textbox", { name: "Títol de l'avís" });
    expect(title).toHaveValue(editData.title);
    await i18n.changeLanguage("es");

    expect(screen.getByRole("heading", { name: "Editar aviso de animal encontrado" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Título del aviso" })).toHaveValue(editData.title);
    expect(screen.getByRole("button", { name: "Guardar cambios" })).toBeInTheDocument();
  });

  it("prefills exact owner data and preserves the original foundAt instant including seconds", async () => {
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(foundReports, "updateFoundReport").mockResolvedValue(publicReport);
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(publicReport);
    const { container } = renderEdit();
    expect(await screen.findByRole("heading", { name: "Edit found animal report" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /neighbour caring for a found dog/i }))
      .toHaveAttribute("src", "/images/found-report-hero.jpeg");
    expect(container.firstElementChild).toHaveClass("max-w-3xl", "pt-5", "sm:pt-8", "md:pb-16");
    expect(screen.getByLabelText("Report title")).toHaveValue(editData.title);
    expect(screen.getByLabelText("Report title")).toHaveClass("h-13", "rounded-full", "border-border", "px-5");
    expect(screen.getByLabelText("Description")).toHaveValue(editData.description);
    expect(screen.getByLabelText("Description")).toHaveClass("min-h-32", "rounded-3xl", "px-5", "py-4");
    expect(screen.getByRole("region", { name: "About the animal" })).toHaveClass("mt-4", "p-5", "sm:p-7");
    expect(screen.getByRole("region", { name: "When and where" })).toHaveClass("mt-4", "p-5", "sm:p-7");
    expect(screen.getByRole("region", { name: /Add a photo/ })).toHaveClass("mt-5", "p-5", "sm:p-7");
    const actions = screen.getByRole("group", { name: "Report actions" });
    expect(actions).toHaveClass("sticky", "bottom-[var(--mobile-actions-offset)]", "z-20", "lg:bottom-0");
    expect(actions).toHaveClass("w-full", "before:w-screen", "before:left-1/2", "before:-translate-x-1/2");
    expect(actions).not.toHaveClass("w-screen", "left-1/2", "-translate-x-1/2");
    expect(actions).not.toHaveClass("fixed");
    expect(actions.closest("form")).not.toHaveClass("contents");
    expect(actions.firstElementChild).toHaveClass("mx-auto", "max-w-3xl");
    expect(actions.querySelector("p")).toHaveClass("text-center");
    expect(screen.getByRole("region", { name: "Found report location map" })).toHaveTextContent("41.387401,2.168601");
    expect(screen.getByLabelText("Date found")).toHaveValue(localParts(editData.foundAt).date);
    expect(screen.getByLabelText("Approx. time")).toHaveValue(localParts(editData.foundAt).time);
    expect(screen.getByRole("checkbox", { name: /I am currently taking care/i })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /I agree to show my phone/i })).toBeChecked();
    expect(screen.getByRole("img", { name: "Existing found report photograph" })).toHaveAttribute("src", editData.photoUrl);
    expect(screen.getByRole("img", { name: "Existing found report photograph" })).toHaveClass("object-contain");
    expect(container.querySelector("img[aria-hidden='true']")).toHaveAttribute("src", editData.photoUrl);

    fireEvent.change(screen.getByLabelText("Report title"), { target: { value: "Updated dog" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Report updated successfully.")).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith("found-1", expect.objectContaining({
      title: "Updated dog", foundAt: editData.foundAt, latitude: editData.latitude,
      longitude: editData.longitude, searchRadiusKm: editData.searchRadiusKm,
      approxAge: 4, ageUnit: "YEARS", isSafekeeping: true, ownerContactAllowed: true, photoAction: "KEEP",
    }), undefined);
  });

  it("blocks dates after the original creation instant and preserves form data after recoverable failures", async () => {
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(foundReports, "updateFoundReport").mockRejectedValue(
      new foundReports.FoundReportUpdateError("Correct the report date.", "recoverable", "INVALID_REQUEST"),
    );
    renderEdit();
    await screen.findByRole("heading", { name: "Edit found animal report" });
    const creationTime = localParts(editData.createdAt);
    const [hour, minute] = creationTime.time.split(":").map(Number);
    const after = `${String(Math.floor((hour * 60 + minute + 1) / 60) % 24).padStart(2, "0")}:${String((hour * 60 + minute + 1) % 60).padStart(2, "0")}`;
    fireEvent.change(screen.getByLabelText("Date found"), { target: { value: creationTime.date } });
    const timeInput = screen.getByLabelText("Approx. time");
    fireEvent.change(timeInput, { target: { value: after } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(timeInput).toHaveAttribute("aria-invalid", "true");
    expect(await screen.findByText("The found date and time cannot be later than the report creation date.")).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Approx. time"), { target: { value: localParts(editData.foundAt).time } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Some report details need correction. Review the highlighted fields.");
    expect(screen.getByLabelText("Report title")).toHaveValue(editData.title);
  });

  it("cancels without persistence and submits REMOVE as an explicit photo action", async () => {
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(foundReports, "updateFoundReport").mockResolvedValue({ ...publicReport, photoUrl: null });
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({ ...publicReport, photoUrl: null });
    const view = renderEdit();
    await screen.findByRole("heading", { name: "Edit found animal report" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(await screen.findByRole("heading", { name: "Updated dog" })).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
    view.unmount();

    renderEdit();
    await screen.findByRole("heading", { name: "Edit found animal report" });
    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("heading", { name: "Updated dog" })).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith("found-1", expect.objectContaining({ photoAction: "REMOVE" }), undefined);
  });

  it("previews a valid replacement and submits it without changing KEEP/REMOVE semantics", async () => {
    const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: vi.fn(() => "blob:found-replacement") });
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revoke });
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(foundReports, "updateFoundReport").mockResolvedValue({ ...publicReport, photoUrl: "https://res.cloudinary.com/demo/replaced.png" });
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({ ...publicReport, photoUrl: "https://res.cloudinary.com/demo/replaced.png" });
    const photo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "replacement.png", { type: "image/png" });
    const { container } = renderEdit();
    await screen.findByRole("heading", { name: "Edit found animal report" });
    fireEvent.change(screen.getByLabelText("Choose replacement photo"), { target: { files: [photo] } });
    fireEvent.load(container.querySelector("img[src='blob:found-replacement']")!);
    expect(screen.getByRole("img", { name: `Selected replacement photo: ${photo.name}` })).toHaveAttribute("src", "blob:found-replacement");
    expect(screen.getByRole("img", { name: `Selected replacement photo: ${photo.name}` })).toHaveClass("object-contain");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("heading", { name: "Updated dog" })).toBeInTheDocument();
    expect(update).toHaveBeenCalledWith("found-1", expect.objectContaining({ photoAction: "REPLACE" }), photo);
    expect(revoke).toHaveBeenCalledWith("blob:found-replacement");
  });

  it("prevents resubmission when update outcome is uncertain", async () => {
    vi.spyOn(foundReports, "getFoundReportForEdit").mockResolvedValue(editData);
    const update = vi.spyOn(foundReports, "updateFoundReport").mockRejectedValue(
      new foundReports.FoundReportUpdateError("Do not repeat yet.", "uncertain", "REPORT_UPDATE_UNCERTAIN"),
    );
    renderEdit();
    await screen.findByRole("heading", { name: "Edit found animal report" });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("heading", { name: "Update outcome could not be confirmed" })).toBeInTheDocument();
    expect(update).toHaveBeenCalledOnce();
  });
});
