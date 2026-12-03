import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ScopeOverview, nrtTone } from "./ScopeOverview";

const DEFAULT_SCOPES = [
  { id: "s1", code: "FdR3", name: "Fondo", area: null, feature_count: 2, status_counts: { implemented: 2 }, running_count: 2, nrt_pass_rate: 0.8, deletable: true },
  { id: "s2", code: "CUP", name: "Cup", area: null, feature_count: 1, status_counts: { draft: 1 }, nrt_pass_rate: null, deletable: false },
];
const mocks = vi.hoisted(() => ({ can: vi.fn(), scopes: [] as unknown[], reorder: vi.fn() }));

vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: mocks.can }) }));
vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlScopes: () => ({
    isLoading: false,
    isError: false,
    data: mocks.scopes,
  }),
  useReorderTlScopes: () => ({ mutate: mocks.reorder, isPending: false }),
}));

beforeEach(() => {
  mocks.scopes = DEFAULT_SCOPES;
  mocks.can.mockReset();
  mocks.reorder.mockReset();
  mocks.can.mockReturnValue(true);
});

describe("ScopeOverview", () => {
  it("shows the statuses shown and the running features as a separate chip", () => {
    render(<ScopeOverview />);
    const card = screen.getByRole("button", { name: /^Fondo/ });
    expect(within(card).getByText("Implementata 2")).toBeInTheDocument();
    expect(within(card).getByText("In esecuzione NRT 2")).toBeInTheDocument();
  });

  it("groups areas that differ only by case or surrounding spaces under one heading", () => {
    mocks.scopes = [
      { ...DEFAULT_SCOPES[0], area: "Core" },
      { ...DEFAULT_SCOPES[1], area: " CORE " },
    ];
    render(<ScopeOverview />);
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
  });

  it("shows the NRT pass rate only for scopes with executions", () => {
    render(<ScopeOverview />);
    expect(screen.getByText("NRT 80%")).toBeInTheDocument();
    expect(screen.getAllByText(/^NRT /)).toHaveLength(1);
  });

  it("shows the name as the title of the card and the code as a label next to it", () => {
    render(<ScopeOverview />);
    const card = screen.getByRole("button", { name: /^Fondo/ });
    expect(card).toHaveTextContent("Fondo");
    expect(within(card).getByText("FdR3")).toHaveClass("font-mono");
    expect(within(card).getByText("Fondo")).toHaveClass("font-semibold");
  });

  it("selects a scope card with the keyboard", async () => {
    const onSelect = vi.fn();
    render(<ScopeOverview onSelect={onSelect} />);
    screen.getByRole("button", { name: /^Fondo/ }).focus();
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith("s1");
  });

  it("scope action icons do not select the card", async () => {
    const onSelect = vi.fn();
    const onEditScope = vi.fn();
    const onDeleteScope = vi.fn();
    render(<ScopeOverview onSelect={onSelect} onEditScope={onEditScope} onDeleteScope={onDeleteScope} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    await userEvent.click(screen.getByRole("button", { name: "Elimina ambito FdR3" }));
    expect(onEditScope).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }));
    expect(onDeleteScope).toHaveBeenCalledWith(expect.objectContaining({ id: "s1" }));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("hides the action icons without manage:tl_scopes", () => {
    mocks.can.mockReturnValue(false);
    render(<ScopeOverview onEditScope={vi.fn()} onDeleteScope={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /Elimina ambito/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Modifica ambito/ })).not.toBeInTheDocument();
  });

  it("disables the delete icon for a non deletable scope", () => {
    render(<ScopeOverview onEditScope={vi.fn()} onDeleteScope={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Elimina ambito CUP" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", expect.stringContaining("non eliminabile"));
    expect(screen.getByRole("button", { name: "Elimina ambito FdR3" })).toBeEnabled();
  });

  it("heads each area with its scopes and features", () => {
    render(<ScopeOverview />);
    expect(screen.getByText("2 ambiti · 3 feature")).toBeInTheDocument();
  });

  it("colours the NRT pass rate by threshold", () => {
    expect(nrtTone(0.95).color).toBe("var(--success)");
    expect(nrtTone(0.8).color).toBe("var(--warning-ink)");
    expect(nrtTone(0.5).color).toBe("var(--danger)");
  });

  it("shows the progress of the features as a bar", () => {
    render(<ScopeOverview />);
    expect(screen.getByRole("img", { name: "Avanzamento: Implementata 2" })).toBeInTheDocument();
  });

  it("orders the cards of an area by position", () => {
    mocks.scopes = [
      { ...DEFAULT_SCOPES[0], position: 1 },
      { ...DEFAULT_SCOPES[1], position: 0 },
    ];
    render(<ScopeOverview />);
    const names = screen.getAllByRole("button", { pressed: false }).map((b) => b.textContent);
    expect(names[0]).toContain("Cup");
    expect(names[1]).toContain("Fondo");
  });

  it("moves a card with the arrow keys on its handle", async () => {
    render(<ScopeOverview />);
    screen.getByRole("button", { name: "Sposta ambito FdR3" }).focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(mocks.reorder).toHaveBeenCalledWith(["s2", "s1"], expect.anything());
    mocks.reorder.mockReset();
    await userEvent.keyboard("{ArrowLeft}");
    expect(mocks.reorder).not.toHaveBeenCalled(); // already the first card
  });

  it("drags a card onto another of the same area", () => {
    render(<ScopeOverview />);
    const dataTransfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
    const target = screen.getByRole("button", { name: /^Cup/ }).parentElement!;
    fireEvent.dragStart(screen.getByRole("button", { name: "Sposta ambito FdR3" }), { dataTransfer });
    fireEvent.dragOver(target, { dataTransfer });
    fireEvent.drop(target, { dataTransfer });
    expect(mocks.reorder).toHaveBeenCalledWith(["s2", "s1"], expect.anything());
  });

  it("does not drop a card into another area", () => {
    mocks.scopes = [
      { ...DEFAULT_SCOPES[0], area: "Core" },
      { ...DEFAULT_SCOPES[1], area: "Core", id: "s3", code: "C3", name: "Terzo" },
      { ...DEFAULT_SCOPES[1], area: "Touchpoint" },
    ];
    render(<ScopeOverview />);
    const dataTransfer = { setData: vi.fn(), effectAllowed: "", dropEffect: "" };
    const other = screen.getByRole("button", { name: /^Cup/ }).parentElement!;
    fireEvent.dragStart(screen.getByRole("button", { name: "Sposta ambito FdR3" }), { dataTransfer });
    fireEvent.dragOver(other, { dataTransfer });
    fireEvent.drop(other, { dataTransfer });
    expect(mocks.reorder).not.toHaveBeenCalled();
  });

  it("hides the move handle without manage:tl_scopes", () => {
    mocks.can.mockReturnValue(false);
    render(<ScopeOverview />);
    expect(screen.queryByRole("button", { name: /Sposta ambito/ })).not.toBeInTheDocument();
  });
});
