import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CARD } from "@/components/test-lifecycle/trace/fixtures";
import Page from "./page";

const mocks = vi.hoisted(() => ({
  state: { data: undefined, isLoading: false, isError: false } as {
    data?: unknown[];
    isLoading: boolean;
    isError: boolean;
  },
  create: vi.fn(),
  push: vi.fn(),
  can: true,
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlTraceCards: () => mocks.state,
  useCreateTlTestObject: () => ({ mutate: mocks.create, isPending: false, error: null }),
}));
vi.mock("@/hooks/usePermissions", () => ({ usePermissions: () => ({ can: () => mocks.can }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));

beforeEach(() => {
  mocks.state = { data: [CARD], isLoading: false, isError: false };
  mocks.create.mockReset();
  mocks.push.mockReset();
  mocks.can = true;
});

describe("traceability cards page", () => {
  it("renders one card per test object", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "Tracciabilità requisiti" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /POS fisici/ })).toBeInTheDocument();
  });

  it("explains how to start when no test object has requirements", () => {
    mocks.state = { data: [], isLoading: false, isError: false };
    render(<Page />);
    expect(screen.getByText(/Nessun oggetto di tracciabilità/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Vai a Test Lifecycle" })).toHaveAttribute(
      "href",
      "/test-lifecycle",
    );
  });

  it("shows a loading state and an error state", () => {
    mocks.state = { data: undefined, isLoading: true, isError: false };
    const { rerender } = render(<Page />);
    expect(screen.getByText("Caricamento…")).toBeInTheDocument();
    mocks.state = { data: undefined, isLoading: false, isError: true };
    rerender(<Page />);
    expect(screen.getByRole("alert")).toHaveTextContent("Impossibile caricare la tracciabilità");
  });

  it("creates an empty object and opens it", async () => {
    mocks.create.mockImplementation((_data, opts) => opts.onSuccess({ id: "t7", name: "ODP" }));
    render(<Page />);
    await userEvent.click(screen.getByRole("button", { name: "Nuovo oggetto" }));
    await userEvent.type(screen.getByLabelText("Nome del nuovo oggetto di tracciabilità"), "  ODP ");
    await userEvent.click(screen.getByRole("button", { name: "Crea" }));
    expect(mocks.create).toHaveBeenCalledWith({ name: "ODP" }, expect.anything());
    expect(mocks.push).toHaveBeenCalledWith("/test-lifecycle/tracciabilita/t7");
  });

  it("hides the creation without permission", () => {
    mocks.can = false;
    render(<Page />);
    expect(screen.queryByRole("button", { name: "Nuovo oggetto" })).toBeNull();
  });
});
