import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
    expect(screen.getByRole("img", { name: new RegExp(`Illustration of a ${label}`, "i") })).toHaveClass("object-contain");
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(container.querySelector("img")).toHaveClass("report-image");
  });

  it("prefers an uploaded photo and hides the illustration label", () => {
    const { container } = render(
      <ReportPhoto
        src="https://images.example.test/uploaded.jpg"
        animalType="CAT"
        alt="Lost cat report"
        className="report-image"
      />,
    );

    const foreground = screen.getByRole("img", { name: "Lost cat report" });
    const background = container.querySelector("img[aria-hidden='true']");
    expect(foreground).toHaveAttribute(
      "src",
      "https://images.example.test/uploaded.jpg",
    );
    expect(foreground).toHaveClass("object-contain");
    expect(background).toHaveAttribute("src", foreground.getAttribute("src"));
    expect(background).toHaveClass("object-cover", "blur-md", "scale-110");
    expect(screen.queryByText("Illustration")).not.toBeInTheDocument();
  });

  it.each([null, "", "   "])("uses the default illustration for a missing photo URL %s", (src) => {
    render(<ReportPhoto src={src} animalType="CAT" alt="Report photo" className="report-image" />);

    expect(screen.getByRole("img", { name: /Illustration of a cat/i })).toHaveAttribute("src", "/images/pets/cat.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
  });

  it.each([
    ["DOG", "dog"],
    ["CAT", "cat"],
    ["BIRD", "bird"],
    ["OTHER", "non-specific animal"],
  ] as const)("keeps cover presentation for a default %s illustration when no upload exists", (animalType, label) => {
    const { container } = render(<ReportPhoto src={null} animalType={animalType} alt="Report photo" className="report-image" presentation="cover" />);

    expect(screen.getByRole("img", { name: new RegExp(`Illustration of a ${label}`, "i") })).toHaveClass("object-cover");
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
    expect(screen.getByText("Illustration")).toBeInTheDocument();
  });

  it.each(["foreground", "background"] as const)("falls back when the uploaded photo %s layer fails", (layer) => {
    const { container } = render(<ReportPhoto src="https://images.example.test/broken.jpg" animalType="CAT" alt="Lost cat report" className="report-image" />);

    fireEvent.error(layer === "background"
      ? container.querySelector("img[aria-hidden='true']")!
      : screen.getByRole("img", { name: "Lost cat report" }));

    expect(screen.getByRole("img", { name: /Illustration of a cat/i })).toHaveAttribute("src", "/images/pets/cat.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
    expect(container.querySelector("img[aria-hidden='true']")).not.toBeInTheDocument();
  });

  it("resets the broken photo fallback when the report photo changes", () => {
    const view = render(<ReportPhoto src="https://images.example.test/broken.jpg" animalType="DOG" alt="Report photo" className="report-image" />);
    fireEvent.error(screen.getByRole("img", { name: "Report photo" }));

    view.rerender(<ReportPhoto src="https://images.example.test/replacement.jpg" animalType="DOG" alt="Report photo" className="report-image" />);

    expect(screen.getByRole("img", { name: "Report photo" })).toHaveAttribute("src", "https://images.example.test/replacement.jpg");
    expect(screen.queryByText("Illustration")).not.toBeInTheDocument();
  });

  it("resets a failed URL when the report identity changes", () => {
    const view = render(<ReportPhoto reportId="report-one" src="https://images.example.test/photo.jpg" animalType="DOG" alt="Report photo" className="report-image" />);
    fireEvent.error(screen.getByRole("img", { name: "Report photo" }));

    view.rerender(<ReportPhoto reportId="report-two" src="https://images.example.test/photo.jpg" animalType="DOG" alt="Report photo" className="report-image" />);

    expect(screen.getByRole("img", { name: "Report photo" })).toHaveAttribute("src", "https://images.example.test/photo.jpg");
  });

  it("does not loop when the default illustration also fails", () => {
    render(<ReportPhoto src="https://images.example.test/broken.jpg" animalType="CAT" alt="Report photo" className="report-image" />);
    fireEvent.error(screen.getByRole("img", { name: "Report photo" }));
    const illustration = screen.getByRole("img", { name: /Illustration of a cat/i });

    fireEvent.error(illustration);

    expect(screen.getByRole("img", { name: /Illustration of a cat/i })).toHaveAttribute("src", "/images/pets/cat.jpeg");
    expect(screen.getByText("Illustration")).toBeInTheDocument();
  });
});
