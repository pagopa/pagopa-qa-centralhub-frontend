import { describe, expect, it } from "vitest";
import {
  COVERAGE_LABEL,
  IMPORTANCE_LABEL,
  RESULT_LABEL,
  coverageTone,
  formatPercent,
  requirementTagOf,
  resultTone,
  initiativeOf,
  traceCsvUrl,
} from "@/lib/traceability";

describe("formatPercent", () => {
  it("shows a dash when there is no figure", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(undefined)).toBe("—");
  });

  it("rounds a ratio to a whole percent", () => {
    expect(formatPercent(0)).toBe("0%");
    expect(formatPercent(0.5)).toBe("50%");
    expect(formatPercent(0.666)).toBe("67%");
    expect(formatPercent(1)).toBe("100%");
  });
});

describe("tones and labels", () => {
  it("maps coverage states to a tone", () => {
    expect(coverageTone("covered")).toBe("success");
    expect(coverageTone("planned")).toBe("info");
    expect(coverageTone("hollow")).toBe("warning");
    expect(coverageTone("none")).toBe("danger");
  });

  it("maps result states to a tone", () => {
    expect(resultTone("green")).toBe("success");
    expect(resultTone("amber")).toBe("warning");
    expect(resultTone("red")).toBe("danger");
    expect(resultTone("grey")).toBe("neutral");
  });

  it("has a text label for every state, so colour is never the only cue", () => {
    expect(Object.keys(COVERAGE_LABEL).sort()).toEqual(["covered", "hollow", "none", "planned"]);
    expect(COVERAGE_LABEL.hollow).toBe("Copertura non valida");
    expect(Object.keys(RESULT_LABEL).sort()).toEqual(["amber", "green", "grey", "red"]);
    expect(RESULT_LABEL.grey).toBe("Non eseguito");
    expect(IMPORTANCE_LABEL.wont).toBe("WON'T");
  });
});

describe("tag and csv helpers", () => {
  it("builds the scenario tag of a requirement", () => {
    expect(requirementTagOf("PFM-1_BRD_03")).toBe("@PFM-1_BRD_03");
  });

  it("builds the csv url with an optional environment", () => {
    expect(traceCsvUrl("s1")).toMatch(/\/api\/v1\/test-lifecycle\/traceability\/s1\/csv$/);
  });
});

describe("initiativeOf", () => {
  it("reads the initiative of a requirement code, in any case", () => {
    expect(initiativeOf("PFM-1_BRD_03")).toBe("PFM-1");
    expect(initiativeOf("pfm-7_srs_12")).toBe("pfm-7");
  });

  it("is null for something that is not a standard code", () => {
    expect(initiativeOf("BRD_01")).toBeNull();
    expect(initiativeOf("PFM-1_BRD_1")).toBeNull();
    expect(initiativeOf("")).toBeNull();
  });
});
