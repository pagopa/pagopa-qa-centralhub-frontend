import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { requirement } from "./fixtures";
import { ChainGraph } from "./ChainGraph";

const SCENARIO = {
  scenario_id: "sc1",
  scenario_tag: "@POS_001_01",
  title: "Pagamento ok",
  feature_id: "f1",
  feature_code: "FEAT_001_POS",
  feature_title: "Pagamento",
  feature_status: "implemented",
  test_type: "api",
  status_tag: "runnable" as const,
  flaky: false,
  published: true,
  result: "PASSED" as const,
  run_id: null,
  run_at: null,
  allure_url: null,
  via_srs: null,
};

describe("ChainGraph", () => {
  it("summarises the chain for assistive technology, with the coverage and result in words", () => {
    render(<ChainGraph requirement={requirement({ scenarios: [SCENARIO] })} />);
    const img = screen.getByRole("img");
    expect(img).toHaveAccessibleName(/PFM-1_BRD_01/);
    expect(img).toHaveAccessibleName(/Coperto/);
    expect(img).toHaveAccessibleName(/Superato/);
  });

  it("draws every link of the chain with its code", () => {
    render(
      <ChainGraph
        requirement={requirement({
          srs_codes: ["PFM-1_SRS_01"],
          scenarios: [SCENARIO],
        })}
      />,
    );
    expect(screen.getByText("PFM-1_SRS_01")).toBeInTheDocument();
    expect(screen.getByText("FEAT_001_POS")).toBeInTheDocument();
    expect(screen.getByText("1 scenario")).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
  });

  it("shows dashed placeholder nodes instead of blanks when nothing is linked", () => {
    render(
      <ChainGraph
        requirement={requirement({
          coverage: "none",
          test_types: [],
          result: { state: "grey", satisfaction: null, passed: 0, total: 0, external: [] },
        })}
      />,
    );
    expect(screen.getByText("Nessun SRS")).toBeInTheDocument();
    expect(screen.getByText("Nessuna feature")).toBeInTheDocument();
    expect(screen.getByText("Nessuno scenario")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).toBeNull();
  });

  it("shows the BRD of an SRS", () => {
    render(
      <ChainGraph requirement={requirement({ kind: "srs", code: "PFM-1_SRS_01", brd_codes: ["PFM-1_BRD_03"] })} />,
    );
    expect(screen.getByText("PFM-1_BRD_03")).toBeInTheDocument();
  });
});
