import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirement } from "./fixtures";
import { LinkSuggestions } from "./LinkSuggestions";

const mocks = vi.hoisted(() => ({
  links: vi.fn(),
  suggestions: [] as unknown[],
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlLinkSuggestions: () => ({ data: mocks.suggestions }),
  useSetTlRequirementLinks: () => ({ mutateAsync: mocks.links, isPending: false }),
}));

const REQS = [
  requirement({ id: "s1", kind: "srs", code: "PFM-1_SRS_01", brd_ids: ["b9"] }),
  requirement({ id: "s2", kind: "srs", code: "PFM-1_SRS_02" }),
];

beforeEach(() => {
  mocks.links.mockReset();
  mocks.suggestions = [
    { srs_id: "s1", srs_code: "PFM-1_SRS_01", brd_id: "b3", brd_code: "PFM-1_BRD_03" },
    { srs_id: "s2", srs_code: "PFM-1_SRS_02", brd_id: "b4", brd_code: "PFM-1_BRD_04" },
  ];
});

describe("LinkSuggestions", () => {
  it("renders nothing without suggestions", () => {
    mocks.suggestions = [];
    const { container } = render(<LinkSuggestions testObjectId="s" requirements={REQS} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("links one suggestion keeping the links the SRS already has", async () => {
    mocks.links.mockResolvedValue({});
    render(<LinkSuggestions testObjectId="s" requirements={REQS} />);
    await userEvent.click(screen.getByRole("button", { name: "Collega PFM-1_SRS_01 a PFM-1_BRD_03" }));
    expect(mocks.links).toHaveBeenCalledWith({ id: "s1", ids: ["b9", "b3"] });
  });

  it("links every suggestion at once, one call per SRS", async () => {
    mocks.links.mockResolvedValue({});
    render(<LinkSuggestions testObjectId="s" requirements={REQS} />);
    await userEvent.click(screen.getByRole("button", { name: "Collega tutti" }));
    expect(mocks.links).toHaveBeenCalledTimes(2);
    expect(mocks.links).toHaveBeenCalledWith({ id: "s2", ids: ["b4"] });
  });
});
