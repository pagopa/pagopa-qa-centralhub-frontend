import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { InitiativeRetry } from "./InitiativeRetry";

describe("InitiativeRetry", () => {
  it("shows the reason and retries with the typed initiative", async () => {
    const onSubmit = vi.fn();
    render(<InitiativeRetry message="Non riesco a ricavare l'iniziativa" busy={false} onSubmit={onSubmit} />);
    expect(screen.getByText("Non riesco a ricavare l'iniziativa")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Iniziativa"), "PFM-1");
    await userEvent.click(screen.getByRole("button", { name: "Riprova con questa iniziativa" }));
    expect(onSubmit).toHaveBeenCalledWith("PFM-1");
  });

  it("does not accept a malformed initiative", async () => {
    render(<InitiativeRetry message="m" busy={false} onSubmit={vi.fn()} />);
    const button = screen.getByRole("button", { name: "Riprova con questa iniziativa" });
    expect(button).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Iniziativa"), "PFM");
    expect(button).toBeDisabled();
    expect(screen.getByText("Formato non valido (es. PFM-1)")).toBeInTheDocument();
  });

  it("is disabled while busy", async () => {
    render(<InitiativeRetry message="m" busy onSubmit={vi.fn()} />);
    await userEvent.type(screen.getByLabelText("Iniziativa"), "PFM-1");
    expect(screen.getByRole("button", { name: "Riprova con questa iniziativa" })).toBeDisabled();
  });
});
