import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { summarizeByImportance } from "@/lib/traceability";
import { DETAIL, requirement } from "./fixtures";
import { SummaryStrip } from "./SummaryStrip";

describe("summarizeByImportance", () => {
  it("counts coverage states per importance, BRD first and without waived ones", () => {
    const counts = summarizeByImportance([
      requirement({ id: "a", coverage: "covered" }),
      requirement({ id: "b", coverage: "none" }),
      requirement({ id: "c", coverage: "covered", testable: false }),
      requirement({ id: "d", kind: "srs", coverage: "covered" }),
    ]);
    expect(counts.must).toEqual({ covered: 1, planned: 0, hollow: 0, none: 1 });
  });

  it("falls back to the SRS when the scope has no BRD", () => {
    const counts = summarizeByImportance([requirement({ kind: "srs", coverage: "planned" })]);
    expect(counts.must.planned).toBe(1);
  });
});

describe("SummaryStrip", () => {
  it("shows the readiness and, per importance, how many requirements are in each state", () => {
    render(<SummaryStrip detail={DETAIL} />);
    expect(screen.getByRole("img", { name: "Prontezza MUST: 50%" })).toBeInTheDocument();
    const must = screen.getByRole("group", { name: "MUST" });
    expect(within(must).getByText("1 coperti")).toBeInTheDocument();
    expect(within(must).getByText("1 pianificati")).toBeInTheDocument();
    const should = screen.getByRole("group", { name: "SHOULD" });
    expect(within(should).getByText("1 non coperti")).toBeInTheDocument();
  });

  it("does not divide by zero when there are no requirements", () => {
    render(<SummaryStrip detail={{ ...DETAIL, requirements: [], readiness: null }} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });
});
