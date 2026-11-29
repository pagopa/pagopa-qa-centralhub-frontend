import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DETAIL } from "./fixtures";
import { SyncBar } from "./SyncBar";

const props = () => ({
  documents: DETAIL.documents,
  pending: 3,
  canEdit: true,
  syncingId: null as string | null,
  error: null as string | null,
  onSync: vi.fn(),
  onOpenDiff: vi.fn(),
});

describe("SyncBar", () => {
  it("syncs a document", async () => {
    const p = props();
    render(<SyncBar {...p} />);
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    expect(p.onSync).toHaveBeenCalledWith("d1");
  });

  it("offers the changes of an unacknowledged sync", async () => {
    const p = props();
    render(<SyncBar {...p} />);
    await userEvent.click(screen.getByRole("button", { name: "3 modifiche da rivedere" }));
    expect(p.onOpenDiff).toHaveBeenCalled();
  });

  it("shows nothing to review once the sync is acknowledged", () => {
    const p = props();
    render(<SyncBar {...p} pending={0} />);
    expect(screen.queryByText(/modifiche da rivedere/)).toBeNull();
  });

  it("says it in the singular for one change", () => {
    render(<SyncBar {...props()} pending={1} />);
    expect(screen.getByRole("button", { name: "1 modifica da rivedere" })).toBeInTheDocument();
  });

  it("shows the error of a failed sync", () => {
    render(<SyncBar {...props()} error="Confluence non raggiungibile" />);
    expect(screen.getByRole("alert")).toHaveTextContent("Confluence non raggiungibile");
  });

  it("hides the write controls from users who cannot edit", () => {
    render(<SyncBar {...props()} canEdit={false} />);
    expect(screen.queryByRole("button", { name: /Sincronizza/ })).toBeNull();
  });

  it("tells that there is no document yet", () => {
    render(<SyncBar {...props()} documents={[]} pending={0} />);
    expect(screen.getByText("Nessun documento collegato")).toBeInTheDocument();
  });
});
