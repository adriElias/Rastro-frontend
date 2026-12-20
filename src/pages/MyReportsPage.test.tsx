import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useSearchParams } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext, type AuthContextValue } from "@/auth/AuthContext";
import { MyReportsPage } from "@/pages/MyReportsPage";
import * as myReports from "@/services/myReports";
import type { MyReport, MyReportPage } from "@/services/myReports";

const lost: MyReport = {
  id: "lost-1", type: "LOST", title: "Lost dog near the park", description: "Brown coat", animalType: "DOG",
  createdAt: "2026-12-15T17:00:00Z", status: "ACTIVE", photoUrl: null, searchRadiusKm: 5,
  approxAge: null, ageUnit: null, lostAt: "2026-12-15T16:30:00Z", foundAt: null, isSafekeeping: false,
};
const found: MyReport = {
  id: "found-1", type: "FOUND", title: "Cat found near the station", description: "Grey coat", animalType: "CAT",
  createdAt: "2026-12-15T18:00:00Z", status: "ACTIVE", photoUrl: "https://images.example.test/cat.jpg", searchRadiusKm: 3,
  approxAge: 2, ageUnit: "YEARS", lostAt: null, foundAt: "2026-12-15T17:30:00Z", isSafekeeping: true,
};

function page(content: MyReport[], totalElements = content.length, totalPages = totalElements ? 1 : 0, currentPage = 0): MyReportPage {
  return { content, page: currentPage, size: 12, totalElements, totalPages, first: currentPage === 0, last: currentPage >= totalPages - 1 };
}

function renderPage({
  initialEntry = "/my-reports",
  sessionVersion = 1,
}: { initialEntry?: string; sessionVersion?: number } = {}) {
  const authValue: AuthContextValue = { hasAccessToken: true, sessionVersion, setAccessToken: () => true, logout: () => undefined };
  return render(
    <AuthContext.Provider value={authValue}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <MyReportsPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  );
}

function PageNavigationTestControl() {
  const [, setSearchParams] = useSearchParams();
  return (
    <div>
      <button type="button" onClick={() => setSearchParams({ page: "1" })}>Request page two</button>
      <button type="button" onClick={() => setSearchParams({ page: "2" })}>Request page three</button>
    </div>
  );
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("MyReportsPage", () => {
  it("selects All by default and displays mixed cards with correct detail routes", async () => {
    const list = vi.spyOn(myReports, "listMyReports").mockResolvedValue(page([found, lost], 2));
    renderPage();

    expect(screen.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByRole("link", { name: /Cat found near the station/ })).toHaveAttribute("href", "/found/found-1");
    expect(screen.getByRole("link", { name: /Lost dog near the park/ })).toHaveAttribute("href", "/pets/lost-1");
    expect(screen.getByRole("img", { name: "Found report: Cat found near the station" })).toHaveAttribute("src", found.photoUrl);
    expect(screen.getByRole("img", { name: "Found report: Cat found near the station" })).toHaveClass("object-cover");
    expect(screen.getByRole("img", { name: /Illustration of a dog/ })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(screen.getByRole("img", { name: /Illustration of a dog/ })).toHaveClass("object-cover");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create report" })).toHaveAttribute("href", "/report");
    expect(list).toHaveBeenCalledWith(0, 12, undefined, expect.any(AbortSignal));
    expect(list.mock.calls[0]).toHaveLength(4);
  });

  it("requests Lost and Found filters and resets pagination to page zero", async () => {
    const list = vi.spyOn(myReports, "listMyReports")
      .mockResolvedValueOnce(page([lost], 30, 3, 2))
      .mockResolvedValueOnce(page([lost], 1));
    renderPage({ initialEntry: "/my-reports?page=2" });

    await screen.findByRole("link", { name: /Lost dog near the park/ });
    fireEvent.click(screen.getByRole("button", { name: "Lost" }));

    await waitFor(() => expect(list).toHaveBeenLastCalledWith(0, 12, "LOST", expect.any(AbortSignal)));
    expect(screen.getByRole("button", { name: "Lost" })).toHaveAttribute("aria-pressed", "true");
  });

  it("retains the selected filter while navigating pages", async () => {
    const list = vi.spyOn(myReports, "listMyReports")
      .mockResolvedValueOnce(page([lost], 25, 3))
      .mockResolvedValueOnce(page([found], 25, 3))
      .mockResolvedValueOnce(page([found], 25, 3, 1));
    renderPage();
    await screen.findByRole("link", { name: /Lost dog near the park/ });
    fireEvent.click(screen.getByRole("button", { name: "Found" }));
    expect(await screen.findByRole("link", { name: /Cat found near the station/ })).toBeInTheDocument();
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(0, 12, "FOUND", expect.any(AbortSignal)));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(list).toHaveBeenLastCalledWith(1, 12, "FOUND", expect.any(AbortSignal)));
    expect(screen.getByRole("button", { name: "Found" })).toHaveAttribute("aria-pressed", "true");
  });

  it("shows a loading state and retries the current query after failure", async () => {
    const list = vi.spyOn(myReports, "listMyReports")
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(page([lost]));
    renderPage();

    expect(screen.getByRole("status")).toHaveTextContent("Loading your reports");
    expect(await screen.findByRole("alert")).toHaveTextContent("Your reports could not be loaded");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("link", { name: /Lost dog near the park/ })).toBeInTheDocument();
    expect(list).toHaveBeenLastCalledWith(0, 12, undefined, expect.any(AbortSignal));
  });

  it("shows the supplied illustration for a global empty state", async () => {
    vi.spyOn(myReports, "listMyReports").mockResolvedValue(page([], 0));
    renderPage();

    expect(await screen.findByRole("heading", { name: "No reports yet" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "A friendly illustration for an empty report list" })).toHaveAttribute("src", "/images/pets/no-reports.jpeg");
    const emptyState = screen.getByRole("heading", { name: "No reports yet" }).closest("section")!;
    expect(emptyState).toHaveClass("bg-[#ffd163]");
    expect(within(emptyState).getByText("Create a lost or found report to help an animal get home.")).toHaveClass("text-foreground");
    expect(within(emptyState).getByRole("link", { name: "Create report" })).toHaveClass("text-white", "focus-visible:ring-foreground");
    expect(within(emptyState).getByRole("link", { name: "Create report" })).not.toHaveClass("border");
    expect(within(emptyState).getByRole("link", { name: "Create report" })).not.toHaveClass("border-2");
    expect(within(emptyState).getByRole("link", { name: "Create report" })).not.toHaveClass("border-white");
    expect(screen.getAllByRole("link", { name: "Create report" })).toHaveLength(2);
  });

  it("keeps the global empty state when a filter is selected and no reports exist", async () => {
    vi.spyOn(myReports, "listMyReports").mockResolvedValue(page([], 0));
    renderPage();
    await screen.findByRole("heading", { name: "No reports yet" });
    fireEvent.click(screen.getByRole("button", { name: "Lost" }));

    expect(await screen.findByRole("heading", { name: "No reports yet" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Found" })).toBeInTheDocument();
  });

  it("shows a filtered empty state when an All total is already known", async () => {
    const list = vi.spyOn(myReports, "listMyReports")
      .mockResolvedValueOnce(page([lost], 1))
      .mockResolvedValueOnce(page([], 0));
    renderPage();
    await screen.findByRole("link", { name: /Lost dog near the park/ });
    fireEvent.click(screen.getByRole("button", { name: "Found" }));

    expect(await screen.findByRole("heading", { name: "No found reports yet" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No found reports yet" }).closest("section")).not.toHaveClass("bg-[#ffd163]");
    expect(screen.getByRole("button", { name: "All" })).toBeInTheDocument();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("checks All only when necessary to distinguish a filtered empty state", async () => {
    let resolveInitialAll!: (value: MyReportPage) => void;
    const list = vi.spyOn(myReports, "listMyReports")
      .mockImplementationOnce(() => new Promise((resolve) => { resolveInitialAll = resolve; }))
      .mockResolvedValueOnce(page([], 0))
      .mockResolvedValueOnce(page([lost], 1));
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Found" }));

    expect(await screen.findByRole("heading", { name: "No found reports yet" })).toBeInTheDocument();
    expect(list).toHaveBeenNthCalledWith(3, 0, 1, undefined, expect.any(AbortSignal));
    await act(async () => resolveInitialAll(page([], 0)));
  });

  it("does not infer global emptiness from an out-of-range page", async () => {
    vi.spyOn(myReports, "listMyReports").mockResolvedValue(page([], 1, 1, 100));
    renderPage({ initialEntry: "/my-reports?page=100" });

    expect(await screen.findByText("There are no reports on this page.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "No reports yet" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Go to first page" }));
  });

  it("aborts an old filter request and ignores its late response", async () => {
    let resolveAll!: (value: MyReportPage) => void;
    const list = vi.spyOn(myReports, "listMyReports")
      .mockImplementationOnce(() => new Promise((resolve) => { resolveAll = resolve; }))
      .mockResolvedValueOnce(page([lost], 1));
    renderPage();
    const oldSignal = list.mock.calls[0][3]!;
    fireEvent.click(screen.getByRole("button", { name: "Lost" }));

    expect(oldSignal.aborted).toBe(true);
    expect(await screen.findByRole("link", { name: /Lost dog near the park/ })).toBeInTheDocument();
    await act(async () => resolveAll(page([found], 1)));
    expect(screen.queryByRole("link", { name: /Cat found near the station/ })).not.toBeInTheDocument();
  });

  it("aborts stale pagination requests and keeps only the latest page", async () => {
    let resolveStalePage!: (value: MyReportPage) => void;
    const list = vi.spyOn(myReports, "listMyReports")
      .mockResolvedValueOnce(page([lost], 30, 3))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveStalePage = resolve; }))
      .mockResolvedValueOnce(page([found], 30, 3, 2));
    render(
      <AuthContext.Provider value={{ hasAccessToken: true, sessionVersion: 1, setAccessToken: () => true, logout: () => undefined }}>
        <MemoryRouter initialEntries={["/my-reports"]}>
          <MyReportsPage />
          <PageNavigationTestControl />
        </MemoryRouter>
      </AuthContext.Provider>,
    );
    await screen.findByRole("link", { name: /Lost dog near the park/ });
    fireEvent.click(screen.getByRole("button", { name: "Request page two" }));
    const staleSignal = list.mock.calls[1][3]!;
    fireEvent.click(screen.getByRole("button", { name: "Request page three" }));

    expect(staleSignal.aborted).toBe(true);
    expect(await screen.findByRole("link", { name: /Cat found near the station/ })).toBeInTheDocument();
    await act(async () => resolveStalePage(page([lost], 30, 3, 1)));
    expect(screen.queryByRole("link", { name: /Lost dog near the park/ })).not.toBeInTheDocument();
  });

  it("clears old account data and aborts in-flight requests when the session changes", async () => {
    let resolveOld!: (value: MyReportPage) => void;
    const list = vi.spyOn(myReports, "listMyReports")
      .mockResolvedValueOnce(page([lost], 1))
      .mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }))
      .mockResolvedValueOnce(page([found], 1));
    const view = renderPage({ sessionVersion: 1 });
    expect(await screen.findByRole("link", { name: /Lost dog near the park/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Found" }));
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2));
    const oldSignal = list.mock.calls[1][3]!;
    view.rerender(
      <AuthContext.Provider value={{ hasAccessToken: true, sessionVersion: 2, setAccessToken: () => true, logout: () => undefined }}>
        <MemoryRouter initialEntries={["/my-reports"]}><MyReportsPage /></MemoryRouter>
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(list).toHaveBeenCalledTimes(3));
    expect(oldSignal.aborted).toBe(true);
    expect(screen.queryByRole("link", { name: /Lost dog near the park/ })).not.toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Cat found near the station/ })).toBeInTheDocument();
    await act(async () => resolveOld(page([lost], 1)));
    expect(screen.queryByRole("link", { name: /Lost dog near the park/ })).not.toBeInTheDocument();
  });
});
