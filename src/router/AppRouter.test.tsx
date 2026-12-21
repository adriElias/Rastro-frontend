import { cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { useMemo, useState, type ReactNode } from "react";
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  type InitialEntry,
} from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthContext } from "@/auth/AuthContext";
import { AppRouter } from "@/router/AppRouter";
import * as foundReports from "@/services/foundReports";
import * as userProfile from "@/services/userProfile";
import * as myReports from "@/services/myReports";

vi.mock("@/components/community-map/CommunityMap", () => ({
  CommunityMap: ({ filter }: { filter?: string }) => <div role="region" aria-label="Interactive animal report map" data-filter={filter ?? "ALL"} />,
}));

function LocationProbe() {
  const location = useLocation();
  const returnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;

  return (
    <div>
      <span data-testid="current-path">{location.pathname}</span>
      <span data-testid="return-to">
        {typeof returnTo === "string" ? returnTo : "no-return"}
      </span>
    </div>
  );
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => navigate(-1)}>
      Go back in history
    </button>
  );
}

function TestAuthProvider({
  children,
  initiallyAuthenticated = false,
  initialRole = "USER",
}: {
  children: ReactNode;
  initiallyAuthenticated?: boolean;
  initialRole?: "USER" | "ADMIN";
}) {
  const [hasAccessToken, setHasAccessToken] = useState(initiallyAuthenticated);
  const [role, setRole] = useState<"USER" | "ADMIN" | null>(initiallyAuthenticated ? initialRole : null);
  const value = useMemo(
    () => ({
      hasAccessToken,
      role,
      setAccessToken: () => {
        setHasAccessToken(true);
        setRole(initialRole);
        return true;
      },
      logout: () => {
        setHasAccessToken(false);
        setRole(null);
      },
    }),
    [hasAccessToken, initialRole, role],
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      <button type="button" onClick={() => setHasAccessToken(true)}>
        Authenticate for test
      </button>
      <button type="button" onClick={value.logout}>
        End test session
      </button>
    </AuthContext.Provider>
  );
}

function renderRouter({
  entries,
  initialIndex,
  authenticated = false,
  role = "USER",
}: {
  entries: InitialEntry[];
  initialIndex?: number;
  authenticated?: boolean;
  role?: "USER" | "ADMIN";
}) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={initialIndex}>
      <TestAuthProvider initiallyAuthenticated={authenticated} initialRole={role}>
        <AppRouter />
        <LocationProbe />
        <BackButton />
      </TestAuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
});

describe("AppRouter report routes", () => {
  afterEach(() => vi.restoreAllMocks());

  it("routes the full community map publicly", () => {
    const { container } = renderRouter({ entries: ["/map"] });
    const content = within(container);

    expect(content.getByRole("heading", { level: 1, name: "Community map" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/map");
    expect(content.getByRole("region", { name: "Interactive animal report map" })).toHaveAttribute("data-filter", "ALL");
    expect(content.getByRole("group", { name: "Filter reports by type" })).toBeInTheDocument();
    expect(content.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(content.getByRole("button", { name: "Found" }));
    expect(content.getByRole("region", { name: "Interactive animal report map" })).toHaveAttribute("data-filter", "FOUND");
  });

  it("renders the shared interactive map in the Home page", () => {
    const { container } = renderRouter({ entries: ["/"] });

    expect(within(container).getByRole("region", { name: "Interactive animal report map" })).toHaveAttribute("data-filter", "ALL");
  });

  it("routes public FOUND listing and detail while preserving the LOST detail route", async () => {
    vi.spyOn(foundReports, "listFoundReports").mockResolvedValue({
      content: [{
        id: "found-router", title: "Found router dog", description: "Description", animalType: "DOG",
        foundAt: "2026-12-15T16:30:00Z", isSafekeeping: false, approxAge: null, ageUnit: null,
        searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00Z",
        approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
      }], page: 0, size: 12, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    vi.spyOn(foundReports, "getFoundReport").mockResolvedValue({
      id: "found-router", title: "Found router dog", description: "Description", animalType: "DOG",
      foundAt: "2026-12-15T16:30:00Z", isSafekeeping: false, approxAge: null, ageUnit: null,
      searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00Z",
      approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
    });

    const listing = renderRouter({ entries: ["/found"] });
    expect(await within(listing.container).findByRole("heading", { level: 1, name: "Recently found animals" })).toBeInTheDocument();
    expect(within(listing.container).getByTestId("current-path")).toHaveTextContent("/found");
    listing.unmount();

    const detail = renderRouter({ entries: ["/found/found-router"] });
    expect(await within(detail.container).findByRole("heading", { level: 1, name: "Found router dog" })).toBeInTheDocument();
    expect(within(detail.container).getByTestId("current-path")).toHaveTextContent("/found/found-router");
  });

  it("keeps the report type selection page public", () => {
    const { container } = renderRouter({ entries: ["/report"] });
    const content = within(container);

    expect(
      content.getByRole("heading", { level: 1, name: "What happened?" }),
    ).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/report");
  });

  it("redirects anonymous profile visits to Login and preserves the profile destination", () => {
    const { container } = renderRouter({ entries: ["/profile"] });
    const content = within(container);

    expect(content.getByRole("heading", { name: "Good to see you again" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/login");
    expect(content.getByTestId("return-to")).toHaveTextContent("/profile");
  });

  it("redirects anonymous My Reports visits to Login and preserves the destination", () => {
    const { container } = renderRouter({ entries: ["/my-reports"] });
    const content = within(container);

    expect(content.getByRole("heading", { name: "Good to see you again" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/login");
    expect(content.getByTestId("return-to")).toHaveTextContent("/my-reports");
  });

  it("redirects anonymous administration visits to Login and preserves the requested path", () => {
    const { container } = renderRouter({ entries: ["/admin/users"] });
    const content = within(container);

    expect(content.getByRole("heading", { name: "Good to see you again" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/login");
    expect(content.getByTestId("return-to")).toHaveTextContent("/admin/users");
  });

  it("does not render administration pages for authenticated USER accounts", () => {
    const { container } = renderRouter({ entries: ["/admin"], authenticated: true });

    expect(within(container).getByTestId("current-path")).toHaveTextContent("/");
    expect(within(container).queryByRole("navigation", { name: "Administration" })).not.toBeInTheDocument();
  });

  it("renders the protected administration dashboard for an ADMIN account", () => {
    const { container } = renderRouter({ entries: ["/admin"], authenticated: true, role: "ADMIN" });
    const content = within(container);

    expect(content.getByRole("heading", { level: 1, name: "Welcome to Administration" })).toBeInTheDocument();
    expect(content.getByRole("navigation", { name: "Administration" })).toBeInTheDocument();
    expect(content.getByRole("link", { name: "User Management" })).toHaveAttribute("href", "/admin/users");
    expect(content.getByLabelText("Report moderation coming soon")).toHaveTextContent("Coming soon");
  });

  it("renders My Reports for authenticated users", async () => {
    const { container } = renderRouter({ entries: ["/my-reports"], authenticated: true });

    expect(await within(container).findByRole("heading", { level: 1, name: "My Reports" })).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent("/my-reports");
  });

  it("navigates to My Reports from the authenticated account menu", async () => {
    const { container } = renderRouter({ entries: ["/"], authenticated: true });
    const content = within(container);
    fireEvent.click(content.getAllByRole("button", { name: "Account" })[0]);
    fireEvent.click(content.getByRole("menuitem", { name: "My reports" }));

    expect(await content.findByRole("heading", { level: 1, name: "My Reports" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/my-reports");
  });

  it("removes My Reports and aborts its pending request on logout", async () => {
    let requestSignal: AbortSignal | undefined;
    vi.spyOn(myReports, "listMyReports").mockImplementation((_page, _size, _type, signal) => {
      requestSignal = signal;
      return new Promise(() => undefined);
    });
    const { container } = renderRouter({ entries: ["/my-reports"], authenticated: true });
    const content = within(container);
    expect(content.getByRole("heading", { level: 1, name: "My Reports" })).toBeInTheDocument();
    fireEvent.click(content.getByRole("button", { name: "End test session" }));

    expect(await content.findByRole("heading", { name: "Good to see you again" })).toBeInTheDocument();
    expect(content.queryByText("Loading your reports…")).not.toBeInTheDocument();
    expect(requestSignal?.aborted).toBe(true);
  });

  it("renders the protected profile for authenticated users", () => {
    vi.spyOn(userProfile, "getUserProfile").mockResolvedValue({
      name: "Example", lastName: "Person", email: "example@example.com", phoneNumber: null,
    });
    const { container } = renderRouter({ entries: ["/profile"], authenticated: true });

    expect(within(container).getByRole("heading", { name: "My profile" })).toBeInTheDocument();
    expect(within(container).getByTestId("current-path")).toHaveTextContent("/profile");
  });

  it("navigates to the protected profile from the account menu", async () => {
    vi.spyOn(userProfile, "getUserProfile").mockResolvedValue({
      name: "Example", lastName: "Person", email: "example@example.com", phoneNumber: null,
    });
    const { container } = renderRouter({ entries: ["/"], authenticated: true });
    const content = within(container);
    fireEvent.click(content.getAllByRole("button", { name: "Account" })[0]);
    fireEvent.click(content.getByRole("menuitem", { name: "My profile" }));

    expect(await content.findByRole("heading", { name: "My profile" })).toBeInTheDocument();
    expect(content.getByTestId("current-path")).toHaveTextContent("/profile");
  });

  it.each(["/report/lost", "/report/found", "/pets/report-1/edit", "/found/found-1/edit"])(
    "redirects an unauthenticated visit to %s through login and preserves the destination",
    (destination) => {
      const { container } = renderRouter({ entries: [destination] });
      const content = within(container);

      expect(
        content.getByRole("heading", { name: "Good to see you again" }),
      ).toBeInTheDocument();
      expect(content.getByTestId("current-path")).toHaveTextContent("/login");
      expect(content.getByTestId("return-to")).toHaveTextContent(destination);
    },
  );

  it.each(["/report/lost", "/report/found"])(
    "allows an authenticated visit to %s",
    async (destination) => {
      const { container } = renderRouter({
        entries: [destination],
        authenticated: true,
      });
      const content = within(container);

      expect(content.getByTestId("current-path")).toHaveTextContent(destination);
      if (destination === "/report/lost") {
        expect(
          content.getByRole("heading", { level: 1, name: /let's bring them back home/i }),
        ).toBeInTheDocument();
        fireEvent.click(content.getByRole("link", { name: "Back to report types" }));
        await waitFor(() => expect(content.getByTestId("current-path")).toHaveTextContent("/report"));
        expect(content.getByRole("heading", { name: "What happened?" })).toBeInTheDocument();
      } else {
        expect(
          content.getByRole("heading", { name: "Report a Found Pet" }),
        ).toBeInTheDocument();
        const backLink = content.getByRole("link", { name: "Back to report types" });
        expect(backLink).toHaveAttribute("href", "/report");
        fireEvent.click(backLink);
        await waitFor(() => expect(content.getByTestId("current-path")).toHaveTextContent("/report"));
      }
    },
  );

  it("uses replacement navigation so login return and browser back do not loop", async () => {
    const { container } = renderRouter({
      entries: ["/previous", "/report/lost"],
      initialIndex: 1,
    });
    const content = within(container);

    expect(content.getByTestId("current-path")).toHaveTextContent("/login");
    fireEvent.click(content.getByRole("button", { name: "Authenticate for test" }));
    await waitFor(() =>
      expect(content.getByTestId("current-path")).toHaveTextContent("/report/lost"),
    );

    fireEvent.click(content.getByRole("button", { name: "Go back in history" }));
    await waitFor(() =>
      expect(content.getByTestId("current-path")).toHaveTextContent("/previous"),
    );
    expect(
      content.queryByRole("heading", { name: "Good to see you again" }),
    ).not.toBeInTheDocument();
  });
});
