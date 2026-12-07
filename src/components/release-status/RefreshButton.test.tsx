import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";
import { RefreshButton, refreshErrorMessage } from "@/components/release-status/RefreshButton";

function setup(props: Partial<Parameters<typeof RefreshButton>[0]> = {}) {
  const onRefresh = vi.fn();
  const onParentClick = vi.fn();
  render(
    <div onClick={onParentClick}>
      <RefreshButton label="Aggiorna versioni" onRefresh={onRefresh} pending={false} disabledReason={null} {...props} />
    </div>,
  );
  return { onRefresh, onParentClick, button: screen.getByRole("button", { name: "Aggiorna versioni" }) };
}

describe("RefreshButton", () => {
  it("refreshes on click without reaching the row", async () => {
    const { onRefresh, onParentClick, button } = setup();
    expect(button).toHaveAttribute("title", "Aggiorna versioni");
    await userEvent.setup().click(button);
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onParentClick).not.toHaveBeenCalled();
  });

  it("is disabled with the reason as tooltip", () => {
    const { button } = setup({ disabledReason: "Sincronizzazione in corso, riprova tra poco" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Sincronizzazione in corso, riprova tra poco");
  });

  it("spins and is disabled while pending", () => {
    const { button } = setup({ pending: true });
    expect(button).toBeDisabled();
    expect(button.querySelector("svg")).toHaveClass("animate-spin");
  });

  it("shows the error next to the button", () => {
    setup({ error: "Aggiornamento non riuscito" });
    expect(screen.getByRole("status")).toHaveTextContent("Aggiornamento non riuscito");
  });

  it("maps a 409 to the sync-in-progress message and anything else to a generic one", () => {
    expect(refreshErrorMessage(new ApiError(409, {}))).toBe("Sincronizzazione in corso, riprova tra poco");
    expect(refreshErrorMessage(new ApiError(500, {}))).toBe("Aggiornamento non riuscito");
    expect(refreshErrorMessage(new Error("network"))).toBe("Aggiornamento non riuscito");
  });
});
