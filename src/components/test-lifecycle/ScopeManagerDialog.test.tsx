import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import type { TlScope } from "@/types/test-lifecycle";
import { ScopeManagerDialog } from "./ScopeManagerDialog";

const SCOPES: TlScope[] = [
  {
    id: "s1", code: "FdR3", name: "Fondo rischi", area: "Core", repo_folder: null, owner_team: null,
    next_feature_number: 3, created_at: "", updated_at: "", feature_count: 2, status_counts: {}, running_count: 0, jira_qa_epic_key: null, jira_component: null, deletable: false,
  },
  {
    id: "s2", code: "Vuoto", name: "Senza feature", area: null, repo_folder: null, owner_team: null,
    next_feature_number: 1, created_at: "", updated_at: "", feature_count: 0, status_counts: {}, running_count: 0, jira_qa_epic_key: null, jira_component: null, deletable: true,
  },
];

const INITIATIVE: TlScope = {
  id: "s9", code: "POS", name: "POS", area: null, repo_folder: null, owner_team: null,
  next_feature_number: 1, created_at: "", updated_at: "", feature_count: 0, status_counts: {}, running_count: 0, jira_qa_epic_key: null, jira_component: null, deletable: true,
  requirement_prefix: "PFM-1",
};

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  createEpic: vi.fn(),
  epicsQuery: vi.fn(),
  updateError: null as unknown,
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlScopes: () => ({ data: [...SCOPES, INITIATIVE], isLoading: false }),
  useCreateTlScope: () => ({ mutate: mocks.create, reset: vi.fn(), isPending: false, error: null }),
  useUpdateTlScope: () => ({ mutate: mocks.update, reset: vi.fn(), isPending: false, error: mocks.updateError }),
  useCreateTlScopeEpic: () => ({ mutateAsync: mocks.createEpic, isPending: false }),
  useTlJiraEpics: (q: string, enabled: boolean) => {
    mocks.epicsQuery(q, enabled);
    return {
      data: enabled ? [{ role: "qa_epic", key: "PQ-495", summary: "[QA Epic] Fondo rischi", verified: true }] : undefined,
      isFetching: false,
      isError: false,
    };
  },
}));

beforeEach(() => {
  mocks.create.mockReset();
  mocks.update.mockReset();
  mocks.createEpic.mockReset();
  mocks.epicsQuery.mockReset();
  mocks.updateError = null;
});

describe("ScopeManagerDialog", () => {
  it("keeps the code editable even when the scope has features, and says what it does", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    expect(screen.getByLabelText("Codice")).toBeEnabled();
    expect(screen.getByText(/cambiano anche codici e tag delle feature/i)).toBeInTheDocument();
  });

  it("sends the new code of a scope that has features", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    const code = screen.getByLabelText("Codice");
    await userEvent.clear(code);
    await userEvent.type(code, "WISP");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1", code: "WISP" }),
      expect.anything(),
    );
  });

  it("lists the features that block a code change and stays open", async () => {
    mocks.updateError = new ApiError(409, {
      detail: {
        code: "scope_code_blocked",
        message: "Il codice non si può cambiare",
        blocked: [
          { feature_id: "f1", code: "FEAT_001_FdR3", reasons: ["Il file è già su main con i codici e i tag dell'hub"] },
          { feature_id: "f2", code: "FEAT_002_FdR3", reasons: ["Ha una PR aperta"] },
        ],
      },
    });
    render(<ScopeManagerDialog open onOpenChange={() => {}} initialEditScope={SCOPES[0]} />);
    const list = screen.getByRole("list", { name: "Feature che impediscono la modifica" });
    expect(list).toHaveTextContent("FEAT_001_FdR3");
    expect(list).toHaveTextContent("Il file è già su main");
    expect(list).toHaveTextContent("FEAT_002_FdR3");
    expect(screen.getByLabelText("Codice")).toBeInTheDocument();
  });

  it("keeps the code editable for a scope without features", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    expect(screen.getByLabelText("Codice")).toBeEnabled();
  });

  it("sends the Jira epic and component when creating a scope", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Nuovo ambito" }));
    await userEvent.type(screen.getByLabelText("Codice"), "Pag");
    await userEvent.type(screen.getByLabelText("Nome"), "Pagamenti");
    await userEvent.type(screen.getByLabelText("Epic QA"), "PQ-10");
    await userEvent.type(screen.getByLabelText("Componente Jira"), "PAGAMENTI");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ code: "Pag", jira_qa_epic_key: "PQ-10", jira_component: "PAGAMENTI" }),
      expect.anything(),
    );
    expect(screen.queryByRole("button", { name: "Crea Epic QA" })).toBeNull(); // ambito non ancora salvato
  });

  it("picks an existing epic from the search and saves its key", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    await userEvent.type(screen.getByLabelText("Epic QA"), "Fondo");
    await waitFor(() => expect(mocks.epicsQuery).toHaveBeenCalledWith("Fondo", true));
    await userEvent.click(await screen.findByRole("option", { name: /PQ-495/ }));
    expect(screen.getByLabelText("Epic QA")).toHaveValue("PQ-495");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1", jira_qa_epic_key: "PQ-495" }),
      expect.anything(),
    );
  });

  it("creates the QA epic on Jira and fills the field", async () => {
    mocks.createEpic.mockResolvedValue({ ...SCOPES[0], jira_qa_epic_key: "PQ-9001" });
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    await userEvent.click(screen.getByRole("button", { name: "Crea Epic QA" }));
    expect(mocks.createEpic).toHaveBeenCalledWith({ scopeId: "s1" });
    expect(screen.getByLabelText("Epic QA")).toHaveValue("PQ-9001");
    expect(screen.getByText("Epic PQ-9001 creata su Jira")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Crea Epic QA" })).toBeNull();
  });

  it("shows the not-an-epic error next to the field", async () => {
    mocks.updateError = new ApiError(422, {
      detail: { code: "jira_not_an_epic", message: "PQ-12 non è un'Epic" },
    });
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    expect(screen.getByLabelText("Epic QA")).toHaveAccessibleDescription("PQ-12 non è un'Epic");
  });

  it("lists a delete icon per scope and reports the chosen scope", async () => {
    const onDeleteScope = vi.fn();
    render(<ScopeManagerDialog open onOpenChange={() => {}} onDeleteScope={onDeleteScope} />);
    await userEvent.click(screen.getByRole("button", { name: "Elimina ambito Vuoto" }));
    expect(onDeleteScope).toHaveBeenCalledWith(expect.objectContaining({ id: "s2" }));
  });

  it("disables the delete icon of a non deletable scope", () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} onDeleteScope={vi.fn()} />);
    const blocked = screen.getByRole("button", { name: "Elimina ambito FdR3" });
    expect(blocked).toBeDisabled();
    expect(blocked).toHaveAttribute("title", expect.stringContaining("non eliminabile"));
    expect(screen.getByRole("button", { name: "Elimina ambito Vuoto" })).toBeEnabled();
  });

  it("opens directly in edit mode for the initial scope", () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} initialEditScope={SCOPES[1]} />);
    expect(screen.getByText("Modifica ambito Vuoto")).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Senza feature");
  });

  it("blocks saving a requirement prefix with a wrong format", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.type(screen.getByLabelText("Prefisso requisiti"), "PFM");
    expect(screen.getByText("Formato non valido (es. PFM-1)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salva" })).toBeDisabled();
  });

  it("sends the requirement prefix and the reference environment", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.type(screen.getByLabelText("Prefisso requisiti"), "PFM-1");
    await userEvent.selectOptions(screen.getByLabelText("Ambiente di riferimento"), "PROD");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s2", requirement_prefix: "PFM-1", reference_env: "PROD" }),
      expect.anything(),
    );
  });

  it("clears the prefix and goes back to the automatic environment", async () => {
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], requirement_prefix: "PFM-1", reference_env: "UAT" }}
      />,
    );
    expect(screen.getByLabelText("Prefisso requisiti")).toHaveValue("PFM-1");
    await userEvent.clear(screen.getByLabelText("Prefisso requisiti"));
    await userEvent.selectOptions(screen.getByLabelText("Ambiente di riferimento"), "");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ requirement_prefix: null, reference_env: null }),
      expect.anything(),
    );
  });

  it("shows the message of a prefix that cannot change", async () => {
    mocks.updateError = new ApiError(409, {
      detail: {
        code: "scope_prefix_frozen",
        message: "Il prefisso non si può cambiare: l'ambito ha già dei requisiti",
      },
    });
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], requirement_prefix: "PFM-1" }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("l'ambito ha già dei requisiti");
  });

  it("offers only initiatives as the traceability target and not the scope itself", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    const select = screen.getByLabelText("Iniziativa di tracciabilità");
    const options = Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    expect(options).toEqual(["Nessuna", "POS (PFM-1)"]);
  });

  it("links a scope to an initiative and sends no prefix of its own", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.selectOptions(screen.getByLabelText("Iniziativa di tracciabilità"), "s9");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s2", requirement_scope_id: "s9", requirement_prefix: null }),
      expect.anything(),
    );
  });

  it("shows the current link and clears it", async () => {
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], requirement_scope_id: "s9" }}
      />,
    );
    const select = screen.getByLabelText("Iniziativa di tracciabilità");
    expect(select).toHaveValue("s9");
    await userEvent.selectOptions(select, "");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ requirement_scope_id: null }),
      expect.anything(),
    );
  });

  it("cannot point to an initiative while the scope has a prefix of its own", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.type(screen.getByLabelText("Prefisso requisiti"), "PFM-2");
    expect(screen.getByLabelText("Iniziativa di tracciabilità")).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ requirement_prefix: "PFM-2", requirement_scope_id: null }),
      expect.anything(),
    );
  });

  it("does not offer a prefix to a scope that points to an initiative", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.selectOptions(screen.getByLabelText("Iniziativa di tracciabilità"), "s9");
    expect(screen.getByLabelText("Prefisso requisiti")).toBeDisabled();
  });
});

