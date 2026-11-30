import { render, screen, within } from "@testing-library/react";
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
  initiativeNeeded: null as string | null,
  onSync: vi.fn(),
  onSyncAll: vi.fn(),
  onRetryWithInitiative: vi.fn(),
  onOpenDiff: vi.fn(),
});

const TWO = [
  ...DETAIL.documents,
  {
    ...DETAIL.documents[0],
    id: "d2",
    kind: "srs" as const,
    initiative: "PFM-X",
    title: "SRS PFM-X",
    requirement_count: 5,
    last_synced_at: null,
  },
];

describe("SyncBar", () => {
  it("shows the number of documents instead of a single title", () => {
    render(<SyncBar {...props()} documents={TWO} />);
    expect(screen.getByRole("button", { name: "2 documenti" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("SRS PFM-X")).toBeNull();
  });

  it("says it in the singular for one document", () => {
    render(<SyncBar {...props()} />);
    expect(screen.getByRole("button", { name: "1 documento" })).toBeInTheDocument();
  });

  it("opens a panel with title, type, initiative, count and last sync per document", async () => {
    render(<SyncBar {...props()} documents={TWO} />);
    await userEvent.click(screen.getByRole("button", { name: "2 documenti" }));
    const first = screen.getByRole("listitem", { name: "BRD PFM-1" });
    expect(within(first).getByRole("link", { name: "BRD PFM-1" })).toHaveAttribute("href", DETAIL.documents[0].url);
    expect(within(first).getByText("BRD")).toBeInTheDocument();
    expect(within(first).getByText("PFM-1")).toBeInTheDocument();
    expect(within(first).getByText("3 requisiti")).toBeInTheDocument();
    expect(within(first).getByText(/sincronizzato il/)).toBeInTheDocument();
    const second = screen.getByRole("listitem", { name: "SRS PFM-X" });
    expect(within(second).getByText("PFM-X")).toBeInTheDocument();
    expect(within(second).getByText("5 requisiti")).toBeInTheDocument();
    expect(within(second).getByText("mai sincronizzato")).toBeInTheDocument();
  });

  it("syncs one document from the panel", async () => {
    const p = props();
    render(<SyncBar {...p} />);
    await userEvent.click(screen.getByRole("button", { name: "1 documento" }));
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    expect(p.onSync).toHaveBeenCalledWith("d1");
  });

  it("syncs every document with Sincronizza tutti", async () => {
    const p = props();
    render(<SyncBar {...p} documents={TWO} />);
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza tutti" }));
    expect(p.onSyncAll).toHaveBeenCalled();
  });

  it("asks for the initiative when the document needs it and retries with it", async () => {
    const p = props();
    render(<SyncBar {...p} error="Non riesco a ricavare l'iniziativa" initiativeNeeded="d1" />);
    await userEvent.type(screen.getByLabelText("Iniziativa"), "PFM-1");
    await userEvent.click(screen.getByRole("button", { name: "Riprova con questa iniziativa" }));
    expect(p.onRetryWithInitiative).toHaveBeenCalledWith("d1", "PFM-1");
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

  it("hides the write controls from users who cannot edit, but still lists the documents", async () => {
    render(<SyncBar {...props()} canEdit={false} />);
    await userEvent.click(screen.getByRole("button", { name: "1 documento" }));
    expect(screen.getByRole("link", { name: "BRD PFM-1" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sincronizza/ })).toBeNull();
  });

  it("tells that there is no document yet", () => {
    render(<SyncBar {...props()} documents={[]} pending={0} />);
    expect(screen.getByText("Nessun documento collegato")).toBeInTheDocument();
  });
});
