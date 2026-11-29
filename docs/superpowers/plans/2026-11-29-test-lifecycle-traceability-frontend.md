# Test Lifecycle Traceability: Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the "Tracciabilità" section under "Progettazione test": initiative cards, a detail page with expandable requirement rows and a chain graphic, requirement/document management, and a requirement picker in the scenario editor.

**Architecture:** New route group `/test-lifecycle/tracciabilita` (inherits the Test Lifecycle layout and its `view:test_lifecycle` guard). Data comes from react-query hooks added to `src/hooks/useTestLifecycle.ts` over the backend API of plan `2026-11-29-test-lifecycle-traceability-backend.md`. Visuals are plain SVG/CSS with hub tokens (no chart library is installed). All colour states also carry text.

**Tech Stack:** Next.js (App Router), React, @tanstack/react-query, Tailwind with hub tokens, lucide-react, Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-11-28-test-lifecycle-traceability-design.md`

Work in `/Users/andrea.ferracci/projects/pagopa-qa-centralhub-frontend` on a new branch `feat/test-lifecycle-traceability` cut from `main` (pull first; ask if the tree is dirty). Read `node_modules/next/dist/docs/` before writing Next code. Never commit or push: at each "Commit" step stop and show the user the files and a proposed message. The backend branch must be available (locally running API or mocks); component and hook tests mock `apiClient`/hooks as the neighbouring tests do.

## Global Constraints

- UI copy in Italian; code, comments, test names in English.
- Reuse existing building blocks: `PRIMARY_BUTTON_CLASS`, `SECONDARY_BUTTON_CLASS`, `INPUT_CLASS` (`@/components/ui/formStyles`), `SegmentedControl`, `Spinner`, `ui/dialog`, `ui/tabs`, `ui/tooltip`, `ui/badge`, `Gate` from `@/lib/permissions` with action `edit:tl_feature` for every write control, `apiErrorMessage` from `@/lib/test-lifecycle`.
- Vitest mocks of `@/hooks/useTestLifecycle` must include every hook used by any mounted component (a past failure cause).
- Colour never alone: coverage and result states always show a text label (`Coperto`, `Pianificato`, `Copertura non valida`, `Non coperto`; `Verde`/`Parziale`/`Rosso`/`Nessun risultato` as "Superato", "Parziale", "Fallito", "Non eseguito").
- Importance labels: `must` MUST, `should` SHOULD, `could` COULD, `wont` WON'T. Test types: `api`, `integration`, `e2e` (display "API", "Integration", "E2E").
- Gate: `pnpm exec vitest run`, `pnpm lint`, `npx tsc --noEmit` all clean at the end of every task that changes code.

## Review Focus

1. A scope without a requirement prefix must not break the cards page (it is simply not listed; the empty state explains how to start).
2. A requirement with no scenarios, no result and no SRS must render in the list and in the expanded chain without errors or "NaN%".
3. A non-editor (no `edit:tl_feature`) must see everything but no write control.
4. Sync failing (Confluence error) must show the Italian message and leave the list unchanged.
5. A scenario with a long list of tags must keep the requirement picker usable and must not drop other tags when one requirement tag is added.

---

### Task 1: Types, hooks, helpers

**Files:**
- Modify: `src/types/test-lifecycle.ts`, `src/hooks/useTestLifecycle.ts`
- Create: `src/lib/traceability.ts`, `src/lib/traceability.test.ts`, `src/hooks/useTestLifecycleTrace.test.tsx`

**Interfaces:**
- Produces types mirroring the backend schemas: `TlTraceCard`, `TlTraceDetail`, `TlTraceRequirement`, `TlRadarFinding`, `TlRequirementDocument`, `TlRequirementSyncInfo` (`diff: {added, changed, removed}`), `TlLinkSuggestion`, `TlRequirementCreate`, `TlRequirementUpdate`, `TlCoverageState = "none"|"planned"|"hollow"|"covered"`, `TlResultState = "green"|"amber"|"red"|"grey"`, `TlImportance`; extend `TlScope`, `TlScopeCreate`, `TlScopeUpdate` with `requirement_prefix: string | null`, `reference_env: "DEV"|"UAT"|"PROD"|null`.
- Hooks (query keys start with `["tl","trace",...]`): `useTlTraceCards(env?)`, `useTlTraceDetail(scopeId, env?)`, `useAddTlDocument()`, `useSyncTlDocument()`, `useDeleteTlDocument()`, `useAckTlSync()`, `useTlLinkSuggestions(scopeId)`, `useCreateTlRequirement()`, `useUpdateTlRequirement()`, `useDeleteTlRequirement()`, `useSetTlRequirementLinks()`, `useWaiveTlRequirement()`, `useAckTlRequirement()`; mutations send `actor_email` from `useActorEmail()` and invalidate `["tl","trace"]`. CSV: `traceCsvUrl(scopeId, env?) => string` in `traceability.ts`.
- Helpers in `traceability.ts`: `COVERAGE_LABEL`, `RESULT_LABEL`, `IMPORTANCE_LABEL`, `coverageTone(state) => "success"|"warning"|"danger"|"neutral"`, `resultTone(state)`, `formatPercent(value: number | null): string` (`null` → "—", `0.5` → "50%"), `requirementTagOf(code) => "@"+code`.

- [ ] **Step 1: Write failing tests**: `formatPercent(null)==="—"`, `formatPercent(0.5)==="50%"`, `formatPercent(1)==="100%"`; `coverageTone("hollow")==="warning"`; label maps cover every state; hook test: `useTlTraceCards` GETs `/api/v1/test-lifecycle/traceability`, `useSyncTlDocument` POSTs `/documents/{id}/sync` with the actor and invalidates `["tl","trace"]` (follow `useTestLifecycleJira.test.tsx`).
- [ ] **Step 2: Run** `pnpm exec vitest run src/lib/traceability.test.ts src/hooks/useTestLifecycleTrace.test.tsx`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** types, hooks and helpers.
- [ ] **Step 4: Run** the two files and `npx tsc --noEmit`. Expected: PASS, no type errors.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): add traceability types and hooks`.

### Task 2: Scope prefix and reference environment in the scope manager

**Files:**
- Modify: `src/components/test-lifecycle/ScopeManagerDialog.tsx` (+ its test)

**Interfaces:** Consumes Task 1 scope fields. Produces two inputs in the create/edit form: "Prefisso requisiti" (placeholder `PFM-1`, validated `^[A-Za-z0-9]+-\d+$`, disabled with a hint "Non modificabile: l'ambito ha già dei requisiti" when the API answers 409 frozen) and "Ambiente di riferimento" (select: "Automatico", DEV, UAT, PROD).

- [ ] **Step 1: Write failing tests**: typing an invalid prefix shows "Formato non valido (es. PFM-1)" and blocks save; a valid prefix and `PROD` reach `useUpdateTlScope`'s mutate payload as `requirement_prefix`, `reference_env`; a 409 conflict message from the API is shown (`apiErrorMessage`); "Automatico" sends `reference_env: null`.
- [ ] **Step 2: Run** the dialog test. Expected: FAIL.
- [ ] **Step 3: Implement** the fields next to the existing Jira fields.
- [ ] **Step 4: Run** the dialog test and `src/app/(portal)/test-lifecycle/page.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): edit requirement prefix and reference environment on scopes`.

### Task 3: Navigation and initiative cards

**Files:**
- Modify: `src/components/shell/nav-config.ts` (+ its test if one lists the items)
- Create: `src/app/(portal)/test-lifecycle/tracciabilita/page.tsx`, `page.test.tsx`; `src/components/test-lifecycle/trace/ReadinessRing.tsx`, `TraceCard.tsx`, `TestTypeChips.tsx` (+ tests)

**Interfaces:**
- Consumes `useTlTraceCards`, `useTlScopes`.
- Produces `ReadinessRing({ value: number | null, size?: number })` (SVG ring, centre text via `formatPercent`, `aria-label="Prontezza MUST: 80%"`), `TestTypeChips({ counts: Record<string, number> })` (three chips api/integration/e2e with counts, zero chips muted), `TraceCard({ card: TlTraceCard })` (link to `/test-lifecycle/tracciabilita/{scope_id}`; shows name, prefix, ring, `BRD n · SRS m`, chips, a "Da rivedere" badge when `radar_count>0` or `unacknowledged_sync`).
- Nav: item `{ href: "/test-lifecycle/tracciabilita", label: "Tracciabilità", icon: Network, action: "view:test_lifecycle", featureKey: "test_lifecycle" }` in the `design` section after Test Lifecycle (`Network` from lucide-react; if missing use `GitBranch`).

- [ ] **Step 1: Write failing tests**: nav shows "Tracciabilità"; page renders one card per initiative with counts and ring text; ring with `null` shows "—"; empty list shows the Italian empty state "Nessuna iniziativa. Imposta il prefisso requisiti su un ambito per iniziare." with a link to `/test-lifecycle`; loading shows `Spinner`; chips show counts.
- [ ] **Step 2: Run** the new test files. Expected: FAIL.
- [ ] **Step 3: Implement** with hub tokens; ring uses `stroke-dasharray` on an SVG circle; tone from `coverageTone`.
- [ ] **Step 4: Run** new tests + the nav test + `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): add traceability cards page`.

### Task 4: Detail page shell, summary, heat matrix, sync

**Files:**
- Create: `src/app/(portal)/test-lifecycle/tracciabilita/[scopeId]/page.tsx`, `page.test.tsx`; `trace/SummaryStrip.tsx`, `CoverageMatrix.tsx`, `SyncBar.tsx`, `SyncDiffDialog.tsx` (+ tests)

**Interfaces:**
- Consumes `useTlTraceDetail`, `useSyncTlDocument`, `useAckTlSync`, `traceCsvUrl`.
- Produces: page with header (initiative name, prefix, "Esporta CSV" link, environment `select` bound to `environments_available`, default `detail.env`), `SummaryStrip({ detail })` (ring + stacked MoSCoW bar: per importance the counts by coverage state, each segment with `title` and a legend in text), `CoverageMatrix({ requirements })` (rows = requirements, columns = API / Integration / E2E, cell filled when the requirement is covered by that type, `aria-label` per cell), `SyncBar({ documents, lastSync, canEdit })` ("Sincronizza" per document with `Spinner`, last-sync time, a badge "N modifiche da rivedere" opening `SyncDiffDialog` (added / modificati con prima→dopo / non più nel documento, button "Segna come visto" → `useAckTlSync`)). Tabs: `BRD`, `SRS`, `Radar (n)`.

- [ ] **Step 1: Write failing tests**: page shows ring, matrix cells (one filled, one empty with matching labels), CSV link href equals `traceCsvUrl`; changing the environment refetches with `env=`; sync button calls `mutate` and a rejected sync shows the Italian error and keeps the list; the diff dialog lists added/changed/removed codes; users without `edit:tl_feature` see no "Sincronizza"; `readiness: null` shows "—" not "NaN%".
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement**; the stacked bar is a flex row of segments with `style={{ width }}` computed from counts, never dividing by zero.
- [ ] **Step 4: Run** the new tests and `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): add traceability detail page with summary and sync`.

### Task 5: Requirement list, expandable rows, chain graphic

**Files:**
- Create: `trace/RequirementTable.tsx`, `RequirementRow.tsx`, `ChainGraph.tsx`, `RequirementFilters.tsx` (+ tests)

**Interfaces:**
- Consumes `TlTraceRequirement[]`, `env`.
- Produces `RequirementTable({ requirements, kind: "brd"|"srs", canEdit, onEdit })` with filters (`RequirementFilters`: importance multi-select, coverage `SegmentedControl` Tutti/Coperti/Non coperti/Da rivedere, text search on code/title); a row shows code, title, importance badge, F/NF badge (SRS), coverage badge with text, test-type chips, satisfaction percent with a text state, and badges "Non presente nel documento", "ID non standard", "Test da rivedere", "Esclusa"; click or Enter toggles the expanded area (`aria-expanded`); expanded area: `ChainGraph`, full description/notes, Jira issue, scenario list (code `scenario_tag`, title, status tag, last status per env, link to `/test-lifecycle/{feature_id}`).
- `ChainGraph({ requirement })`: SVG with up to five nodes left-to-right BRD → SRS → feature → scenario → risultato; each node a rounded rect with text and a tone fill (`coverageTone`/`resultTone`) plus a shape cue (check / warning / x), lines between nodes, horizontal scroll on narrow widths, `role="img"` with an `aria-label` summarising the chain; missing links render as dashed "Nessuno SRS" / "Nessuno scenario" nodes, never blank.

- [ ] **Step 1: Write failing tests**: row expands and collapses; a requirement with no scenarios and no result shows the dashed nodes and "—" instead of a percent; filters narrow the list (importance MUST only; text "BRD_03"); the "Non presente nel documento" badge appears for `doc_state="missing_in_document"`; the scenario link points to the feature page; chain `aria-label` mentions the code and the coverage text.
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement**; keep `ChainGraph` a pure function of the requirement.
- [ ] **Step 4: Run** new tests, the detail page test, `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): add requirement list with chain graphic`.

### Task 6: Documents and requirement editing

**Files:**
- Create: `trace/DocumentsDialog.tsx`, `RequirementFormDialog.tsx`, `LinkSuggestions.tsx` (+ tests)

**Interfaces:**
- Consumes the Task 1 mutation hooks.
- Produces `DocumentsDialog({ scope, documents, open, onClose })` (add a BRD or SRS Confluence URL with "Importa", list with "Sincronizza"/"Rimuovi", Italian errors from `apiErrorMessage`); `RequirementFormDialog({ scopeId, prefix, requirement?, open, onClose })` (create/edit manual requirements: code with the prefix prefilled, title, description, importance, kind, F/NF for SRS, Jira issue; document-origin requirements open a restricted form: waive toggle with reason, SRS→BRD multi-select, acknowledge button, code field only when `nonstandard_code`); `LinkSuggestions({ scopeId })` (list "SRS-05 cita BRD-03 → Collega", plus "Collega tutti", via `useSetTlRequirementLinks`; nothing automatic). All write controls inside `Gate action="edit:tl_feature"`.

- [ ] **Step 1: Write failing tests**: importing a URL calls `useAddTlDocument` then the sync; a server 409 (wrong prefix) shows its message; creating a manual BRD with an invalid code shows "Il codice deve iniziare con PFM-1_"; the restricted form hides title/description for document requirements; "Collega" sends the suggested links; non-editors see none of these dialogs' triggers.
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement** and wire the dialogs to the detail page header and the row "Modifica" action.
- [ ] **Step 4: Run** the new tests, detail page and table tests. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): manage requirement documents and manual requirements`.

### Task 7: Requirement picker in the scenario editor

**Files:**
- Modify: `src/components/test-lifecycle/ScenarioTagsEditor.tsx`, `ScenarioCard.tsx` (+ their tests)
- Create: `src/components/test-lifecycle/RequirementPicker.tsx` (+ test)

**Interfaces:**
- Consumes `useTlTraceDetail(scopeId)` (only requirements: `code`, `title`, `kind`).
- Produces `RequirementPicker({ scopeId, value, readOnly, onChange })` (combobox listing the scope's requirements by "code — title", adds `code` as a tag using the existing `addCustomTag` from `@/lib/test-lifecycle`, never replaces the other tags; chips for requirement tags show the title on hover and a warning icon "Requisito sconosciuto" for tags matching `^[A-Za-z0-9]+-\d+_(BRD|SRS)_\d{2,}$` that are not in the list). `ScenarioCard` gets `scopeId` from the feature and renders the picker only when the scope has requirements.

- [ ] **Step 1: Write failing tests**: picking a requirement appends its code to `extra_tags` and keeps `runnable` and a custom tag; an already present code is not duplicated; a tag matching the pattern but absent from the list shows the warning; read-only mode renders chips without the combobox; no requirements → picker not rendered.
- [ ] **Step 2: Run** the new/changed tests. Expected: FAIL.
- [ ] **Step 3: Implement**; update `vi.mock("@/hooks/useTestLifecycle")` in the page and card tests to include `useTlTraceDetail`.
- [ ] **Step 4: Run** `pnpm exec vitest run src/components/test-lifecycle "src/app/(portal)/test-lifecycle"`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): pick requirements from the scenario editor`.

### Task 8: Radar tab, guide and final verification

**Files:**
- Create: `trace/RadarPanel.tsx` (+ test)
- Modify: `src/app/(portal)/test-lifecycle/guida/page.tsx` (+ test)

**Interfaces:**
- Produces `RadarPanel({ findings })` grouped by kind with Italian titles ("Tag senza requisito", "Requisiti senza test", "Copertura non valida", "Non più nel documento", "Modificati nel documento", "SRS senza BRD", "ID non standard", "Test da rivedere"), each finding a line with the code and a link to the requirement row (anchor) or the scenario/feature; empty state "Nessuna incoerenza".
- Guide: a section "Tracciabilità dei requisiti" explaining prefix, tag format, how coverage and the percentage are computed (published vs planned, skip/broken do not count, not-run lowers the percentage), the sync and the radar.

- [ ] **Step 1: Write failing tests**: findings grouped and counted; empty state; each finding links correctly; guide shows the new section heading and the tag example `@PFM-1_BRD_03`.
- [ ] **Step 2: Run** the new tests. Expected: FAIL.
- [ ] **Step 3: Implement**; the detail page's Radar tab title shows the count.
- [ ] **Step 4: Run** the full gate: `pnpm exec vitest run`, `pnpm lint`, `npx tsc --noEmit`. Expected: all green; report any pre-existing failure by name.
- [ ] **Step 5: Run the app once** against the local backend (or note that it was not checked in the browser), open the cards and detail pages in light and dark, and list anything not verified.
- [ ] **Step 6: Commit** (ask): `feat(test-lifecycle): add traceability radar and guide`.
