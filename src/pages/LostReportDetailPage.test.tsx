import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import * as lostReports from "@/services/lostReports";
import { LostReportDetailPage } from "@/pages/LostReportDetailPage";
import { LostReportsPage } from "@/pages/LostReportsPage";
import { i18n } from "@/i18n";

vi.mock("@/components/reports/ReadOnlyLocationMap", () => ({
  ReadOnlyLocationMap: ({ location, radiusKm }: { location: { latitude: number; longitude: number }; radiusKm: number }) => (
    <div role="region" aria-label={i18n.t("detail.mapRegion", { ns: "reports" })} data-location={`${location.latitude},${location.longitude}`} data-radius={radiusKm} />
  ),
}));

const report = {
  id: "report-1",
  title: "Lost dog near the park",
  description: "Brown coat, blue collar",
  animalType: "DOG" as const,
  approxAge: 4,
  ageUnit: "YEARS" as const,
  lostAt: "2026-12-14T10:00:00.000Z",
  searchRadiusKm: 5,
  photoUrl: "https://res.cloudinary.com/demo/dog.jpg",
  status: "ACTIVE",
  createdAt: "2026-12-14T11:00:00.000Z",
  approximateLatitude: 41.39,
  approximateLongitude: 2.17,
  isOwner: false,
};

function renderDetail({ authenticated = false, reportId = "report-1" }: { authenticated?: boolean; reportId?: string } = {}) {
  return render(
    <AuthContext.Provider value={{ hasAccessToken: authenticated, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={[`/pets/${reportId}`]}>
        <Routes><Route path="/pets/:id" element={<LostReportDetailPage />} /></Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await i18n.changeLanguage("en");
  if (originalShareDescriptor) Object.defineProperty(navigator, "share", originalShareDescriptor);
  else Reflect.deleteProperty(navigator, "share");
  if (originalClipboardDescriptor) Object.defineProperty(navigator, "clipboard", originalClipboardDescriptor);
  else Reflect.deleteProperty(navigator, "clipboard");
});

const originalShareDescriptor = Object.getOwnPropertyDescriptor(navigator, "share");
const originalClipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, "clipboard");

describe("LostReportDetailPage", () => {
  it("localizes LOST details live while preserving the original report content", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    renderDetail();
    expect(await screen.findByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    await i18n.changeLanguage("es");

    expect(screen.getByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Descripción" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Última zona donde se vio" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Acciones del aviso" })).toBeInTheDocument();
    expect(screen.getByText("4 años")).toBeInTheDocument();
    expect(screen.getByText("Activa")).toBeInTheDocument();
    expect(screen.getByText(report.description)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Mapa de la zona aproximada" })).toBeInTheDocument();

    await i18n.changeLanguage("ca");
    expect(screen.getByRole("heading", { name: "Descripció" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
  });

  it("renders real report content, photo and only approximate coordinates", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    renderDetail();

    expect(await screen.findByRole("heading", { name: report.title, level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: report.title })).toHaveAttribute("src", report.photoUrl);
    expect(screen.getByText("4 years")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Approximate report map" })).toHaveAttribute("data-location", "41.39,2.17");
    expect(screen.queryByText("41.387400")).not.toBeInTheDocument();
  });

  it("shows the animal illustration for a lost report without an uploaded photo", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue({ ...report, photoUrl: null, animalType: "BIRD" });
    renderDetail();

    expect(await screen.findByRole("img", { name: /Illustration of a bird/i })).toHaveAttribute("src", "/images/pets/bird.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
  });

  it("disables owner contact for anonymous viewers and links to login", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    const contact = vi.spyOn(lostReports, "getLostReportContact");
    renderDetail();

    const button = await screen.findByRole("button", { name: "Contact owner" });
    expect(button).toBeDisabled();
    expect(screen.getByText("Sign in to view the owner's contact details.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(contact).not.toHaveBeenCalled();
  });

  it("reveals a permitted phone only after explicit contact action", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    const contact = vi.spyOn(lostReports, "getLostReportContact").mockResolvedValue({ phoneNumber: "+34600111222" });
    renderDetail({ authenticated: true });

    expect(await screen.findByRole("button", { name: "Contact owner" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: "Edit report" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Delete report" })).not.toBeInTheDocument();
    expect(contact).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Contact owner" }));

    expect(await screen.findByRole("link", { name: "+34600111222" })).toHaveAttribute("href", "tel:+34600111222");
    expect(contact).toHaveBeenCalledWith("report-1", expect.any(AbortSignal));
  });

  it("shows unavailable contact when no persisted consent or phone is available", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    vi.spyOn(lostReports, "getLostReportContact").mockResolvedValue({ phoneNumber: null });
    renderDetail({ authenticated: true });
    fireEvent.click(await screen.findByRole("button", { name: "Contact owner" }));
    expect(await screen.findByText("The owner's phone number is not available.")).toBeInTheDocument();
  });

  it("hides previously revealed contact when the authentication session changes", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    vi.spyOn(lostReports, "getLostReportContact").mockResolvedValue({ phoneNumber: "+34600111222" });
    const renderWithSession = (session: boolean) => (
      <AuthContext.Provider value={{ hasAccessToken: session, setAccessToken: () => true, logout: () => undefined }}>
        <MemoryRouter initialEntries={["/pets/report-1"]}>
          <Routes><Route path="/pets/:id" element={<LostReportDetailPage />} /></Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );
    const view = render(renderWithSession(true));
    fireEvent.click(await screen.findByRole("button", { name: "Contact owner" }));
    expect(await screen.findByRole("link", { name: "+34600111222" })).toBeInTheDocument();

    view.rerender(renderWithSession(false));
    expect(screen.queryByRole("link", { name: "+34600111222" })).not.toBeInTheDocument();
  });

  it("ignores a delayed phone response after the authenticated session changes", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    let resolveContact!: (value: { phoneNumber: string | null }) => void;
    vi.spyOn(lostReports, "getLostReportContact").mockReturnValue(new Promise((resolve) => { resolveContact = resolve; }));
    const renderWithSession = (session: boolean) => <AuthContext.Provider value={{ hasAccessToken: session, setAccessToken: () => true, logout: () => undefined }}>
      <MemoryRouter initialEntries={["/pets/report-1"]}><Routes><Route path="/pets/:id" element={<LostReportDetailPage />} /></Routes></MemoryRouter>
    </AuthContext.Provider>;
    const view = render(renderWithSession(true));
    fireEvent.click(await screen.findByRole("button", { name: "Contact owner" }));
    view.rerender(renderWithSession(false));
    resolveContact({ phoneNumber: "+34600111222" });
    await waitFor(() => expect(screen.queryByRole("link", { name: "+34600111222" })).not.toBeInTheDocument());
  });

  it("shows edit and delete actions only to the report owner", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue({ ...report, isOwner: true });
    vi.spyOn(lostReports, "listLostReports").mockResolvedValue({
      content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, first: true, last: true,
    });
    renderDetail({ authenticated: true });

    expect(await screen.findByRole("heading", { name: "Your report" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit report" })).toHaveAttribute("href", "/pets/report-1/edit");
    expect(await screen.findByRole("button", { name: "Delete report" })).toBeInTheDocument();
  });

  it("requires confirmation and navigates to the listing after deletion", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue({ ...report, isOwner: true });
    let resolveDeletion!: () => void;
    const remove = vi.spyOn(lostReports, "deleteLostReport").mockReturnValue(new Promise((resolve) => {
      resolveDeletion = resolve;
    }));
    render(
      <AuthContext.Provider value={{ hasAccessToken: true, setAccessToken: () => true, logout: () => undefined }}>
        <MemoryRouter initialEntries={["/pets/report-1"]}>
          <Routes>
            <Route path="/pets/:id" element={<LostReportDetailPage />} />
            <Route path="/lost" element={<LostReportsPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    fireEvent.click(await screen.findByRole("button", { name: "Delete report" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("permanent");
    expect(remove).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(remove).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Delete report" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" }));
    expect(await screen.findByRole("button", { name: "Deleting report…" })).toBeDisabled();
    resolveDeletion();
    await waitFor(() => expect(remove).toHaveBeenCalledOnce());
    expect(await screen.findByRole("status")).toHaveTextContent("Report deleted successfully.");
  });

  it("preserves the report and avoids retrying automatically after an uncertain deletion", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue({ ...report, isOwner: true });
    const remove = vi.spyOn(lostReports, "deleteLostReport").mockRejectedValue(
      new lostReports.LostReportDeletionError(
        "The deletion outcome could not be confirmed. Do not retry; check the report listing before taking further action.",
        "uncertain",
      ),
    );
    renderDetail({ authenticated: true });

    fireEvent.click(await screen.findByRole("button", { name: "Delete report" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("could not be confirmed");
    expect(screen.getByRole("heading", { name: report.title })).toBeInTheDocument();
    expect(remove).toHaveBeenCalledOnce();
  });

  it("shows moderation conflict feedback without removing the current report", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue({ ...report, isOwner: true });
    const remove = vi.spyOn(lostReports, "deleteLostReport").mockRejectedValue(
      new lostReports.LostReportDeletionError(
        "This report cannot be deleted because it has moderation history.",
        "conflict",
      ),
    );
    renderDetail({ authenticated: true });

    fireEvent.click(await screen.findByRole("button", { name: "Delete report" }));
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Delete report" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("moderation history");
    expect(screen.getByRole("heading", { name: report.title })).toBeInTheDocument();
    expect(remove).toHaveBeenCalledOnce();
  });

  it("shows a not-found state", async () => {
    vi.spyOn(lostReports, "getLostReport").mockRejectedValueOnce({ isAxiosError: true, response: { status: 404 } });
    renderDetail();
    expect(await screen.findByRole("heading", { name: "Report not found" })).toBeInTheDocument();
  });

  it("shows a request error state", async () => {
    vi.spyOn(lostReports, "getLostReport").mockRejectedValue(new Error("network"));
    renderDetail();
    expect(await screen.findByRole("heading", { name: "Report could not be loaded" })).toBeInTheDocument();
  });

  it("shares the current report URL and provides a copy-link fallback", async () => {
    vi.spyOn(lostReports, "getLostReport").mockResolvedValue(report);
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) } });
    renderDetail();
    fireEvent.click(await screen.findByRole("button", { name: "Share report" }));
    expect(await screen.findByLabelText("Report link")).toHaveValue(window.location.href);
  });
});
