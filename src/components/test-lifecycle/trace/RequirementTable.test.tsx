import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DETAIL, requirement } from "./fixtures";
import { RequirementTable } from "./RequirementTable";

const BRDS = DETAIL.requirements;

describe("RequirementTable", () => {
  it("lists the requirements with importance, coverage in words and satisfaction", () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    const row = screen.getByRole("button", { name: /PFM-1_BRD_01/ });
    expect(within(row).getByText("MUST")).toBeInTheDocument();
    expect(within(row).getByText("Coperto")).toBeInTheDocument();
    expect(within(row).getByText("100%")).toBeInTheDocument();
    const none = screen.getByRole("button", { name: /PFM-1_BRD_03/ });
    expect(within(none).getByText("Non coperto")).toBeInTheDocument();
  });

  it("expands a row to show its details and collapses it again", async () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    const row = screen.getByRole("button", { name: /PFM-1_BRD_01/ });
    expect(row).toHaveAttribute("aria-expanded", "false");
    await userEvent.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Il pagamento è irreversibile")).toBeInTheDocument();
    await userEvent.click(row);
    expect(screen.queryByText("Il pagamento è irreversibile")).toBeNull();
  });

  it("expands with the keyboard", async () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    const row = screen.getByRole("button", { name: /PFM-1_BRD_01/ });
    row.focus();
    await userEvent.keyboard("{Enter}");
    expect(row).toHaveAttribute("aria-expanded", "true");
  });

  it("renders a requirement without scenarios or results with no NaN", async () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    await userEvent.click(screen.getByRole("button", { name: /PFM-1_BRD_02/ }));
    expect(screen.getByText("Nessuno scenario")).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  it("links each scenario to its feature", async () => {
    const withScenario = requirement({
      scenarios: [
        {
          scenario_id: "sc1", scenario_tag: "@POS_001_01", title: "Pagamento ok", feature_id: "f1",
          feature_code: "FEAT_001_POS", feature_title: "Pagamento", feature_status: "implemented",
          test_type: "api", status_tag: "runnable", flaky: false, published: true, result: "FAILED",
          run_id: null, run_at: null, allure_url: null, via_srs: null,
        },
      ],
    });
    render(<RequirementTable requirements={[withScenario]} kind="brd" canEdit={false} />);
    await userEvent.click(screen.getByRole("button", { name: /PFM-1_BRD_01/ }));
    expect(screen.getByRole("link", { name: "FEAT_001_POS" })).toHaveAttribute("href", "/test-lifecycle/f1");
    expect(screen.getByText("Fallito")).toBeInTheDocument();
  });

  it("filters by importance and by text", async () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "SHOULD" }));
    expect(screen.queryByRole("button", { name: /PFM-1_BRD_01/ })).toBeNull();
    expect(screen.getByRole("button", { name: /PFM-1_BRD_03/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: "SHOULD" }));
    await userEvent.type(screen.getByLabelText("Cerca"), "monitoraggio");
    expect(screen.getAllByRole("button", { name: /PFM-1_BRD/ })).toHaveLength(1);
  });

  it("filters by coverage", async () => {
    render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    await userEvent.click(screen.getByRole("radio", { name: "Coperti" }));
    expect(screen.getAllByRole("button", { name: /PFM-1_BRD/ })).toHaveLength(1);
    await userEvent.click(screen.getByRole("radio", { name: "Non coperti" }));
    expect(screen.getAllByRole("button", { name: /PFM-1_BRD/ })).toHaveLength(2);
  });

  it("flags requirements that left the document, waived ones and non standard ids", () => {
    render(
      <RequirementTable
        kind="srs"
        canEdit={false}
        requirements={[
          requirement({ id: "a", kind: "srs", code: "REQ-17", doc_state: "missing_in_document", nonstandard_code: true }),
          requirement({ id: "b", kind: "srs", code: "PFM-1_SRS_02", testable: false, review_needed: true }),
        ]}
      />,
    );
    expect(screen.getByText("Non presente nel documento")).toBeInTheDocument();
    expect(screen.getByText("ID non standard")).toBeInTheDocument();
    expect(screen.getByText("Esclusa")).toBeInTheDocument();
    expect(screen.getByText("Test da rivedere")).toBeInTheDocument();
  });

  it("offers to edit only to people who can", async () => {
    const onEdit = vi.fn();
    const { rerender } = render(
      <RequirementTable requirements={BRDS} kind="brd" canEdit onEdit={onEdit} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /PFM-1_BRD_01/ }));
    await userEvent.click(screen.getByRole("button", { name: "Modifica" }));
    expect(onEdit).toHaveBeenCalledWith(BRDS[0]);
    rerender(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} onEdit={onEdit} />);
    expect(screen.queryByRole("button", { name: "Modifica" })).toBeNull();
  });

  it("says so when no requirement matches", () => {
    render(<RequirementTable requirements={[]} kind="srs" canEdit={false} />);
    expect(screen.getByText("Nessun requisito")).toBeInTheDocument();
  });

  it("opens the focused requirement and drops the filters that would hide it", async () => {
    const { rerender } = render(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} />);
    await userEvent.type(screen.getByLabelText("Cerca"), "monitoraggio");
    expect(screen.queryByRole("button", { name: /PFM-1_BRD_03/ })).toBeNull();
    rerender(<RequirementTable requirements={BRDS} kind="brd" canEdit={false} focus={{ id: "r3", n: 1 }} />);
    const row = await screen.findByRole("button", { name: /PFM-1_BRD_03/ });
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByLabelText("Cerca")).toHaveValue("");
  });

  it("names the scope of each scenario when the initiative spans several scopes", async () => {
    const scenario = {
      scenario_id: "sc1", scenario_tag: "@E2E_001_01", title: "Pagamento e2e", feature_id: "f2",
      feature_code: "FEAT_001_E2E", feature_title: "Pagamento", feature_status: "implemented",
      test_type: "e2e", status_tag: "runnable" as const, flaky: false, published: true,
      result: "PASSED" as const, run_id: null, run_at: null, allure_url: null, via_srs: null,
      scope_code: "POSE2E",
    };
    const { rerender } = render(
      <RequirementTable requirements={[requirement({ scenarios: [scenario] })]} kind="brd" canEdit={false} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /PFM-1_BRD_01/ }));
    expect(screen.queryByText("POSE2E")).toBeNull();
    rerender(
      <RequirementTable requirements={[requirement({ scenarios: [scenario] })]} kind="brd" canEdit={false} showScope />,
    );
    expect(screen.getByText("POSE2E")).toBeInTheDocument();
  });

  it("shows one result badge per environment in the all-environments view", () => {
    const row = requirement({ env_states: { PROD: "green", UAT: "red" } });
    render(<RequirementTable requirements={[row]} kind="brd" canEdit={false} envs={["PROD", "UAT"]} />);
    const button = screen.getByRole("button", { name: /PFM-1_BRD_01/ });
    expect(within(button).getByText("PROD · Superato")).toBeInTheDocument();
    expect(within(button).getByText("UAT · Fallito")).toBeInTheDocument();
    expect(within(button).queryByText("100%")).toBeNull();
  });

  it("shows an environment without a state as not run", () => {
    const row = requirement({ env_states: { PROD: "green" } });
    render(<RequirementTable requirements={[row]} kind="brd" canEdit={false} envs={["PROD", "UAT"]} />);
    expect(screen.getByText("UAT · Non eseguito")).toBeInTheDocument();
  });
});
