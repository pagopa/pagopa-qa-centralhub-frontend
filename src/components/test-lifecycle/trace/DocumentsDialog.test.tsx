import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { DETAIL } from "./fixtures";
import { DocumentsDialog } from "./DocumentsDialog";

const mocks = vi.hoisted(() => ({ add: vi.fn(), sync: vi.fn(), remove: vi.fn() }));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useAddTlDocument: () => ({ mutateAsync: mocks.add, isPending: false }),
  useSyncTlDocument: () => ({ mutateAsync: mocks.sync, isPending: false }),
  useDeleteTlDocument: () => ({ mutateAsync: mocks.remove, isPending: false }),
}));

const URL_ = "https://pagopa.atlassian.net/wiki/spaces/PPR/pages/2081292568/BRD";

beforeEach(() => {
  mocks.add.mockReset();
  mocks.sync.mockReset();
  mocks.remove.mockReset();
});

describe("DocumentsDialog", () => {
  it("registers a document and imports its requirements", async () => {
    mocks.add.mockResolvedValue({ id: "d9" });
    mocks.sync.mockResolvedValue({});
    render(<DocumentsDialog scopeId="s1" documents={[]} open onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Link alla pagina Confluence"), URL_);
    await userEvent.click(screen.getByRole("button", { name: "Importa" }));
    expect(mocks.add).toHaveBeenCalledWith({ scopeId: "s1", kind: "brd", url: URL_ });
    expect(mocks.sync).toHaveBeenCalledWith({ documentId: "d9" });
  });

  it("imports an SRS when that kind is chosen", async () => {
    mocks.add.mockResolvedValue({ id: "d9" });
    mocks.sync.mockResolvedValue({});
    render(<DocumentsDialog scopeId="s1" documents={[]} open onClose={() => {}} />);
    await userEvent.selectOptions(screen.getByLabelText("Tipo di documento"), "srs");
    await userEvent.type(screen.getByLabelText("Link alla pagina Confluence"), URL_);
    await userEvent.click(screen.getByRole("button", { name: "Importa" }));
    expect(mocks.add).toHaveBeenCalledWith({ scopeId: "s1", kind: "srs", url: URL_ });
  });

  it("does not import without a link", () => {
    render(<DocumentsDialog scopeId="s1" documents={[]} open onClose={() => {}} />);
    expect(screen.getByRole("button", { name: "Importa" })).toBeDisabled();
  });

  it("shows the message of a document that cannot be applied", async () => {
    mocks.add.mockResolvedValue({ id: "d9" });
    mocks.sync.mockRejectedValue(
      new ApiError(422, { detail: { code: "sync_rejected", message: "Il documento contiene identificativi con prefisso ZZZ-9" } }),
    );
    render(<DocumentsDialog scopeId="s1" documents={[]} open onClose={() => {}} />);
    await userEvent.type(screen.getByLabelText("Link alla pagina Confluence"), URL_);
    await userEvent.click(screen.getByRole("button", { name: "Importa" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("prefisso ZZZ-9");
  });

  it("lists the documents, syncs and removes them", async () => {
    mocks.sync.mockResolvedValue({});
    mocks.remove.mockResolvedValue(undefined);
    render(<DocumentsDialog scopeId="s1" documents={DETAIL.documents} open onClose={() => {}} />);
    expect(screen.getByText("BRD PFM-1")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Sincronizza BRD PFM-1" }));
    expect(mocks.sync).toHaveBeenCalledWith({ documentId: "d1" });
    await userEvent.click(screen.getByRole("button", { name: "Rimuovi BRD PFM-1" }));
    expect(mocks.remove).toHaveBeenCalledWith({ documentId: "d1" });
  });
});
