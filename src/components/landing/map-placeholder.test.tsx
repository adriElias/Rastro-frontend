import { render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { MapPlaceholder } from "@/components/landing/map-placeholder";

vi.mock("@/components/community-map/CommunityMap", () => ({
  CommunityMap: ({ compact }: { compact?: boolean }) => (
    <div role="region" aria-label="Community map" data-testid="community-map" data-compact={String(compact)} />
  ),
}));

describe("MapPlaceholder", () => {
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
});
