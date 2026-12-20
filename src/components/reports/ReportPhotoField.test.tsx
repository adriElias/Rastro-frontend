import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReportPhotoField } from "@/components/reports/ReportPhotoField";

describe("ReportPhotoField", () => {
  afterEach(() => vi.restoreAllMocks());

  it("preserves the accepted photograph when a replacement preview fails and revokes URLs on removal", async () => {
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValueOnce("blob:first").mockReturnValueOnce("blob:second");
    const revokeObjectURL = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const onFileChange = vi.fn();
    const { container } = render(<ReportPhotoField value={null} onFileChange={onFileChange} />);

    fireEvent.change(screen.getByLabelText("Choose from gallery"), {
      target: { files: [new File(["first"], "first.png", { type: "image/png" })] },
    });
    await screen.findByText("Loading photo preview: first.png");
    fireEvent.load(container.querySelector("img[src='blob:first']")!);
    await waitFor(() => expect(onFileChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: "first.png" })));
    expect(container.querySelector("img[alt='Selected photo: first.png']")).toHaveClass("object-contain");
    expect(container.querySelector("img[aria-hidden='true']")).toHaveAttribute("src", "blob:first");
    expect(container.querySelector("img[aria-hidden='true']")).toHaveClass("object-cover", "blur-md", "scale-110");

    fireEvent.change(screen.getByLabelText("Replace photo"), {
      target: { files: [new File(["second"], "second.png", { type: "image/png" })] },
    });
    await screen.findByText("Loading photo preview: second.png");
    fireEvent.error(container.querySelector("img[src='blob:second']")!);
    expect(await screen.findByAltText("Selected photo: first.png")).toBeInTheDocument();
    expect(onFileChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: "first.png" }));

    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    expect(onFileChange).toHaveBeenLastCalledWith(null);
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith("blob:first"));
    expect(createObjectURL).toHaveBeenCalledTimes(2);
    expect(container.querySelector("img[src='blob:second']")).toBeNull();
  });
});
