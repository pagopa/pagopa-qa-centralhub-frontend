import type { TlTraceCard } from "@/types/test-lifecycle";

export const CARD: TlTraceCard = {
  test_object_id: "t1",
  name: "POS fisici",
  initiatives: ["PFM-1"],
  brd_count: 14,
  srs_count: 6,
  readiness: 0.5,
  by_importance: {
    must: { total: 10, covered_green: 5 },
    should: { total: 0, covered_green: 0 },
    could: { total: 0, covered_green: 0 },
    wont: { total: 0, covered_green: 0 },
  },
  test_types: { api: 4, integration: 2 },
  radar_count: 0,
  unacknowledged_sync: false,
  env: "UAT",
};

import type { TlRequirementSyncInfo, TlTraceDetail, TlTraceRequirement } from "@/types/test-lifecycle";

export function requirement(over: Partial<TlTraceRequirement> = {}): TlTraceRequirement {
  return {
    id: "r1",
    test_object_id: "t1",
    document_id: "d1",
    kind: "brd",
    code: "PFM-1_BRD_01",
    initiative: "PFM-1",
    doc_ref: "PFM-1_BRD_01",
    title: "Irreversibilità",
    description: "Il pagamento è irreversibile",
    notes: "",
    importance: "must",
    req_type: null,
    jira_issue: null,
    origin: "document",
    doc_state: "in_sync",
    testable: true,
    waiver_reason: null,
    review_needed: false,
    nonstandard_code: false,
    brd_ids: [],
    srs_ids: [],
    brd_codes: [],
    srs_codes: [],
    coverage: "covered",
    test_types: ["api"],
    scenarios: [],
    result: { state: "green", satisfaction: 1, passed: 1, total: 1, external: [] },
    srs_covered: null,
    srs_total: null,
    env_states: { UAT: "green" },
    ...over,
  };
}

export const SYNC: TlRequirementSyncInfo = {
  id: "sync1",
  test_object_id: "t1",
  document_id: "d1",
  actor: "qa@example.com",
  created_at: "2026-11-29T10:00:00Z",
  acknowledged_at: null,
  diff: {
    added: ["PFM-1_BRD_05"],
    changed: [
      {
        code: "PFM-1_BRD_02",
        before: { title: "Monitoraggio" },
        after: { title: "Monitoraggio v2" },
      },
    ],
    removed: ["PFM-1_BRD_09"],
  },
  warnings: [],
};

export const DETAIL: TlTraceDetail = {
  ...CARD,
  reference_env: null,
  initiative_summaries: [
    { initiative: "PFM-1", brd_count: 14, srs_count: 6, readiness: 0.5, covered: 7, must_total: 10 },
  ],
  contributing_scopes: [],
  environments_available: ["PROD", "UAT"],
  documents: [
    {
      id: "d1",
      test_object_id: "t1",
      initiative: "PFM-1",
      kind: "brd",
      url: "https://pagopa.atlassian.net/wiki/spaces/PPR/pages/1/BRD",
      confluence_page_id: "1",
      title: "BRD PFM-1",
      doc_version: 11,
      last_synced_at: "2026-11-29T10:00:00Z",
      last_synced_by: "qa@example.com",
      requirement_count: 3,
    },
  ],
  last_sync: SYNC,
  requirements: [
    requirement(),
    requirement({
      id: "r2",
      code: "PFM-1_BRD_02",
      title: "Monitoraggio",
      coverage: "planned",
      test_types: [],
      result: { state: "grey", satisfaction: null, passed: 0, total: 0, external: [] },
    }),
    requirement({
      id: "r3",
      code: "PFM-1_BRD_03",
      title: "Avvio pagamento",
      importance: "should",
      coverage: "none",
      test_types: ["api", "e2e"],
      result: { state: "red", satisfaction: 0, passed: 0, total: 1, external: [] },
    }),
  ],
  radar: [],
};
