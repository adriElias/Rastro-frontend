import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MapPlaceholder } from "@/components/landing/map-placeholder";
import { i18n } from "@/i18n";

vi.mock("@/components/community-map/CommunityMap", () => ({
  CommunityMap: ({ compact }: { compact?: boolean }) => (
    <div role="region" aria-label="Community map" data-testid="community-map" data-compact={String(compact)} />
  ),
}));

describe("MapPlaceholder", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("presents the real community map without illustration or unsupported report states", () => {
    const { container } = render(
      <MemoryRouter>
        <MapPlaceholder />
      </MemoryRouter>,
    );
    const content = within(container);

    expect(
      content.getByText("COMMUNITY MAP"),
    ).toBeInTheDocument();
    expect(content.getByText("See what's happening on your street")).toBeInTheDocument();
    expect(content.getByText("Discover lost and found animals near your current location.")).toBeInTheDocument();
    expect(content.queryByText(/illustrative preview|not live data|reunited/i)).not.toBeInTheDocument();
    expect(content.getByRole("region", { name: "Community map" })).toHaveAttribute("data-compact", "true");
    expect(content.getByRole("link", { name: /Open full map/ })).toHaveAttribute(
      "href",
      "/map",
    );
    expect(content.getByRole("link", { name: /Expand map/ })).toHaveAttribute("href", "/map");
  });

  it("localizes the map preview legend, description, actions and accessible name", async () => {
    await i18n.changeLanguage("es");
    const { container } = render(<MemoryRouter><MapPlaceholder /></MemoryRouter>);
    const content = within(container);

    expect(content.getByText("MAPA COMUNITARIO")).toBeInTheDocument();
    expect(content.getByRole("heading", { name: "Descubre qué ocurre en tu barrio" })).toBeInTheDocument();
    expect(content.getByText("Avisos de mascotas perdidas")).toBeInTheDocument();
    expect(content.getByRole("link", { name: "Abrir el mapa completo" })).toHaveAttribute("href", "/map");
    expect(content.getByRole("link", { name: "Ampliar mapa" })).toHaveAttribute("href", "/map");
  });
});
