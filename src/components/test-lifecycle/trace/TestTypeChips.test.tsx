import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TestTypeChips } from "./TestTypeChips";

describe("TestTypeChips", () => {
  it("always shows the three test types with their counts", () => {
    render(<TestTypeChips counts={{ api: 3, e2e: 1 }} />);
    expect(screen.getByText("API 3")).toBeInTheDocument();
    expect(screen.getByText("Integration 0")).toBeInTheDocument();
    expect(screen.getByText("E2E 1")).toBeInTheDocument();
  });
});
