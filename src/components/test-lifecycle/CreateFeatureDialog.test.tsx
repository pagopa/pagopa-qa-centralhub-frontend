import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { CreateFeatureDialog } from "./CreateFeatureDialog";

const mocks = vi.hoisted(() => ({
  mutate: vi.fn(),
  preview: vi.fn(),
  importMutate: vi.fn(),
  refetchFree: vi.fn(),
  free: { free: [] as number[], next: 1 },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: { user: { email: "carla@x.it" } }, status: "authenticated" }),
}));
vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlScopes: () => ({
    data: [
      { id: "s1", code: "FdR3", name: "Fondo rischi", repo_folder: "features/fdr3" },
      { id: "s2", code: "POS", name: "POS", repo_folder: "src/e2e/pos" },
    ],
  }),
  useCreateTlFeature: () => ({ mutate: mocks.mutate, isPending: false, isError: false, error: null }),
  useTlImportPreview: () => ({ mutateAsync: mocks.preview, isPending: false }),
  useTlFreeFeatureNumbers: (scopeId: string | undefined) => ({
    data: scopeId ? mocks.free : undefined,
    isLoading: false,
    refetch: mocks.refetchFree,
  }),
  useCreateTlFeatureFromFile: () => ({
    mutate: mocks.importMutate,
    isPending: false,
    isError: false,
    error: null,
  }),
}));
vi.mock("@/hooks/useUsers", () => ({
  useUsers: () => ({
    data: {
      items: [
        { id: "u1", email: "anna@x.it", name: "Anna Rossi", is_active: true },
        { id: "u3", email: "carla@x.it", name: "Carla Ex", is_active: false },
      ],
    },
  }),
}));

describe("CreateFeatureDialog", () => {
  beforeEach(() => {
    mocks.free = { free: [], next: 1 };
    mocks.refetchFree.mockReset();
    mocks.mutate.mockReset();
    mocks.importMutate.mockReset();
    mocks.preview.mockReset();
  });

  it("offers only active users as design owner and never preselects an inactive one", () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} />);
    const owner = screen.getByLabelText("Owner design");
    expect(within(owner).getAllByRole("option").map((o) => o.textContent)).toEqual(["Nessuno", "Anna Rossi"]);
    expect(owner).toHaveValue("");
  });

  it("preselects the test type implied by the scope folder", () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s2" />);
    expect(screen.getByLabelText("Test type")).toHaveValue("e2e");
  });

  it("leaves the test type empty when the folder does not imply one", () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    expect(screen.getByLabelText("Test type")).toHaveValue("");
  });

  it("labels the scopes by name first, with the code in brackets", () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} />);
    const options = within(screen.getByLabelText("Ambito")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(["Seleziona un ambito…", "Fondo rischi (FdR3)", "POS (POS)"]);
  });

  it("offers the three test types", () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} />);
    const options = within(screen.getByLabelText("Test type")).getAllByRole("option");
    expect(options.map((o) => o.getAttribute("value"))).toEqual(["", "integration", "e2e", "api"]);
  });

  it("sends the chosen test type with the new feature", async () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Pagamento");
    await userEvent.selectOptions(screen.getByLabelText("Test type"), "api");
    await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
    expect(mocks.mutate).toHaveBeenCalledWith(
      expect.objectContaining({ scope_id: "s1", title: "Pagamento", test_type: "api" }),
      expect.anything(),
    );
  });

  it("does not ask for a number when the scope has no free numbers", async () => {
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    expect(screen.queryByLabelText("Numero feature")).not.toBeInTheDocument();
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Pagamento");
    await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
    expect(mocks.mutate).toHaveBeenCalledWith(expect.objectContaining({ number: null }), expect.anything());
  });

  it("asks whether to reuse a free feature number or go on in sequence", async () => {
    mocks.free = { free: [2, 5], next: 7 };
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    const choice = screen.getByLabelText("Numero feature");
    expect(within(choice).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Scegli…",
      "Riusa il numero libero 002",
      "Riusa il numero libero 005",
      "Prosegui in sequenza (007)",
    ]);
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Pagamento");
    const create = screen.getByRole("button", { name: "Crea feature" });
    expect(create).toBeDisabled();
    await userEvent.selectOptions(choice, "2");
    await userEvent.click(create);
    expect(mocks.mutate).toHaveBeenLastCalledWith(expect.objectContaining({ number: 2 }), expect.anything());
    await userEvent.selectOptions(choice, "7");
    await userEvent.click(create);
    expect(mocks.mutate).toHaveBeenLastCalledWith(expect.objectContaining({ number: 7 }), expect.anything());
  });

  it("asks again when the chosen feature number was taken meanwhile", async () => {
    mocks.free = { free: [2], next: 4 };
    mocks.mutate.mockImplementation((_data, opts) =>
      opts.onError(new ApiError(409, { detail: { code: "number_not_free", message: "x" } })),
    );
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Pagamento");
    await userEvent.selectOptions(screen.getByLabelText("Numero feature"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
    expect(mocks.refetchFree).toHaveBeenCalled();
    expect(screen.getByLabelText("Numero feature")).toHaveValue("");
  });

  it("sends the implied test type and no test type when none applies", async () => {
    const { unmount } = render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s2" />);
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Cassa");
    await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
    expect(mocks.mutate).toHaveBeenLastCalledWith(expect.objectContaining({ test_type: "e2e" }), expect.anything());
    unmount();
    render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
    await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Altro");
    await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
    expect(mocks.mutate).toHaveBeenLastCalledWith(expect.objectContaining({ test_type: null }), expect.anything());
  });

  describe("from a feature file", () => {
    const PREVIEW = {
      title: "Recupero",
      test_type: "api",
      scenarios: ["S1", "S2"],
      ignored_tags: ["foo"],
      has_header: false,
      source_path: null,
      existing_feature: null,
    };
    const featureFile = (name = "a.feature", text = "Funzionalità: Recupero") =>
      new File([text], name, { type: "text/plain" });

    async function uploadFile(file = featureFile()) {
      await userEvent.click(screen.getByLabelText("Da file"));
      await userEvent.upload(screen.getByLabelText("Feature file"), file);
    }

    it("keeps today's empty creation as default", async () => {
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      expect(screen.getByLabelText("Vuota")).toBeChecked();
      await userEvent.type(screen.getByPlaceholderText("Titolo della feature"), "Pagamento");
      await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
      expect(mocks.mutate).toHaveBeenCalled();
      expect(mocks.importMutate).not.toHaveBeenCalled();
    });

    it("previews an uploaded file and prefills title and test type", async () => {
      mocks.preview.mockResolvedValue(PREVIEW);
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await uploadFile();
      expect(mocks.preview).toHaveBeenCalledWith({
        source: "upload",
        filename: "a.feature",
        content: "Funzionalità: Recupero",
        scope_id: "s1",
      });
      expect(await screen.findByText("2 scenari")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Titolo della feature")).toHaveValue("Recupero");
      expect(screen.getByLabelText("Test type")).toHaveValue("api");
      expect(screen.getByText("Tag non importati: @foo")).toBeInTheDocument();
      expect(
        screen.getByText("Il file non ha l'intestazione dell'hub: i tag verranno assegnati all'importazione."),
      ).toBeInTheDocument();
    });

    it("creates from file with the edited title and the path", async () => {
      mocks.preview.mockResolvedValue(PREVIEW);
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await uploadFile();
      await screen.findByText("2 scenari");
      const title = screen.getByPlaceholderText("Titolo della feature");
      await userEvent.clear(title);
      await userEvent.type(title, "Nuovo");
      expect(screen.getByLabelText("Percorso sul repository")).toHaveAttribute(
        "placeholder",
        "features/fdr3/<CODICE>_<Titolo>.feature",
      );
      await userEvent.type(screen.getByLabelText("Percorso sul repository"), "src/x/a.feature");
      await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
      expect(mocks.importMutate).toHaveBeenCalledWith(
        expect.objectContaining({
          source: "upload",
          filename: "a.feature",
          content: "Funzionalità: Recupero",
          scope_id: "s1",
          title: "Nuovo",
          test_type: "api",
          target_path: "src/x/a.feature",
        }),
        expect.anything(),
      );
    });

    it("rejects a non .feature file and a file over 1 MB", async () => {
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      const user = userEvent.setup({ applyAccept: false }); // a browser lets "All files" through
      await user.click(screen.getByLabelText("Da file"));
      const input = screen.getByLabelText("Feature file");
      await user.upload(input, featureFile("a.txt"));
      expect(await screen.findByText("Serve un file .feature.")).toBeInTheDocument();
      await user.upload(input, featureFile("big.feature", "a".repeat(1_048_577)));
      expect(await screen.findByText("Il file supera 1 MB.")).toBeInTheDocument();
      expect(mocks.preview).not.toHaveBeenCalled();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();
    });

    it("blocks a file that is already in the hub", async () => {
      mocks.preview.mockResolvedValue({
        ...PREVIEW,
        has_header: true,
        existing_feature: { id: "f9", code: "FdR3_009" },
      });
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await uploadFile();
      const link = await screen.findByRole("link", { name: "FdR3_009" });
      expect(link).toHaveAttribute("href", "/test-lifecycle/f9");
      expect(screen.getByText(/Questo file è già la feature/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();
    });

    it("discards the preview when the source or the link changes", async () => {
      mocks.preview.mockResolvedValue({ ...PREVIEW, source_path: "src/a.feature" });
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await uploadFile();
      await screen.findByText("2 scenari");
      await userEvent.click(screen.getByLabelText("Da Git"));
      expect(screen.queryByText("2 scenari")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();
      const link = screen.getByLabelText("Link al feature file su GitHub");
      await userEvent.type(link, "https://github.com/o/r/blob/main/src/a.feature");
      await userEvent.click(screen.getByRole("button", { name: "Leggi" }));
      await screen.findByText("2 scenari");
      await userEvent.type(link, "x");
      expect(screen.queryByText("2 scenari")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();
    });

    it("prefills the path from a Git link and sends it only when changed", async () => {
      mocks.preview.mockResolvedValue({ ...PREVIEW, source_path: "src/a.feature" });
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await userEvent.click(screen.getByLabelText("Da Git"));
      await userEvent.type(
        screen.getByLabelText("Link al feature file su GitHub"),
        "https://github.com/o/r/blob/main/src/a.feature",
      );
      await userEvent.click(screen.getByRole("button", { name: "Leggi" }));
      expect(mocks.preview).toHaveBeenCalledWith({
        source: "git",
        url: "https://github.com/o/r/blob/main/src/a.feature",
        scope_id: "s1",
      });
      await screen.findByText("2 scenari");
      expect(screen.getByLabelText("Percorso sul repository")).toHaveValue("src/a.feature");
      await userEvent.click(screen.getByRole("button", { name: "Crea feature" }));
      expect(mocks.importMutate).toHaveBeenCalledWith(
        expect.objectContaining({ source: "git", target_path: null }),
        expect.anything(),
      );
    });

    it("ignores a preview that arrives after the link or the origin changed", async () => {
      let resolve: (v: unknown) => void = () => {};
      mocks.preview.mockImplementation(() => new Promise((r) => { resolve = r; }));
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await userEvent.click(screen.getByLabelText("Da Git"));
      const link = screen.getByLabelText("Link al feature file su GitHub");
      await userEvent.type(link, "https://github.com/o/r/blob/main/a.feature");
      await userEvent.click(screen.getByRole("button", { name: "Leggi" }));
      await userEvent.type(link, "x");
      await act(async () => resolve({ ...PREVIEW, source_path: "a.feature" }));
      expect(screen.queryByText("2 scenari")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();

      await userEvent.click(screen.getByRole("button", { name: "Leggi" }));
      await userEvent.click(screen.getByLabelText("Da file"));
      await act(async () => resolve(PREVIEW));
      expect(screen.queryByText("2 scenari")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Crea feature" })).toBeDisabled();
    });

    it("rejects a file that is not UTF-8", async () => {
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await userEvent.click(screen.getByLabelText("Da file"));
      const latin1 = new File([new Uint8Array([0x46, 0x75, 0x6e, 0xe8, 0x0a])], "a.feature");
      await userEvent.upload(screen.getByLabelText("Feature file"), latin1);
      expect(await screen.findByText("Il file non è in UTF-8.")).toBeInTheDocument();
      expect(mocks.preview).not.toHaveBeenCalled();
    });

    it("shows the message of a request the backend refused as invalid", async () => {
      mocks.preview.mockRejectedValue(
        new ApiError(422, { detail: [{ loc: ["body"], msg: "Value error, Serve un file .feature", type: "value_error" }] }),
      );
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      await uploadFile();
      expect(await screen.findByText("Serve un file .feature")).toBeInTheDocument();
    });

    it("reads the same file again when it is picked a second time", async () => {
      mocks.preview.mockRejectedValueOnce(new ApiError(503, {})).mockResolvedValueOnce(PREVIEW);
      render(<CreateFeatureDialog open onOpenChange={() => {}} defaultScopeId="s1" />);
      const file = featureFile();
      await uploadFile(file);
      expect(await screen.findByText("Il file non è leggibile.")).toBeInTheDocument();
      await userEvent.upload(screen.getByLabelText("Feature file"), file);
      expect(await screen.findByText("2 scenari")).toBeInTheDocument();
      expect(mocks.preview).toHaveBeenCalledTimes(2);
    });
  });
});
