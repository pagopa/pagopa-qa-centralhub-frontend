import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { TlInitiativeSummary } from "@/types/test-lifecycle";
import { InitiativeStrip } from "./InitiativeStrip";

const ONE: TlInitiativeSummary[] = [
  { initiative: "PFM-1", brd_count: 14, srs_count: 0, readiness: 0.5, covered: 7, must_total: 10 },
];
const TWO: TlInitiativeSummary[] = [
  ...ONE,
  { initiative: "PFM-X", brd_count: 3, srs_count: 1, readiness: null, covered: 0, must_total: 0 },
];

describe("InitiativeStrip", () => {
  it("is hidden with a single initiative", () => {
    const { container } = render(<InitiativeStrip initiatives={ONE} selected={null} onSelect={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("is hidden without initiatives", () => {
    const { container } = render(<InitiativeStrip initiatives={[]} selected={null} onSelect={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows every initiative with its readiness, and a dash when there is no MUST", () => {
    render(<InitiativeStrip initiatives={TWO} selected={null} onSelect={() => {}} />);
    expect(screen.getByRole("button", { name: "Tutte" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /PFM-1/ })).toHaveTextContent("50%");
    expect(screen.getByRole("button", { name: /PFM-X/ })).toHaveTextContent("—");
  });

  it("selects an initiative and goes back to all of them", async () => {
    const onSelect = vi.fn();
    render(<InitiativeStrip initiatives={TWO} selected="PFM-X" onSelect={onSelect} />);
    expect(screen.getByRole("button", { name: /PFM-X/ })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: /PFM-1/ }));
    expect(onSelect).toHaveBeenCalledWith("PFM-1");
    await userEvent.click(screen.getByRole("button", { name: "Tutte" }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });
});
