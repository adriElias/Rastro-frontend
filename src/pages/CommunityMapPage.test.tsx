import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CommunityMapPage } from "@/pages/CommunityMapPage";
import { i18n } from "@/i18n";

vi.mock("@/components/community-map/CommunityMap", () => ({
  CommunityMap: ({ filter }: { filter: string }) => <output data-testid="map-filter">{filter}</output>,
}));

afterEach(async () => {
  await i18n.changeLanguage("en");
});

describe("CommunityMapPage localization", () => {
  it("translates map filters while preserving enum values and selected state", async () => {
    await i18n.changeLanguage("es");
    render(<CommunityMapPage />);

    const filters = screen.getByRole("group", { name: "Filtrar avisos por tipo" });
    fireEvent.click(within(filters).getByRole("button", { name: "Perdidos" }));
    expect(screen.getByTestId("map-filter")).toHaveTextContent("LOST");
    expect(within(filters).getByRole("button", { name: "Perdidos" })).toHaveAttribute("aria-pressed", "true");
    expect(within(filters).getByRole("button", { name: "Todos" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { name: "Mapa comunitario" })).toBeInTheDocument();
  });
});
