import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CoverageMatrix } from "./CoverageMatrix";
import { DETAIL } from "./fixtures";

describe("CoverageMatrix", () => {
  it("marks, per requirement, the test types that cover it", () => {
    render(<CoverageMatrix requirements={DETAIL.requirements} />);
    expect(screen.getByLabelText("PFM-1_BRD_01 API: coperto")).toBeInTheDocument();
    expect(screen.getByLabelText("PFM-1_BRD_01 E2E: non coperto")).toBeInTheDocument();
    expect(screen.getByLabelText("PFM-1_BRD_02 API: non coperto")).toBeInTheDocument();
  });

  it("only counts a type for requirements that really have a runnable scenario of it", () => {
    // BRD_03 lists api and e2e as types but its coverage is "none": nothing is covered
    render(<CoverageMatrix requirements={DETAIL.requirements} />);
    expect(screen.getByLabelText("PFM-1_BRD_03 API: non coperto")).toBeInTheDocument();
  });

  it("says so when there are no requirements", () => {
    render(<CoverageMatrix requirements={[]} />);
    expect(screen.getByText("Nessun requisito")).toBeInTheDocument();
  });
});
