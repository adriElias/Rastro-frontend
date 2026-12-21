import { cleanup, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as lostReports from "@/services/lostReports";
import * as foundReports from "@/services/foundReports";
import {
  FinalCta,
  HowItWorks,
  RecentlyLost,
  RecentlyFound,
  StatsBand,
  SuccessStories,
} from "@/components/landing/sections";
import { i18n } from "@/i18n";

describe("homepage sections", () => {
  afterEach(async () => {
    cleanup();
    vi.restoreAllMocks();
    await i18n.changeLanguage("en");
  });

  it("renders community statistics without an invented active-report count", () => {
    const { container } = render(<StatsBand />);
    const section = within(container).getByRole("region", {
      name: "Community impact",
    });

    expect(within(section).getByText("3,216")).toBeInTheDocument();
    expect(within(section).queryByText("412")).not.toBeInTheDocument();
    expect(within(section).getByText("1,287")).toBeInTheDocument();
    expect(within(section).getByText("18,420")).toBeInTheDocument();
    expect(within(section).getByText("Neighbours helping")).toBeInTheDocument();
  });

  it("requests and renders the four recent reports with the Lost listing link", async () => {
    vi.spyOn(lostReports, "listLostReports").mockResolvedValue({
      content: [{
        id: "report-1", title: "Lost dog", description: "Brown coat", animalType: "DOG",
        approxAge: null, ageUnit: null, lostAt: "2026-12-14T10:00:00Z", searchRadiusKm: 5,
        photoUrl: "https://example.test/dog.png", status: "ACTIVE", createdAt: "2026-12-14T11:00:00Z",
        approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
      }],
      page: 0, size: 4, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    const { container } = render(
      <MemoryRouter>
        <RecentlyLost />
      </MemoryRouter>,
    );
    const heading = within(container).getByRole("heading", {
      name: "Recently lost pets",
    });
    const section = within(heading.closest("section") as HTMLElement);

    expect(section.getByRole("link", { name: /See all/ })).toHaveAttribute(
      "href",
      "/lost",
    );
    expect(await screen.findByRole("link", { name: /Lost dog/ })).toHaveAttribute("href", "/pets/report-1");
    expect(section.getAllByRole("link")).toHaveLength(2);
    expect(section.getAllByRole("img")).toHaveLength(1);
    expect(section.getByRole("img", { name: "Lost report: Lost dog" })).toHaveAttribute(
      "src",
      "https://example.test/dog.png",
    );
  });

  it("renders recent FOUND reports independently with a link to their listing", async () => {
    vi.spyOn(foundReports, "listFoundReports").mockResolvedValue({
      content: [{
        id: "found-1", title: "Found dog", description: "Brown coat", animalType: "DOG",
        foundAt: "2026-12-15T16:30:00Z", isSafekeeping: true, approxAge: null, ageUnit: null,
        searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00Z",
        approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
      }], page: 0, size: 4, totalElements: 1, totalPages: 1, first: true, last: true,
    });
    render(<MemoryRouter><RecentlyFound /></MemoryRouter>);
    expect(await screen.findByRole("link", { name: /Found dog/ })).toHaveAttribute("href", "/found/found-1");
    const section = within(screen.getByRole("heading", { name: "Recently found animals" }).closest("section") as HTMLElement);
    expect(section.getByRole("link", { name: /See all/ })).toHaveAttribute("href", "/found");
    expect(section.getByText("In the reporter’s care")).toBeInTheDocument();
    expect(section.getByRole("img", { name: /Illustration of a dog/i })).toHaveAttribute("src", "/images/pets/dog.jpeg");
    expect(section.getByText("Illustration")).toBeInTheDocument();
  });

  it("renders the four accessible how-it-works steps", () => {
    const { container } = render(<HowItWorks />);
    const heading = within(container).getByRole("heading", {
      name: "Four simple steps, one big community",
    });
    const list = heading.parentElement?.nextElementSibling;

    expect(list?.tagName).toBe("OL");
    expect(within(list as HTMLElement).getAllByRole("listitem")).toHaveLength(4);
    expect(within(list as HTMLElement).getByText("Neighbours get notified")).toBeInTheDocument();
  });

  it("renders success stories with images, quotes and author attribution", () => {
    const { container } = render(<SuccessStories />);
    const heading = within(container).getByRole("heading", {
      name: "They made it home",
    });
    const section = within(heading.closest("section") as HTMLElement);

    expect(section.getAllByRole("img")).toHaveLength(3);
    expect(section.getAllByRole("blockquote")).toHaveLength(3);
    expect(
      section.getByText(
        (_, element) =>
          element?.tagName === "P" &&
          element.textContent?.includes("Sofía H.") === true &&
          element.textContent.includes("with Canela"),
      ),
    ).toBeInTheDocument();
    expect(section.getByRole("img", { name: "Canela" })).toHaveAttribute(
      "src",
      "/images/pets/canela.png",
    );
  });

  it("renders final calls to action with their original destinations", () => {
    const { container } = render(
      <MemoryRouter>
        <FinalCta />
      </MemoryRouter>,
    );
    const section = within(container);

    expect(
      section.getByRole("heading", {
        name: "Be the neighbour someone is hoping for",
      }),
    ).toBeInTheDocument();
    expect(section.getByRole("link", { name: "Join RASTRO for free" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(section.getByRole("link", { name: /Explore the map/ })).toHaveAttribute(
      "href",
      "/map",
    );
  });

  it("localizes homepage statistics, how-to steps, stories and final actions in Catalan", async () => {
    await i18n.changeLanguage("ca");
    const { container } = render(
      <MemoryRouter>
        <StatsBand />
        <HowItWorks />
        <SuccessStories />
        <FinalCta />
      </MemoryRouter>,
    );
    const content = within(container);

    expect(content.getByRole("region", { name: "Impacte comunitari" })).toBeInTheDocument();
    expect(content.getByText("Mascotes retrobades")).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "Quatre passos senzills, una gran comunitat" })).toBeInTheDocument();
    expect(content.getByText("Avisem el veïnat")).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "Van tornar a casa" })).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "Sigues el veí que algú espera trobar" })).toBeInTheDocument();
    expect(content.getByRole("link", { name: "Uneix-te a RASTRO gratis" })).toHaveAttribute("href", "/register");
  });
});
