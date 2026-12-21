import { fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it } from "vitest";
import { PetCard } from "@/components/pets/pet-card";
import { pets } from "@/lib/data";
import { i18n } from "@/i18n";

afterEach(async () => { await i18n.changeLanguage("en"); });

describe("PetCard", () => {
  it("renders an accessible image, status and routed pet details link", () => {
    const { container } = render(
      <MemoryRouter>
        <PetCard pet={pets[0]} priority />
      </MemoryRouter>,
    );

    const content = within(container);
    const card = content.getByRole("link");
    expect(card).toHaveAttribute("href", "/pets/luna-retiro");
    expect(content.getByRole("img", { name: "Luna, Golden Retriever" })).toHaveAttribute(
      "src",
      "/images/pets/luna.png",
    );
    expect(content.getByRole("img", { name: "Luna, Golden Retriever" })).toHaveAttribute(
      "loading",
      "eager",
    );
    expect(content.getByRole("img", { name: "Luna, Golden Retriever" })).toHaveClass("object-cover");
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(content.getByText("Lost")).toBeInTheDocument();
    expect(content.getByText("Retiro")).toBeInTheDocument();
  });

  it("uses lazy image loading and compact layout when requested", () => {
    const { container } = render(
      <MemoryRouter>
        <PetCard pet={pets[1]} compact />
      </MemoryRouter>,
    );

    const content = within(container);
    expect(content.getByRole("img", { name: "Milo, European Shorthair" })).toHaveAttribute(
      "loading",
      "lazy",
    );
    expect(content.queryByText(pets[1].title)).not.toBeInTheDocument();
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(content.getByRole("img", { name: "Milo, European Shorthair" })).toHaveClass("object-cover", "motion-reduce:transition-none");
  });

  it("routes FOUND reports to their detail page and displays care status", () => {
    const report = {
      id: "found-1", title: "Found dog", description: "Brown coat", animalType: "DOG" as const,
      foundAt: "2026-12-15T16:30:00Z", isSafekeeping: true, approxAge: null, ageUnit: null,
      searchRadiusKm: 5, photoUrl: null, status: "ACTIVE", createdAt: "2026-12-15T17:00:00Z",
      approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
    };
    const { container } = render(<MemoryRouter><PetCard report={report} /></MemoryRouter>);
    expect(within(container).getByRole("link")).toHaveAttribute("href", "/found/found-1");
    expect(within(container).getByRole("img", { name: /Illustration of a dog/ })).toHaveClass("object-cover");
    expect(within(container).getByText("Illustration")).toBeInTheDocument();
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(within(container).getByText("In the reporter’s care")).toBeInTheDocument();
    expect(within(container).getByText(`Found ${new Date(report.foundAt).toLocaleDateString()}`)).toBeInTheDocument();
  });

  it("uses the original cover presentation for uploaded report-card photos", () => {
    const report = {
      id: "lost-photo-1", title: "Lost dog", description: "Brown coat", animalType: "DOG" as const,
      lostAt: "2026-12-15T16:30:00Z", approxAge: null, ageUnit: null, searchRadiusKm: 5,
      photoUrl: "https://images.example.test/dog.jpg", status: "ACTIVE", createdAt: "2026-12-15T17:00:00Z",
      approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
    };
    const { container } = render(<MemoryRouter><PetCard report={report} /></MemoryRouter>);
    const photo = within(container).getByRole("img", { name: "Lost report: Lost dog" });

    expect(photo).toHaveClass("object-cover");
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(within(container).getByText("Lost")).toBeInTheDocument();
    expect(within(container).getByText("Search radius · 5 km")).toBeInTheDocument();

    fireEvent.error(photo);
    const illustration = within(container).getByRole("img", { name: /Illustration of a dog/ });
    expect(illustration).toHaveClass("object-cover");
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(within(container).getByText("Illustration")).toBeInTheDocument();
  });

  it("localizes report labels and formatting without translating the title or description", async () => {
    await i18n.changeLanguage("es");
    const report = {
      id: "lost-es", title: "Luna busca su hogar", description: "Collar rojo", animalType: "DOG" as const,
      lostAt: "2026-12-14T10:00:00Z", approxAge: null, ageUnit: null, searchRadiusKm: 5,
      photoUrl: "https://images.example.test/luna.png", status: "ACTIVE", createdAt: "2026-12-14T11:00:00Z",
      approximateLatitude: 41.39, approximateLongitude: 2.17, isOwner: false,
    };
    const { container } = render(<MemoryRouter><PetCard report={report} /></MemoryRouter>);
    const content = within(container);

    expect(content.getByText("Perdida")).toBeInTheDocument();
    expect(content.getByText("Radio de búsqueda · 5 km")).toBeInTheDocument();
    expect(content.getByText("Luna busca su hogar")).toBeInTheDocument();
    expect(content.getByText("Collar rojo")).toBeInTheDocument();
    expect(content.getByRole("img", { name: "Aviso de mascota perdida: Luna busca su hogar" })).toBeInTheDocument();
  });
});
