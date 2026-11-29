import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TlRadarFinding } from "@/types/test-lifecycle";
import { RadarPanel } from "./RadarPanel";

const FINDINGS: TlRadarFinding[] = [
  { kind: "no_tests", code: "PFM-1_BRD_01", requirement_id: "r1", message: "PFM-1_BRD_01 non ha nessun test" },
  { kind: "no_tests", code: "PFM-1_BRD_02", requirement_id: "r2", message: "PFM-1_BRD_02 non ha nessun test" },
  { kind: "orphan_tag", code: "PFM-1_BRD_99", requirement_id: null, message: "Il tag PFM-1_BRD_99 non corrisponde a nessun requisito" },
  { kind: "changed", code: "PFM-1_BRD_03", requirement_id: "r3", message: "PFM-1_BRD_03 è cambiato nel documento" },
];

describe("RadarPanel", () => {
  it("groups the findings by kind with a count", () => {
    render(<RadarPanel findings={FINDINGS} />);
    const noTests = screen.getByRole("group", { name: "Requisiti senza test (2)" });
    expect(within(noTests).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("group", { name: "Tag senza requisito (1)" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Modificati nel documento (1)" })).toBeInTheDocument();
  });

  it("opens the requirement a finding is about, but nothing for a tag without requirement", async () => {
    const onSelect = vi.fn();
    render(<RadarPanel findings={FINDINGS} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: "PFM-1_BRD_01" }));
    expect(onSelect).toHaveBeenCalledWith("r1");
    expect(screen.queryByRole("button", { name: "PFM-1_BRD_99" })).toBeNull();
  });

  it("says there is nothing to report", () => {
    render(<RadarPanel findings={[]} />);
    expect(screen.getByText("Nessuna incoerenza")).toBeInTheDocument();
  });

  it("shows an unknown kind under its own name instead of dropping it", () => {
    render(<RadarPanel findings={[{ kind: "brand_new", code: "X", requirement_id: null, message: "Qualcosa" }]} />);
    expect(screen.getByText("Qualcosa")).toBeInTheDocument();
  });
});
