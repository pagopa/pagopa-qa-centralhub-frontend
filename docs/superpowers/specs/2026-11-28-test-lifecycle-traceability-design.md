# Test Lifecycle: requirements traceability (BRD / SRS to scenario to test result)

Date: 2026-11-28
Repos: `pagopa-qa-centralhub-backend` (model, migration, Confluence import, coverage service, API) and
`pagopa-qa-centralhub-frontend` (initiative cards, detail page, tag picker).
Size: a project. Backend first, then frontend; one branch per repo, two plans.
Section of the portal: `PROGETTAZIONE TEST`, next to Test Lifecycle.

## Intent and why

At PagoPA every initiative starts from a **BRD** (business requirements, MoSCoW table), and sometimes continues
with an **SRS** (software requirements, functional / non functional). The test suites verify those requirements,
but nothing records which scenario verifies which requirement. The team wants to answer, per initiative: which
requirements are covered, by which kind of test (api, integration, e2e), with what result today, and what is not
covered at all. The result must be useful for QA work and visually strong enough to show to stakeholders.

## Goals

1. An **initiative is a Test Lifecycle scope** (user decision: they coincide). A scope gains a requirement prefix
   (`PFM-1`), links to its BRD and SRS documents, and its requirements.
2. Requirements (BRD and SRS) are **imported from Confluence** on demand and re-synchronised on demand, with a
   visible diff (added / changed / no longer in the document). They can also be **created and edited by hand** when
   no document exists; a hand-made or edited requirement that is not in the document is flagged, never overwritten.
3. The link requirement to scenario is a **tag on the scenario in the `.feature` file**: `@PFM-1_BRD_03`,
   `@PFM-1_SRS_05`. Git stays the single source of truth; no link table.
4. The hub computes, **at read time**, per requirement: coverage state, covering scenarios, test types, last result
   per environment and the satisfaction percentage; per initiative: the same rolled up.
5. A **card per initiative** (counts, readiness, test types) leading to a **detail page** with the BRD and SRS
   lists, expandable rows with the chain graphic, and a radar of inconsistencies.
6. The scenario editor offers a **requirement picker** so tags are never typed by hand.

## Non-goals

Writing anything back to Confluence; PDF export (CSV traceability matrix is in scope); a tag at feature level;
suggesting links automatically; a requirements-from-Jira import; creating a feature or scenario from an uncovered
requirement (a follow-up); a pass-rate history chart per requirement (a follow-up); changing how NRT matches
scenarios to executions.

## Anti-goals

A skipped, broken or flaky scenario counted as healthy coverage (false green); a requirement deleted without trace
because it left the document; the hub overwriting tags that are in Git; a sync that fails halfway and leaves
half-imported requirements; a requirement tag proposed for removal by the tag cleanup; colour as the only carrier
of meaning.

## Constraints

Backend: alembic migration after head `0046`, pytest on real Postgres (`tests/_db.py`), `ruff` (targeted fixes
only, never repo-wide `--fix`), OpenAPI regenerated with `--apim-compatible`. Frontend: hub tokens, Italian UI
copy, Vitest, `pnpm lint`, `npx tsc --noEmit`; read `node_modules/next/dist/docs/` before writing Next code.
Repo content (code, comments, commits) in English. No commits or PRs by the assistant. Confluence access reuses
the existing client and credentials (`confluence_client.py`, read only; the write flag is never used here).

## What exists today (facts the design builds on)

- `TlScope` (`tl_scopes`): `code`, `name`, `area`, `repo_folder`, `owner_team`, Jira fields. The UI already
  manages scopes (create, rename, move features).
- Scenario tags live in `tl_scenario_contents.extra_tags` (JSONB, no `@`); the polarity is a separate field; the
  test type (`integration` / `e2e` / `api`) is a **feature** attribute. Any tag outside the reserved ones is a
  **custom tag** (tag catalog design, 2026-11-26): format check only, never rewritten.
- `nrt.py` links scenarios to Allure executions through `test_executions.tags` (generated from Allure `tag`
  labels), `TestRun.env`, `TestRun.timestamp_start`; per scenario and run the worst status wins
  (`run_status`); `COUNTED = PASSED, FAILED, BROKEN`.
- `confluence_client.py` fetches a page by id (`get_page`, storage format XHTML, plus title, version, url).
- BRD page (example PFM-1): a table "Business Requirements" with columns *ID (first cell), Business Requirement
  (title), Description, Importance (MUST HAVE ...), Notes, Who, When*. IDs look like `PFM-1_BRD_01`; cells carry
  stray spaces, bold and links; the header table gives the initiative id (`PFM-1`).
- SRS template: table "Requirements" with columns *ID, Requirement, Type (F / NF), Importance, Jira Issue, Notes,
  Who, When*. The ID is free text ("insert a unique identifier") and **there is no column naming the BRD**.
  The SRS is often skipped.

## Approaches considered

A. **Tag in the file is the truth.** Requirements and the SRS to BRD map live in the hub; the scenario to
   requirement link is only the tag; everything else is computed on read.
B. A link table in the hub, tag generated into the file. Links editable without touching files, but two sources
   of truth, the problem the hub/repo alignment work just removed.
C. Executions only. Loses "designed but not yet run" coverage and cannot tell skipped scenarios apart.

Chosen: **A**, by the user.

## Design

### Data model (backend, migration `0047`)

- `tl_scopes`: `requirement_prefix` (string, nullable, unique case-insensitively, format `^[A-Za-z0-9]+-\d+$`).
- `tl_requirement_documents`: `id`, `scope_id`, `kind` (`brd` | `srs`), `url`, `confluence_page_id`, `title`,
  `doc_version`, `last_synced_at`, `last_synced_by`. A scope has at most one BRD document and any number of SRS
  documents.
- `tl_requirements`: `id`, `scope_id`, `document_id` (nullable), `kind` (`brd` | `srs`), `code` (the string used
  in tags; unique case-insensitively across the whole table), `title`, `description`, `importance`
  (`must` | `should` | `could` | `wont`), `req_type` (`F` | `NF`, SRS only), `jira_issue`, `origin`
  (`document` | `manual`), `doc_state` (`in_sync` | `changed` | `missing_in_document`, only for `origin=document`),
  `content_hash`, `testable` (bool, default true) with `waiver_reason`, timestamps.
- `tl_requirement_links`: `srs_id`, `brd_id` (many to many, unique pair). The UI presents "one BRD" as the normal
  case; the model does not forbid more.
- `tl_requirement_syncs`: one row per sync: scope, document, actor, time, `diff` JSONB
  (`added` / `changed` / `removed` lists of codes with before/after of the changed fields), `acknowledged_at`.

Tag format: `<prefix>_BRD_<NN>` and `<prefix>_SRS_<NN>` (`<NN>` at least two digits). For BRD the code is the
document id. A document SRS id that does not match is imported flagged "ID non standard" and gets no coverage
until the user assigns a valid code in the hub. Tag matching is case-insensitive.

### Import and sync (backend)

- Import/sync of a document: fetch the page, parse the requirements table tolerant to stray whitespace, bold,
  links and nested paragraphs; locate the table by its header cells (`Business Requirement` / `Requirement`,
  `Importance`), not by position. Importance maps `MUST HAVE`/`MUST` to `must`, and so on.
- Sync is one transaction. New codes are added; existing ones are compared by `content_hash` (title, description,
  importance, type) and marked `changed` with the diff; codes absent from the document are marked
  `missing_in_document` and **kept**. Manual requirements are never touched. The result is a
  `tl_requirement_syncs` row; the UI shows it until acknowledged.
- A `changed` requirement that has covering scenarios shows "test da rivedere" until the user acknowledges it.
- Confluence errors become a clear API error; nothing is written on failure.

### Coverage and results (backend, read time, `traceability.py`)

For an initiative, take the current content of every feature of the scope (working revision if it exists, else
the published one), and collect scenarios whose `extra_tags` contain a requirement code of the scope.

Per scenario: **effective status** from its reserved tag: `runnable` counts; `skip`, `broken`, `flaky` do not
count as healthy coverage (shown as "coverage non valida"). Feature status distinguishes **planned** (feature not
yet implemented) from **covered** (implemented, runnable).

Per requirement, coverage state: `none` | `planned` | `hollow` (only skip/broken/flaky) | `covered`. Test types are
the test types of the features of the covering scenarios. A BRD that has SRS is covered when its SRS are covered
(shown as "n of m SRS covered") or when it has a direct scenario; a BRD without SRS only by direct scenarios.
Requirements with `testable=false` are excluded from percentages and shown as waived.

Result per requirement: the pool of its scenarios (direct scenarios, plus those of its SRS for a BRD); for each
selected environment the last run in which each pooled scenario appears, status by `nrt.run_status`; satisfaction
percentage is `passed / counted scenarios with a result` and the state is green (all pass), amber (some fail),
red (all fail or any broken), grey (no result). Executions that carry the requirement tag but belong to no hub
scenario are counted too, as "external" results.

Initiative readiness (headline): share of `must` requirements that are covered and green, with the breakdown per
importance. No invented weights.

### API (backend, under `/test-lifecycle`)

Scope update carries `requirement_prefix`; document create/update/delete; `POST .../documents/{id}/sync`;
`GET .../syncs` and acknowledge; requirement CRUD, SRS to BRD links, waive; `GET /traceability` (cards: counts,
readiness, types, drift) and `GET /traceability/{scope_id}` (all requirements with coverage, scenarios, results,
radar); `GET .../traceability/{scope_id}.csv` (the traceability matrix). Edit operations use the existing
`edit:tl_feature` permission (builder to confirm it exists for scopes; otherwise the scope edit permission).

### Radar (inconsistencies)

Tags that match the requirement pattern of the scope but have no requirement (typos); requirements with no tests;
`hollow` coverage; `missing_in_document` and `changed` requirements; SRS with no BRD; SRS with non standard id.

### Frontend

- New section `PROGETTAZIONE TEST > Tracciabilità`: route `/test-lifecycle/tracciabilita` (cards) and
  `/test-lifecycle/tracciabilita/[scopeId]` (detail). Scope create/edit gains prefix and document links; two
  buttons "Importa BRD" and "Importa SRS".
- **Card**: initiative name, ring gauge with MUST readiness, counts of BRD and SRS, chips for api / integration /
  e2e with how many requirements each covers, a badge when the radar has findings or the document changed.
- **Detail**: summary strip (ring, stacked MoSCoW bar by coverage state), a heat matrix requirements by test type,
  tabs BRD / SRS / Radar, filters by importance and coverage state, environment selector, "Sincronizza" with the
  last diff, "Esporta CSV".
- **Row** (expandable): importance and type badges, coverage state, satisfaction percentage per environment; the
  expanded area has the **chain graphic** (BRD, SRS, feature, scenario, last result, each node coloured by state
  and labelled in text), the requirement details and notes, and the scenario list linking to the feature page.
  Inline edit for manual requirements; a requirement from the document is read only except waive and SRS to BRD
  link, and a "non presente nel documento" badge when applicable.
- **Scenario editor**: a requirement picker (autocomplete over the scope's requirements, shows code and title) that
  adds the tag as a custom tag; unknown requirement-shaped tags show a warning.
- The in-app guide gets a section.

### Rules settled after the builder check

- **SRS to BRD link.** Created by hand in the hub (the SRS template has no BRD column). To avoid a bare first use,
  an import or sync proposes links: BRD codes of the scope found in an SRS description or notes are listed as
  suggestions the user confirms in bulk; nothing is linked without confirmation. Unlinked SRS appear in the radar.
- **Which content counts as coverage.** Decided per scenario, not per feature. A requirement tag present in the
  scenario's **published** (merged) revision counts as `covered`; a tag present only in the working revision counts
  as `planned`. Hub edits are therefore never shown as covered before they are in Git. The CSV carries both states.
- **Reference environment.** A scope has an optional `reference_env`; when unset it is the highest of PROD, UAT,
  DEV that has results. Cards and the headline readiness use it; the detail page has an environment selector.
  "Last result" is, per scenario and environment, the most recent run (any age) containing it. Hub scenarios match
  executions through the NRT matching (identity tag and aliases); results that carry only a requirement tag
  (tests outside the hub) match by that tag.
- **No false green.** Satisfaction is `passed / all runnable pooled scenarios` for the environment; a scenario
  with no result is "not run" and lowers the figure. The state is green only when every pooled runnable scenario
  has a passing result; amber when some pass and others fail or are not run; red when none pass or any is broken;
  grey when none has a result.
- **Permissions.** Reading the traceability pages and API uses the Test Lifecycle read permission; import, sync,
  edit, waive, link and delete a document use `edit:tl_feature` (the builder confirms the name and falls back to
  the scope edit permission). Deleting a document keeps its requirements, turning them into manual ones.
- **Codes and prefix.** The prefix is unique across scopes. A requirement code must start with its scope's
  prefix, so codes cannot collide across scopes; a document whose ids carry another prefix is rejected with an
  error naming the prefix found. The prefix cannot be changed once the scope has requirements.
  A code already used by another requirement (also across two SRS documents) makes the sync fail with a conflict
  error listing the codes; nothing is written.
- **Tag cleanup.** Tags matching `^[A-Za-z0-9]+-\d+_(BRD|SRS)_\d+$` are treated as valid custom tags and are never
  proposed for removal; typo detection is the radar's job, not the cleanup's.
- **`doc_state`.** `changed` lasts until the user acknowledges it; acknowledging sets `in_sync` and clears "test
  da rivedere". `missing_in_document` is not cleared by acknowledging; it ends when the code reappears in the
  document or the user deletes the requirement. Every sync recomputes the state from the content hash.
- **Importing again.** "Importa BRD" on a scope that already has one is a re-sync of that document; changing its
  URL replaces the source, and codes absent from the new page become `missing_in_document`.

## What is left to the builder

Exact component layout and colours within the hub tokens; the SVG of the chain graphic; the table parsing details
for Confluence storage XHTML (test against the two real pages: BRD `2081292568`, SRS template `2102951980`);
pagination of large initiatives; the CSV columns (requirement, kind, importance, state, test types, scenarios,
result per environment).

## Calls I made (to check while reading)

1. Coverage ignores `skip`/`broken`/`flaky` scenarios and distinguishes "planned" from "covered".
2. A removed requirement is flagged `missing_in_document`, never deleted.
3. Readiness is the share of `must` covered and green, with no weighted formula.
4. The scenario source is the working revision when present, else the published one.
5. Satisfaction is passed over counted scenarios with a result, per selected environment.
6. Requirement tags are plain custom tags: no new reserved-tag rule, but they are exempt from tag cleanup.
7. CSV export is in scope; PDF, history chart and "create scenario from requirement" are not.
8. Coverage is per scenario: a tag only in the working revision is `planned`, never `covered`.
9. Not-run scenarios lower the satisfaction figure; green requires every runnable scenario to pass.
10. The reference environment defaults to the highest of PROD, UAT, DEV with results, overridable per scope.
11. SRS to BRD links are manual, with confirmed suggestions from codes found in the SRS text.
12. The prefix is frozen once requirements exist; codes must start with the scope prefix.
