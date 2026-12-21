import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as foundReports from "@/services/foundReports";
import { FoundReportsPage } from "@/pages/FoundReportsPage";
import { i18n } from "@/i18n";

const found = {
  id: "found-1", title: "Dog found near the park", description: "Brown coat", animalType: "DOG" as const,
  foundAt: "2026-12-15T16:30:00.000Z", isSafekeeping: false, approxAge: null, ageUnit: null,
  searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00.000Z",
  approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
};

function renderListing(entry = "/found") {
  return render(<MemoryRouter initialEntries={[entry]}><Routes><Route path="/found" element={<FoundReportsPage />} /></Routes></MemoryRouter>);
}

afterEach(async () => { cleanup(); vi.restoreAllMocks(); await i18n.changeLanguage("en"); });

describe("FoundReportsPage", () => {
  it("loads FOUND cards with their detail route, sighting label and photo fallback", async () => {
    const list = vi.spyOn(foundReports, "listFoundReports").mockResolvedValue({
      content: [found], page: 0, size: 12, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    renderListing();
    expect(await screen.findByRole("link", { name: /Dog found near the park/ })).toHaveAttribute("href", "/found/found-1");
    expect(screen.getByText("Sighted")).toBeInTheDocument();
    expect(screen.getByText("Search radius · 5 km")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Illustration of a dog/i })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(list).toHaveBeenCalledWith(0, 12, expect.any(AbortSignal));
  });

  it("synchronizes pagination with the page query parameter and retries failures", async () => {
    const list = vi.spyOn(foundReports, "listFoundReports")
      .mockResolvedValueOnce({ content: [found], page: 0, size: 12, totalElements: 25, totalPages: 3, first: true, last: false })
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce({ content: [], page: 1, size: 12, totalElements: 0, totalPages: 0, first: false, last: true });
    renderListing("/found?page=0");
    const nav = await screen.findByRole("navigation", { name: "Found reports pages" });
    fireEvent.click(within(nav).getByRole("button", { name: "2" }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(1, 12, expect.any(AbortSignal)));
    expect(await screen.findByRole("alert")).toHaveTextContent("Found reports could not be loaded");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No active found reports on this page.")).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    vi.spyOn(foundReports, "listFoundReports").mockReturnValue(new Promise(() => undefined));
    renderListing();
    expect(screen.getByRole("status")).toHaveTextContent("Loading found reports");
  });

  it("localizes found listings and pagination while keeping the report title unchanged", async () => {
    await i18n.changeLanguage("ca");
    vi.spyOn(foundReports, "listFoundReports").mockResolvedValue({
      content: [{ ...found, title: "Gos trobat a prop del parc" }],
      page: 0, size: 12, totalElements: 1, totalPages: 2, first: true, last: false,
    });
    renderListing();

    expect(await screen.findByRole("heading", { name: "Animals trobats recentment" })).toBeInTheDocument();
    expect(screen.getByText("1 avís")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Gos trobat a prop del parc/ })).toHaveAttribute("href", "/found/found-1");
    expect(screen.getByRole("navigation", { name: "Pàgines d'avisos de mascotes trobades" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Següent" })).toBeEnabled();
  });
});
