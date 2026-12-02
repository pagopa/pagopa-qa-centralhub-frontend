import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReadinessRing } from "./ReadinessRing";

describe("ReadinessRing", () => {
  it("shows the percentage as text and as an accessible label", () => {
    render(<ReadinessRing value={0.8} />);
    expect(screen.getByRole("img", { name: "Prontezza MUST: 80%" })).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
  });

  it("shows a dash and says it is not available when there is no figure", () => {
    render(<ReadinessRing value={null} />);
    expect(screen.getByRole("img", { name: "Prontezza MUST: non disponibile" })).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("clamps values outside 0..1", () => {
    render(<ReadinessRing value={1.4} />);
    expect(screen.getByText("100%")).toBeInTheDocument();
  });
});
