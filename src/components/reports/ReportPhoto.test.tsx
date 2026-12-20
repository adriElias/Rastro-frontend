import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportPhoto } from "@/components/reports/ReportPhoto";

describe("ReportPhoto", () => {
  afterEach(cleanup);

  it.each([
    ["DOG", "/images/pets/dog.jpeg", "dog"],
    ["CAT", "/images/pets/cat.jpeg", "cat"],
    ["BIRD", "/images/pets/bird.jpeg", "bird"],
    ["OTHER", "/images/pets/other.jpeg", "non-specific animal"],
  ] as const)("shows the %s illustration when no uploaded photo exists", (animalType, src, label) => {
    const { container } = render(
      <ReportPhoto src={null} animalType={animalType} alt="Report photo" className="report-image" />,
    );

    expect(screen.getByRole("img", { name: new RegExp(`Illustration of a ${label}`, "i") })).toHaveAttribute("src", src);
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveClass("report-image");
  });

  it("prefers an uploaded photo and hides the illustration label", () => {
    render(
      <ReportPhoto
        src="https://images.example.test/uploaded.jpg"
        animalType="CAT"
        alt="Lost cat report"
        className="report-image"
      />,
    );

    expect(screen.getByRole("img", { name: "Lost cat report" })).toHaveAttribute(
      "src",
      "https://images.example.test/uploaded.jpg",
    );
    expect(screen.queryByText("Illustration")).not.toBeInTheDocument();
  });
});
