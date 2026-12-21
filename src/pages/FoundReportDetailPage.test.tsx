import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import * as foundReports from "@/services/foundReports";
import { FoundReportDetailPage } from "@/pages/FoundReportDetailPage";
import { FoundReportsPage } from "@/pages/FoundReportsPage";
import { i18n } from "@/i18n";

vi.mock("@/components/reports/ReadOnlyLocationMap", () => ({
  ReadOnlyLocationMap: ({ location, radiusKm }: { location: { latitude: number; longitude: number }; radiusKm: number }) =>
    <div role="region" aria-label={i18n.t("detail.mapRegion", { ns: "reports" })} data-location={`${location.latitude},${location.longitude}`} data-radius={radiusKm} />,
}));

const report = {
  id: "found-1", title: "Found dog near the park", description: "Brown coat, blue collar", animalType: "DOG" as const,
  foundAt: "2026-12-15T16:30:00.000Z", isSafekeeping: true, approxAge: 4, ageUnit: "YEARS" as const,
  searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00.000Z",
  approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
};

function renderDetail(authenticated = false) {
  return render(<AuthContext.Provider value={{ hasAccessToken: authenticated, setAccessToken: () => true, logout: () => undefined }}>
    <MemoryRouter initialEntries={["/found/found-1"]}><Routes><Route path="/found/:id" element={<FoundReportDetailPage />} /></Routes></MemoryRouter>
  </AuthContext.Provider>);
}

afterEach(async () => { cleanup(); vi.restoreAllMocks(); await i18n.changeLanguage("en"); });

describe("FoundReportDetailPage", () => {
  it("localizes FOUND facts and actions without translating the title or description", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(report);
    renderDetail();
    expect(await screen.findByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    await i18n.changeLanguage("ca");

    expect(screen.getByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Descripció" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Zona aproximada on s'ha trobat" })).toBeInTheDocument();
    expect(screen.getByText("4 anys")).toBeInTheDocument();
    expect(screen.getByText(report.description)).toBeInTheDocument();
    expect(screen.getByText("A cura de la persona que l'ha trobat")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Mapa de la zona aproximada" })).toBeInTheDocument();
  });

  it("renders the found date, care status, approximate location and image fallback", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(report);
    renderDetail();
    expect(await screen.findByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    expect(screen.getByText("In the reporter’s care")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Illustration of a dog/i })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Approximate report map" })).toHaveAttribute("data-location", "41.39,2.17");
    expect(screen.queryByText("41.387400")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Edit report" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete report" })).not.toBeInTheDocument();
  });

  it("offers login to anonymous visitors and only reveals permitted contact on action", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(report);
    const contact = vi.spyOn(foundReports, "getFoundReportContact").mockResolvedValue({ phoneNumber: "+34600111222" });
    const view = renderDetail();
    expect(await screen.findByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(contact).not.toHaveBeenCalled();
    view.rerender(<AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/found/found-1"]}><Routes><Route path="/found/:id" element={<FoundReportDetailPage />} /></Routes></MemoryRouter>
    </AuthContext.Provider>);
    fireEvent.click(await screen.findByRole("button", { name: "Contact reporter" }));
    expect(await screen.findByRole("link", { name: "+34600111222" })).toHaveAttribute("href", "tel:+34600111222");
  });

  it("shows an edit action only for the owner", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({ ...report, isOwner: true });
    renderDetail(true);
    expect(await screen.findByRole("link", { name: "Edit report" })).toHaveAttribute("href", "/found/found-1/edit");
    expect(await screen.findByRole("button", { name: "Delete report" })).toBeInTheDocument();
  });

  it("confirms deletion, prevents duplicate submissions and navigates to the found listing", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({ ...report, isOwner: true });
    vi.spyOn(foundReports, "listFoundReports").mockResolvedValue({
      content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, first: true, last: true,
    });
    let resolveDeletion!: () => void;
    const remove = vi.spyOn(foundReports, "deleteFoundReport").mockReturnValue(new Promise((resolve) => { resolveDeletion = resolve; }));
    render(<AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/found/found-1"]}><Routes>
        <Route path="/found/:id" element={<FoundReportDetailPage />} />
        <Route path="/found" element={<FoundReportsPage />} />
      </Routes></MemoryRouter>
    </AuthContext.Provider>);

    fireEvent.click(await screen.findByRole("button", { name: "Delete report" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("permanent");
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));
    const confirm = within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" });
    fireEvent.click(confirm);
    fireEvent.click(confirm);
    expect(await screen.findByRole("button", { name: "Deleting report…" })).toBeDisabled();
    expect(remove).toHaveBeenCalledOnce();
    resolveDeletion();
    expect(await screen.findByRole("status")).toHaveTextContent("Report deleted successfully.");
  });

  it("keeps the detail after moderation conflict and offers status verification after uncertainty", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({ ...report, isOwner: true });
    const remove = vi.spyOn(foundReports, "deleteFoundReport").mockRejectedValueOnce(
      new foundReports.FoundReportDeletionError("This report cannot be deleted because it has moderation history.", "conflict"),
    ).mockRejectedValueOnce(
      new foundReports.FoundReportDeletionError("The deletion outcome could not be confirmed. Do not retry.", "uncertain"),
    );
    renderDetail(true);
    fireEvent.click(await screen.findByRole("button", { name: "Delete report" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("moderation history");
    expect(screen.getByRole("heading", { name: report.title })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" }));
    expect(await screen.findByRole("link", { name: "Check report status" })).toHaveAttribute("href", "/found");
    expect(remove).toHaveBeenCalledTimes(2);
  });

  it("does not show previously revealed contact after logout", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(report);
    const contact = vi.spyOn(foundReports, "getFoundReportContact").mockResolvedValue({ phoneNumber: "+34600111222" });
    const renderSession = (authenticated: boolean) => <AuthContext.Provider value={{ hasAccessToken: authenticated, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/found/found-1"]}><Routes><Route path="/found/:id" element={<FoundReportDetailPage />} /></Routes></MemoryRouter>
    </AuthContext.Provider>;
    const view = render(renderSession(true));
    fireEvent.click(await screen.findByRole("button", { name: "Contact reporter" }));
    expect(contact).toHaveBeenCalledOnce();
    expect(contact.mock.calls[0]?.[1]?.aborted).toBe(false);
    expect(await screen.findByRole("link", { name: "+34600111222" })).toBeInTheDocument();
    view.rerender(renderSession(false));
    await waitFor(() => expect(screen.queryByRole("link", { name: "+34600111222" })).not.toBeInTheDocument());
  });

  it("ignores a delayed phone response after the authenticated session changes", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue(report);
    let resolveContact!: (value: { phoneNumber: string | null }) => void;
    const contact = vi.spyOn(foundReports, "getFoundReportContact").mockReturnValue(new Promise((resolve) => { resolveContact = resolve; }));
    const renderSession = (authenticated: boolean) => <AuthContext.Provider value={{ hasAccessToken: authenticated, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/found/found-1"]}><Routes><Route path="/found/:id" element={<FoundReportDetailPage />} /></Routes></MemoryRouter>
    </AuthContext.Provider>;
    const view = render(renderSession(true));
    fireEvent.click(await screen.findByRole("button", { name: "Contact reporter" }));
    const signal = contact.mock.calls[0]?.[1];
    expect(signal).toBeInstanceOf(AbortSignal);
    view.rerender(renderSession(false));
    expect(signal?.aborted).toBe(true);
    resolveContact({ phoneNumber: "+34600111222" });
    await waitFor(() => expect(screen.queryByRole("link", { name: "+34600111222" })).not.toBeInTheDocument());
  });

  it("renders an unavailable state for missing reports", async () => {
    vi.spyOn(foundReports, "getFoundReport").mockRejectedValue({ isAxiosError: true, response: { status: 404 } });
    renderDetail();
    expect(await screen.findByRole("heading", { name: "Report not found" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse found reports" })).toHaveAttribute("href", "/found");
  });
});
