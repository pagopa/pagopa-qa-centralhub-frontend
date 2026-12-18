import { render, screen } from "@testing-library/react";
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
    id: "s2", code: "Vuoto", name: "Senza feature", area: "Touchpoint", repo_folder: null, owner_team: null,
    next_feature_number: 1, created_at: "", updated_at: "", feature_count: 0, status_counts: {}, running_count: 0, jira_qa_epic_key: null, jira_component: null, deletable: true,
  },
];

const TEST_OBJECTS = [
  { id: "t1", name: "POS", scope_count: 1 },
  { id: null, name: "Fondo rischi", scope_count: 0 },
];

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  createEpic: vi.fn(),
  epicQuery: vi.fn(),
  epic: {} as Record<string, unknown>,
  updateError: null as unknown,
  createObject: vi.fn(),
  scopes: undefined as TlScope[] | undefined,
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlScopes: () => ({ data: mocks.scopes ?? SCOPES, isLoading: false }),
  useCreateTlTestObject: () => ({ mutate: mocks.createObject, isPending: false, error: null }),
  useTlTestObjects: () => ({ data: TEST_OBJECTS, isLoading: false }),
  useCreateTlScope: () => ({ mutate: mocks.create, reset: vi.fn(), isPending: false, error: null }),
  useUpdateTlScope: () => ({ mutate: mocks.update, reset: vi.fn(), isPending: false, error: mocks.updateError }),
  useCreateTlScopeEpic: () => ({ mutateAsync: mocks.createEpic, isPending: false }),
  useTlJiraEpic: (key: string | null) => {
    mocks.epicQuery(key);
    return key ? { isFetching: false, isError: false, error: null, ...mocks.epic } : { isFetching: false, isError: false };
  },
}));

beforeEach(() => {
  mocks.create.mockReset();
  mocks.update.mockReset();
  mocks.createEpic.mockReset();
  mocks.epicQuery.mockReset();
  mocks.epic = {
    data: { role: "qa_epic", key: "PQ-495", summary: "[QA Epic] Fondo rischi", url: "https://jira.test/browse/PQ-495", verified: true },
  };
  mocks.updateError = null;
  mocks.createObject.mockReset();
  mocks.scopes = undefined;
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
    await userEvent.selectOptions(screen.getByLabelText("Area"), "Core");
    await userEvent.type(screen.getByLabelText("Epic QA"), "PQ-10");
    await userEvent.type(screen.getByLabelText("Componente Jira"), "PAGAMENTI");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        code: "Pag", area: "Core", owner_team: null, jira_qa_epic_key: "PQ-10", jira_component: "PAGAMENTI",
      }),
      expect.anything(),
    );
    expect(screen.queryByRole("button", { name: "Crea Epic QA" })).toBeNull(); // ambito non ancora salvato
  });

  it("turns a pasted Jira link into the key and shows the epic when leaving the field", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    const field = screen.getByLabelText("Epic QA");
    await userEvent.type(field, "https://pagopa.atlassian.net/browse/PQ-495");
    expect(mocks.epicQuery).not.toHaveBeenCalledWith("PQ-495");
    await userEvent.tab();
    expect(field).toHaveValue("PQ-495");
    expect(mocks.epicQuery).toHaveBeenLastCalledWith("PQ-495");
    expect(screen.getByRole("link", { name: /PQ-495/ })).toHaveAttribute("href", "https://jira.test/browse/PQ-495");
    expect(screen.getByText("[QA Epic] Fondo rischi")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s1", jira_qa_epic_key: "PQ-495" }),
      expect.anything(),
    );
  });

  it("says when what was typed is not a key or a link", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    const field = screen.getByLabelText("Epic QA");
    await userEvent.type(field, "PQ-832 [[QA Epic] Gestione Evoluta Commissioni GEC");
    await userEvent.tab();
    expect(field).toHaveAccessibleDescription(
      "Scrivi la chiave dell'Epic (es. PQ-495) o incolla il suo link Jira.",
    );
  });

  it("says when the epic is not found on Jira", async () => {
    mocks.epic = {
      isError: true,
      error: new ApiError(422, { detail: { code: "jira_issue_not_found", message: "L'issue Jira PQ-404 non esiste" } }),
    };
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito FdR3" }));
    await userEvent.type(screen.getByLabelText("Epic QA"), "pq-404");
    await userEvent.tab();
    expect(screen.getByLabelText("Epic QA")).toHaveAccessibleDescription("L'issue Jira PQ-404 non esiste");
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

  it("requires an area among Core and Touchpoint", async () => {
    render(
      <ScopeManagerDialog open onOpenChange={() => {}} initialEditScope={{ ...SCOPES[1], area: null }} />,
    );
    const area = screen.getByLabelText("Area");
    expect(Array.from(area.querySelectorAll("option")).map((o) => o.textContent)).toEqual([
      "Scegli un'area…", "Core", "Touchpoint",
    ]);
    expect(screen.getByRole("button", { name: "Salva" })).toBeDisabled();
    await userEvent.selectOptions(area, "Core");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ area: "Core" }), expect.anything());
  });

  it("shows a team owner equal to the area as empty and sends a different one", async () => {
    render(
      <ScopeManagerDialog open onOpenChange={() => {}} initialEditScope={{ ...SCOPES[1], owner_team: "Touchpoint" }} />,
    );
    const team = screen.getByLabelText("Team owner");
    expect(team).toHaveValue("");
    expect(screen.getByText(/solo se il team non coincide con l'area/)).toBeInTheDocument();
    await userEvent.type(team, "Team Pagamenti");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ owner_team: "Team Pagamenti" }),
      expect.anything(),
    );
  });

  it("shows why the backend refused the form instead of a generic message", () => {
    mocks.updateError = new ApiError(422, {
      detail: [{ loc: ["body", "area"], msg: "Value error, Area non valida: scegli tra Core e Touchpoint" }],
    });
    render(<ScopeManagerDialog open onOpenChange={() => {}} initialEditScope={SCOPES[1]} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Area non valida: scegli tra Core e Touchpoint");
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

  it("offers only traceability objects, plus creating a new one", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    const select = screen.getByLabelText("Oggetto di tracciabilità");
    const options = Array.from(select.querySelectorAll("option")).map((o) => o.textContent);
    // "Fondo rischi" is only a name from the results (no id): not offered
    expect(options).toEqual([
      "Nessuno: gli scenari non contano in Tracciabilità",
      "POS",
      "+ Nuovo oggetto di tracciabilità…",
    ]);
    expect(screen.getByText(/Più ambiti possono contare per lo stesso oggetto/)).toBeInTheDocument();
  });

  it("sends the chosen object on save", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.selectOptions(screen.getByLabelText("Oggetto di tracciabilità"), "POS");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "s2", test_object: "POS" }),
      expect.anything(),
    );
  });

  it("says which other scopes count for the object and links to it", () => {
    mocks.scopes = [
      { ...SCOPES[0], test_object_id: "t1", test_object: "POS" },
      { ...SCOPES[1], test_object_id: "t1", test_object: "POS" },
    ];
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], test_object_id: "t1", test_object: "POS" }}
      />,
    );
    expect(screen.getByText(/Vi contano anche: Fondo rischi/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Apri in Tracciabilità" })).toHaveAttribute(
      "href",
      "/test-lifecycle/tracciabilita/t1",
    );
  });

  it("creates a new object inline and selects it", async () => {
    mocks.createObject.mockImplementation((_data, opts) =>
      opts.onSuccess({ id: "t5", name: "ODP", scope_count: 0 }),
    );
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    await userEvent.selectOptions(screen.getByLabelText("Oggetto di tracciabilità"), "__new__");
    await userEvent.type(screen.getByLabelText("Nome del nuovo oggetto di tracciabilità"), "ODP");
    await userEvent.click(screen.getByRole("button", { name: "Crea" }));
    expect(mocks.createObject).toHaveBeenCalledWith({ name: "ODP" }, expect.anything());
    expect(screen.getByLabelText("Oggetto di tracciabilità")).toHaveValue("ODP");
  });

  it("shows the current object and clears it with null", async () => {
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], test_object_id: "t1", test_object: "POS" }}
      />,
    );
    const select = screen.getByLabelText("Oggetto di tracciabilità");
    expect(select).toHaveValue("POS");
    await userEvent.selectOptions(select, "");
    await userEvent.click(screen.getByRole("button", { name: "Salva" }));
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ test_object: null }),
      expect.anything(),
    );
  });

  it("keeps a linked object that is not among the candidates anymore", () => {
    render(
      <ScopeManagerDialog
        open
        onOpenChange={() => {}}
        initialEditScope={{ ...SCOPES[1], test_object_id: "t9", test_object: "Vecchio" }}
      />,
    );
    expect(screen.getByLabelText("Oggetto di tracciabilità")).toHaveValue("Vecchio");
  });

  it("explains that the root folder includes its subfolders", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    expect(screen.getByLabelText("Cartella radice sul repository")).toBeInTheDocument();
    expect(screen.getByText(/Comprende le sottocartelle/)).toBeInTheDocument();
  });

  it("does not render prefix, initiative or reference environment fields", async () => {
    render(<ScopeManagerDialog open onOpenChange={() => {}} />);
    await userEvent.click(screen.getByRole("button", { name: "Modifica ambito Vuoto" }));
    expect(screen.queryByLabelText("Prefisso requisiti")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Iniziativa di tracciabilità")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Ambiente di riferimento")).not.toBeInTheDocument();
  });
});
