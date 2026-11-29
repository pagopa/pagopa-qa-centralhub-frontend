import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CARD } from "@/components/test-lifecycle/trace/fixtures";
import Page from "./page";

const mocks = vi.hoisted(() => ({
  state: { data: undefined, isLoading: false, isError: false } as {
    data?: unknown[];
    isLoading: boolean;
    isError: boolean;
  },
}));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlTraceCards: () => mocks.state,
}));

beforeEach(() => {
  mocks.state = { data: [CARD], isLoading: false, isError: false };
});

describe("traceability cards page", () => {
  it("renders a card per initiative", () => {
    render(<Page />);
    expect(screen.getByRole("heading", { name: "Tracciabilità requisiti" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /POS fisici/ })).toBeInTheDocument();
  });

  it("explains how to start when there is no initiative", () => {
    mocks.state = { data: [], isLoading: false, isError: false };
    render(<Page />);
    expect(
      screen.getByText("Nessuna iniziativa. Imposta il prefisso requisiti su un ambito per iniziare."),
    ).toBeInTheDocument();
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
});
