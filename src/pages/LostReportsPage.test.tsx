import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as lostReports from "@/services/lostReports";
import { LostReportsPage } from "@/pages/LostReportsPage";
import { i18n } from "@/i18n";

const report = {
  id: "report-1",
  title: "Lost dog near the park",
  description: "Brown coat, blue collar",
  animalType: "DOG" as const,
  approxAge: null,
  ageUnit: null,
  lostAt: "2026-12-14T10:00:00.000Z",
  searchRadiusKm: 5,
  photoUrl: null,
  status: "ACTIVE",
  createdAt: "2026-12-14T11:00:00.000Z",
  approximateLatitude: 41.39,
  approximateLongitude: 2.17,
  isOwner: false,
};

function renderListing(initialEntry = "/lost") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes><Route path="/lost" element={<LostReportsPage />} /></Routes>
    </MemoryRouter>,
  );
}

afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await i18n.changeLanguage("en");
});

describe("LostReportsPage", () => {
  it("requests and displays the current 12-report page", async () => {
    const list = vi.spyOn(lostReports, "listLostReports").mockResolvedValue({
      content: [report], page: 0, size: 12, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    renderListing();

    expect(await screen.findByRole("link", { name: /Lost dog near the park/ })).toHaveAttribute("href", "/pets/report-1");
    expect(screen.getByRole("img", { name: /Illustration of a dog/i })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(screen.getByText("Search radius · 5 km")).toBeInTheDocument();
    expect(screen.getByText("1 report")).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(0, 12, expect.any(AbortSignal));
  });

  it("uses and updates the page query parameter with numbered and previous/next controls", async () => {
    const list = vi.spyOn(lostReports, "listLostReports")
      .mockResolvedValueOnce({ content: [report], page: 0, size: 12, totalElements: 40, totalPages: 4, first: true, last: false })
      .mockResolvedValueOnce({ content: [], page: 1, size: 12, totalElements: 40, totalPages: 4, first: false, last: false });
    const { container } = renderListing("/lost?page=0");

    const navigation = await screen.findByRole("navigation", { name: "Lost reports pages" });
    expect(within(navigation).getByRole("button", { name: "Previous" })).toBeDisabled();
    fireEvent.click(within(navigation).getByRole("button", { name: "2" }));

    await waitFor(() => expect(list).toHaveBeenLastCalledWith(1, 12, expect.any(AbortSignal)));
    expect(container.querySelector("[aria-current='page']")).toHaveTextContent("2");
    await waitFor(() => expect(within(screen.getByRole("navigation", { name: "Lost reports pages" })).getByRole("button", { name: "Previous" })).toBeEnabled());
  });

  it("shows loading, empty and request error states", async () => {
    const list = vi.spyOn(lostReports, "listLostReports");
    let reject!: (error: Error) => void;
    list.mockReturnValue(new Promise((_, rejectPromise) => { reject = rejectPromise; }));
    renderListing();
    expect(screen.getByRole("status")).toHaveTextContent("Loading lost reports");

    reject(new Error("network"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Lost reports could not be loaded");

    list.mockResolvedValue({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, first: true, last: true });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No active lost reports on this page.")).toBeInTheDocument();
  });

  it("localizes listing states and labels without translating report content", async () => {
    await i18n.changeLanguage("es");
    vi.spyOn(lostReports, "listLostReports").mockResolvedValue({
      content: [{ ...report, title: "Luna busca su hogar", description: "Collar rojo y chapa en forma de corazón" }],
      page: 0, size: 12, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    renderListing();

    expect(await screen.findByRole("heading", { name: "Mascotas perdidas" })).toBeInTheDocument();
    expect(screen.getByText("1 aviso")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Luna busca su hogar/ })).toHaveAttribute("href", "/pets/report-1");
    expect(screen.getByText("Collar rojo y chapa en forma de corazón")).toBeInTheDocument();
    expect(screen.getByText("Perdida 14/12/2026")).toBeInTheDocument();
    expect(screen.getByText("Radio de búsqueda · 5 km")).toBeInTheDocument();
  });

  it("translates loading, error, empty and pagination labels in Catalan", async () => {
    await i18n.changeLanguage("ca");
    const list = vi.spyOn(lostReports, "listLostReports").mockRejectedValueOnce(new Error("network"));
    renderListing();
    expect(await screen.findByRole("alert")).toHaveTextContent("No s'han pogut carregar els avisos de mascotes perdudes.");
    expect(screen.getByRole("button", { name: "Torna-ho a provar" })).toBeInTheDocument();

    list.mockResolvedValue({ content: [], page: 0, size: 12, totalElements: 0, totalPages: 0, first: true, last: true });
    fireEvent.click(screen.getByRole("button", { name: "Torna-ho a provar" }));
    expect(await screen.findByText("No hi ha avisos actius de mascotes perdudes en aquesta pàgina.")).toBeInTheDocument();
  });
});
