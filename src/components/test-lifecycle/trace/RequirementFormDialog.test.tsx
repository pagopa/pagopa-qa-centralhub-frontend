import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirement } from "./fixtures";
import { RequirementFormDialog } from "./RequirementFormDialog";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  links: vi.fn(),
  waive: vi.fn(),
  ack: vi.fn(),
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useCreateTlRequirement: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdateTlRequirement: () => ({ mutateAsync: mocks.update, isPending: false }),
  useDeleteTlRequirement: () => ({ mutateAsync: mocks.remove, isPending: false }),
  useSetTlRequirementLinks: () => ({ mutateAsync: mocks.links, isPending: false }),
  useWaiveTlRequirement: () => ({ mutateAsync: mocks.waive, isPending: false }),
  useAckTlRequirement: () => ({ mutateAsync: mocks.ack, isPending: false }),
}));

const BRDS = [requirement({ id: "b1", code: "PFM-1_BRD_01" }), requirement({ id: "b2", code: "PFM-1_BRD_02" })];

beforeEach(() => Object.values(mocks).forEach((m) => m.mockReset()));

/** The dialog moves the focus into itself shortly after opening: wait for it before typing. */
const focusSettled = () => waitFor(() => expect(document.activeElement).not.toBe(document.body));

const base = { testObjectId: "t1", prefix: "PFM-1", brds: BRDS, open: true, onClose: () => {} };

describe("RequirementFormDialog (new requirement)", () => {
  it("prefills the code with the suggested initiative and shows the initiative of the code", async () => {
    render(<RequirementFormDialog {...base} />);
    await focusSettled();
    expect(screen.getByLabelText("Codice")).toHaveValue("PFM-1_BRD_");
    expect(screen.getByText("Iniziativa: PFM-1")).toBeInTheDocument();
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "PFM-2_BRD_01");
    expect(screen.getByText("Iniziativa: PFM-2")).toBeInTheDocument();
  });

  it("accepts a code of another initiative of the same test object", async () => {
    mocks.create.mockResolvedValue({});
    render(<RequirementFormDialog {...base} />);
    await focusSettled();
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "PFM-2_BRD_01");
    await userEvent.type(screen.getByLabelText("Titolo"), "Altra iniziativa");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.create).toHaveBeenCalledWith({
      testObjectId: "t1",
      data: expect.objectContaining({ code: "PFM-2_BRD_01" }),
    });
  });

  it("refuses a code that does not follow the standard format", async () => {
    render(<RequirementFormDialog {...base} />);
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "BRD_01");
    expect(screen.getByText("Formato: <INIZIATIVA>_BRD_NN, ad esempio PFM-1_BRD_01")).toBeInTheDocument();
    expect(screen.queryByText(/^Iniziativa:/)).toBeNull();
    expect(screen.getByRole("button", { name: "Salva" })).toBeDisabled();
  });

  it("refuses an SRS code in a BRD", async () => {
    render(<RequirementFormDialog {...base} />);
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "PFM-1_SRS_01");
    expect(screen.getByText("Formato: <INIZIATIVA>_BRD_NN, ad esempio PFM-1_BRD_01")).toBeInTheDocument();
  });

  it("starts with an empty code and an example when no initiative is known yet", () => {
    render(<RequirementFormDialog {...base} prefix="" />);
    expect(screen.getByLabelText("Codice")).toHaveValue("");
    expect(screen.getByLabelText("Codice")).toHaveAttribute("placeholder", "PFM-1_BRD_01");
  });

  it("creates a manual requirement", async () => {
    mocks.create.mockResolvedValue({});
    const onClose = vi.fn();
    render(<RequirementFormDialog {...base} onClose={onClose} />);
    await focusSettled();
    await userEvent.type(screen.getByLabelText("Codice"), "07");
    await userEvent.type(screen.getByLabelText("Titolo"), "Storno");
    await userEvent.selectOptions(screen.getByLabelText("Importanza"), "could");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.create).toHaveBeenCalledWith({
      testObjectId: "t1",
      data: expect.objectContaining({
        kind: "brd", code: "PFM-1_BRD_07", title: "Storno", importance: "could",
      }),
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("changes the kind part of the code when an SRS is chosen", async () => {
    render(<RequirementFormDialog {...base} />);
    await focusSettled();
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "PFM-2_BRD_05");
    await userEvent.selectOptions(screen.getByLabelText("Tipo"), "srs");
    expect(code).toHaveValue("PFM-2_SRS_05");
  });

  it("changes the code prefix of the kind when an SRS is chosen", async () => {
    render(<RequirementFormDialog {...base} />);
    await userEvent.selectOptions(screen.getByLabelText("Tipo"), "srs");
    expect(screen.getByLabelText("Codice")).toHaveValue("PFM-1_SRS_");
    expect(screen.getByLabelText("Funzionale / non funzionale")).toBeInTheDocument();
  });
});

describe("RequirementFormDialog (existing requirement)", () => {
  it("edits a manual requirement", async () => {
    mocks.update.mockResolvedValue({});
    render(
      <RequirementFormDialog {...base} requirement={requirement({ origin: "manual", doc_state: null })} />,
    );
    await focusSettled();
    const title = screen.getByLabelText("Titolo");
    await userEvent.clear(title);
    await userEvent.type(title, "Nuovo titolo");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith({
      id: "r1",
      data: expect.objectContaining({ title: "Nuovo titolo" }),
    });
  });

  it("restricts a requirement that comes from the document", () => {
    render(<RequirementFormDialog {...base} requirement={requirement()} />);
    expect(screen.queryByLabelText("Titolo")).toBeNull();
    expect(screen.getByText(/viene dal documento/i)).toBeInTheDocument();
  });

  it("waives a requirement with a reason", async () => {
    mocks.waive.mockResolvedValue({});
    render(<RequirementFormDialog {...base} requirement={requirement()} />);
    await userEvent.click(screen.getByLabelText("Escludi dalla copertura"));
    await userEvent.type(screen.getByLabelText("Motivo"), "Non testabile con BDD");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.waive).toHaveBeenCalledWith({ id: "r1", testable: false, reason: "Non testabile con BDD" });
  });

  it("links an SRS to the chosen BRDs", async () => {
    mocks.links.mockResolvedValue({});
    render(
      <RequirementFormDialog
        {...base}
        requirement={requirement({ id: "s9", kind: "srs", code: "PFM-1_SRS_09", brd_ids: ["b1"] })}
      />,
    );
    expect(screen.getByLabelText("PFM-1_BRD_01")).toBeChecked();
    await userEvent.click(screen.getByLabelText("PFM-1_BRD_02"));
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.links).toHaveBeenCalledWith({ id: "s9", ids: ["b1", "b2"] });
  });

  it("acknowledges a change of the document", async () => {
    mocks.ack.mockResolvedValue({});
    render(
      <RequirementFormDialog {...base} requirement={requirement({ doc_state: "changed", review_needed: true })} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Segna come visto" }));
    expect(mocks.ack).toHaveBeenCalledWith({ id: "r1" });
  });

  it("lets the user assign a valid code to a non standard id", async () => {
    mocks.update.mockResolvedValue({});
    render(
      <RequirementFormDialog
        {...base}
        requirement={requirement({ kind: "srs", code: "REQ-17", nonstandard_code: true })}
      />,
    );
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "PFM-1_SRS_17");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith({ id: "r1", data: { code: "PFM-1_SRS_17" } });
  });

  it("deletes a manual requirement", async () => {
    mocks.remove.mockResolvedValue(undefined);
    render(
      <RequirementFormDialog {...base} requirement={requirement({ origin: "manual", doc_state: null })} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Elimina" }));
    expect(mocks.remove).toHaveBeenCalledWith({ id: "r1" });
  });

  it("links a manual SRS to BRDs and can waive it", async () => {
    mocks.update.mockResolvedValue({});
    mocks.links.mockResolvedValue({});
    mocks.waive.mockResolvedValue({});
    render(
      <RequirementFormDialog
        {...base}
        requirement={requirement({ id: "s8", kind: "srs", code: "PFM-1_SRS_08", origin: "manual", doc_state: null })}
      />,
    );
    await userEvent.click(screen.getByLabelText("PFM-1_BRD_02"));
    await userEvent.click(screen.getByLabelText("Escludi dalla copertura"));
    await userEvent.type(screen.getByLabelText("Motivo"), "Non funzionale");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.links).toHaveBeenCalledWith({ id: "s8", ids: ["b2"] });
    expect(mocks.waive).toHaveBeenCalledWith({ id: "s8", testable: false, reason: "Non funzionale" });
    expect(mocks.update).toHaveBeenCalled();
  });

  it("lets the user delete a requirement that left the document", async () => {
    mocks.remove.mockResolvedValue(undefined);
    render(
      <RequirementFormDialog {...base} requirement={requirement({ doc_state: "missing_in_document" })} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Elimina" }));
    expect(mocks.remove).toHaveBeenCalledWith({ id: "r1" });
  });
});
