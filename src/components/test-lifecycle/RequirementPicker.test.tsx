import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RequirementPicker } from "./RequirementPicker";

const mocks = vi.hoisted(() => ({ data: undefined as unknown, scope: "" }));

vi.mock("@/hooks/useTestLifecycle", () => ({
  useTlRequirements: (scopeId: string) => {
    mocks.scope = scopeId;
    return { data: mocks.data };
  },
}));

const REQS = [
  { id: "b3", code: "PFM-1_BRD_03", title: "Avvio pagamento", kind: "brd" },
  { id: "b4", code: "PFM-1_BRD_04", title: "Esperienza fluida", kind: "brd" },
];

beforeEach(() => {
  mocks.data = REQS;
});

describe("RequirementPicker", () => {
  it("adds the requirement as a tag and keeps every other tag", async () => {
    const onChange = vi.fn();
    render(
      <RequirementPicker scopeId="s1" value={["runnable", "custom", "flaky"]} readOnly={false} onChange={onChange} />,
    );
    await userEvent.type(screen.getByLabelText("Aggiungi requisito"), "PFM-1_BRD_03");
    expect(onChange).toHaveBeenCalledWith(["runnable", "custom", "flaky", "PFM-1_BRD_03"]);
    expect(mocks.scope).toBe("s1");
  });

  it("matches the code whatever its case and clears the field", async () => {
    const onChange = vi.fn();
    render(<RequirementPicker scopeId="s1" value={["runnable"]} readOnly={false} onChange={onChange} />);
    const input = screen.getByLabelText("Aggiungi requisito");
    await userEvent.type(input, "pfm-1_brd_04");
    expect(onChange).toHaveBeenCalledWith(["runnable", "PFM-1_BRD_04"]);
    expect(input).toHaveValue("");
  });

  it("does not add a requirement the scenario already carries", async () => {
    const onChange = vi.fn();
    render(
      <RequirementPicker scopeId="s1" value={["runnable", "pfm-1_brd_03"]} readOnly={false} onChange={onChange} />,
    );
    await userEvent.type(screen.getByLabelText("Aggiungi requisito"), "PFM-1_BRD_03");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("offers the code and the title of the requirements", () => {
    render(<RequirementPicker scopeId="s1" value={[]} readOnly={false} onChange={() => {}} />);
    const options = Array.from(document.querySelectorAll("datalist option")).map((o) => [
      o.getAttribute("value"),
      o.getAttribute("label"),
    ]);
    expect(options).toEqual([
      ["PFM-1_BRD_03", "Avvio pagamento"],
      ["PFM-1_BRD_04", "Esperienza fluida"],
    ]);
  });

  it("warns about a requirement-shaped tag that matches no requirement", () => {
    render(
      <RequirementPicker scopeId="s1" value={["runnable", "PFM-1_BRD_99", "PFM-1_BRD_03"]} readOnly={false} onChange={() => {}} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("@PFM-1_BRD_99");
    expect(screen.getByRole("alert")).not.toHaveTextContent("PFM-1_BRD_03");
  });

  it("hides the field when read only but keeps the warning", () => {
    render(<RequirementPicker scopeId="s1" value={["PFM-1_BRD_99"]} readOnly onChange={() => {}} />);
    expect(screen.queryByLabelText("Aggiungi requisito")).toBeNull();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });

  it("renders nothing while loading or when the scope has no requirements", () => {
    mocks.data = undefined;
    const { container, rerender } = render(
      <RequirementPicker scopeId="s1" value={[]} readOnly={false} onChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
    mocks.data = [];
    rerender(<RequirementPicker scopeId="s1" value={[]} readOnly={false} onChange={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("does not add a code that is the start of another one while the user is still typing", async () => {
    mocks.data = [
      { id: "b10", code: "PFM-1_BRD_10", title: "Dieci", kind: "brd" },
      { id: "b100", code: "PFM-1_BRD_100", title: "Cento", kind: "brd" },
    ];
    const onChange = vi.fn();
    render(<RequirementPicker scopeId="s1" value={["runnable"]} readOnly={false} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Aggiungi requisito"), "PFM-1_BRD_100");
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(["runnable", "PFM-1_BRD_100"]);
  });

  it("adds the shorter code when the user presses Enter", async () => {
    mocks.data = [
      { id: "b10", code: "PFM-1_BRD_10", title: "Dieci", kind: "brd" },
      { id: "b100", code: "PFM-1_BRD_100", title: "Cento", kind: "brd" },
    ];
    const onChange = vi.fn();
    render(<RequirementPicker scopeId="s1" value={[]} readOnly={false} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Aggiungi requisito"), "PFM-1_BRD_10{Enter}");
    expect(onChange).toHaveBeenCalledWith(["PFM-1_BRD_10"]);
  });

  it("says why a requirement code cannot become a tag instead of clearing the field silently", async () => {
    mocks.data = [{ id: "x", code: "9ABC-1_BRD_01", title: "Strano", kind: "brd" }];
    const onChange = vi.fn();
    render(<RequirementPicker scopeId="s1" value={[]} readOnly={false} onChange={onChange} />);
    await userEvent.type(screen.getByLabelText("Aggiungi requisito"), "9ABC-1_BRD_01");
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Tag non valido");
  });
});
