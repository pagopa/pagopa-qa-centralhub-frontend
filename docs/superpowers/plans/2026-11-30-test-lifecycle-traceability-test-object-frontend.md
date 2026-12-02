# Traceability by test object — frontend implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cards and detail by test object, scope form linked to a test object, initiative filter/summary, documents panel, environment selector with *Tutti*, and a fixed import dialog.

**Architecture:** Same components as the first version, re-keyed from `scopeId` to `testObjectId`; new hooks for test objects; the scope manager swaps three fields for one select.

**Tech Stack:** Next.js (app router), React, TanStack Query, Vitest + Testing Library, `@base-ui/react` dialog wrappers in `src/components/ui`.

**Spec:** `docs/superpowers/specs/2026-11-30-test-lifecycle-traceability-test-object-design.md`. Backend plan: `2026-11-30-test-lifecycle-traceability-test-object-backend.md` (endpoints and field names below are defined there; this plan depends on it being merged and deployed first).

Run from `/Users/andrea.ferracci/projects/pagopa-qa-centralhub-frontend`. New branch `feat/test-lifecycle-test-object` from an up-to-date `main`. Commits are prepared, never created or pushed without the user's explicit confirmation; no AI attribution trailers. Code, comments, test names in English; UI copy in Italian like the existing screens. Run Vitest on a quiet machine (heavy parallel jobs make tests time out); hook mocks must include every hook used by mounted components; respect the ESLint rule `react-hooks/set-state-in-effect`.

## Global Constraints

- Routes: cards `/test-lifecycle/tracciabilita`, detail `/test-lifecycle/tracciabilita/[testObjectId]` (the `[scopeId]` folder is renamed).
- Environment options (label → value): `Automatico` → `null`, `DEV`, `UAT`, `PROD`, `Tutti` → `ALL`.
- Scope form field label: `A quale test object è collegato questo ambito?`.
- Removed from the UI: scope fields "Prefisso requisiti", "Iniziativa di tracciabilità", "Ambiente di riferimento" and the `env` query parameter on traceability calls.
- Query keys under `["tl","trace"]` keep being invalidated by scope create/update and by the test-object patch.

## Review Focus

- Test object with no scenarios/results: card and detail render without NaN, empty states are readable.
- A document that needs an explicit initiative: the import dialog asks for it and retries.
- A requirement of a test object with a single initiative: the initiative filter is hidden or neutral, not an empty select.
- *Tutti* with a single environment available: shows that one environment, no empty columns.
- Viewer without edit permission: environment selector read-only, no document actions.
- Import dialog at a short viewport height: the footer buttons never overlap the content.

---

### Task 1: Types, hooks, routes

**Files:**
- Modify: `src/types/test-lifecycle.ts`, `src/hooks/useTestLifecycle.ts`, `src/lib/traceability.ts`, `src/hooks/useTestLifecycleTrace.test.tsx`, nav-config if it links to the detail
- Rename: `src/app/(portal)/test-lifecycle/tracciabilita/[scopeId]/` → `[testObjectId]/`
- Test: `src/hooks/useTestLifecycleTrace.test.tsx`

**Interfaces:**
- Produces (types): `TlTestObject {id: string | null; name: string; scope_count: number; reference_env?: string | null}`; `TlScope.test_object_id`, `TlScope.test_object` (remove `requirement_prefix`, `requirement_scope_id`, `reference_env`); `TlTraceCard {test_object_id, name, initiatives: string[], …}`; `TlTraceDetail {test_object_id, name, reference_env, initiative_summaries: TlInitiativeSummary[], …}` (the card keeps `initiatives: string[]`); `TlTraceRequirement {initiative, env_states: Record<string, string>, …}`; `TlRequirementDocument.initiative`.
- Produces (hooks): `useTlTestObjects()` (GET `/test-objects`), `usePatchTlTestObject()` (PATCH `/test-objects/{id}` with `{reference_env}` and/or `{name}`; only the fields sent change; invalidates `["tl","trace"]`), `useTlTraceCards()`, `useTlTraceDetail(testObjectId)`, `useTlSyncs(testObjectId)`, `useTlRequirements(scopeId)` (unchanged URL, `/scopes/{id}/requirements`), `useAddTlDocument()` / `useSyncTlDocument()` accept an optional `initiative`, `useCreateTlRequirement()` posts to `/test-objects/{id}/requirements`. `traceCsvUrl(testObjectId)`.

- [ ] **Step 1: Write failing hook tests**: `useTlTestObjects calls /test-objects`; `usePatchTlTestObject sends reference_env and invalidates trace queries`; `useTlTraceDetail calls /traceability/{id} without env`; `useAddTlDocument sends initiative when given`.
- [ ] **Step 2: Run** `npx vitest run src/hooks/useTestLifecycleTrace.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement** types/hooks, rename the route folder (use `git mv`), update imports and `traceCsvUrl`.
- [ ] **Step 4: Run** the same test — Expected: PASS. `npx tsc --noEmit` will list the components to fix in later tasks; do not fix them here.
- [ ] **Step 5: Commit** `feat(test-lifecycle): re-key traceability hooks and types by test object`.

---

### Task 2: Scope manager — link to a test object

**Files:**
- Modify: `src/components/test-lifecycle/ScopeManagerDialog.tsx` and `.test.tsx`, `src/components/test-lifecycle/ScopeOverview.tsx` if it shows prefix, `src/app/(portal)/test-lifecycle/page.tsx` / `[id]/page.tsx` where `requirement_prefix` is read

**Interfaces:**
- Consumes: `useTlTestObjects()`, `TlScope.test_object`.
- Produces: the scope form sends `test_object: string | null` (name) on create/update.

- [ ] **Step 1: Write failing tests**: `shows the test object select with the candidate names`; `selecting a test object sends test_object on save`; `clearing the select sends null`; `does not render prefix, initiative or reference environment fields`; `shows the helper text that several scopes can share a test object`.
- [ ] **Step 2: Run** `npx vitest run src/components/test-lifecycle/ScopeManagerDialog.test.tsx` — Expected: FAIL.
- [ ] **Step 3: Implement**: a select under "Componente Jira" labelled `A quale test object è collegato questo ambito?`, first option `Nessuno`, helper `Più ambiti possono essere collegati allo stesso test object.`; remove the three old fields and their state.
- [ ] **Step 4: Run** the test — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): link a scope to a test object`.

---

### Task 3: Cards page by test object

**Files:**
- Modify: `src/app/(portal)/test-lifecycle/tracciabilita/page.tsx`, `src/components/test-lifecycle/trace/TraceCard.tsx` and `.test.tsx`, `src/components/test-lifecycle/trace/fixtures.ts`

- [ ] **Step 1: Write failing tests**: `TraceCard shows the test object name and its initiative chips`; `TraceCard links to /test-lifecycle/tracciabilita/<test_object_id>`; `cards page lists one card per test object`; `cards page shows an empty state when no test object has requirements`.
- [ ] **Step 2: Run** `npx vitest run src/components/test-lifecycle/trace/TraceCard.test.tsx "src/app/(portal)/test-lifecycle/tracciabilita"` — Expected: FAIL.
- [ ] **Step 3: Implement**: replace `prefix` with the list of initiative chips (mono font, max 3 then `+N`), update fixtures.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): one traceability card per test object`.

---

### Task 4: Detail — initiatives, environment selector, per-environment states

**Files:**
- Modify: `src/app/(portal)/test-lifecycle/tracciabilita/[testObjectId]/page.tsx` and `page.test.tsx`, `trace/RequirementFilters.tsx`, `trace/RequirementTable.tsx`, `trace/RequirementRow.tsx`, `trace/SummaryStrip.tsx` (+ tests), new `trace/InitiativeStrip.tsx` (+ test)

**Interfaces:**
- Produces: `InitiativeStrip({initiatives: TlInitiativeSummary[], selected: string | null, onSelect})` fed with `detail.initiative_summaries` — a chip row `Tutte · PFM-1 · PFM-X` each with readiness %, hidden when there is a single initiative. `RequirementFilters` gains `initiative` in its filter state; rows and the table filter on `requirement.initiative`. Environment select options per the constraints; the value is `detail.reference_env`; for editors `onChange` calls `usePatchTlTestObject`, viewers get a disabled select. With `ALL` selected the table shows one state badge per available environment (from `env_states`), otherwise the single environment's state as today.

- [ ] **Step 1: Write failing tests**: `InitiativeStrip is hidden with one initiative`; `selecting an initiative filters the requirement table`; `header shows the test object name and the contributing scopes`; `environment select offers Automatico, DEV, UAT, PROD, Tutti`; `changing the environment patches the test object`; `viewer sees a disabled environment select`; `Tutti shows a badge per available environment`; `Tutti with one environment shows only that one`.
- [ ] **Step 2: Run** `npx vitest run "src/app/(portal)/test-lifecycle/tracciabilita" src/components/test-lifecycle/trace` — Expected: FAIL.
- [ ] **Step 3: Implement** (the prefix line under the title goes away; use `usePatchTlTestObject`; no state set in effects).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): initiatives and environment choice in the traceability detail`.

---

### Task 5: Documents panel and import dialog

**Files:**
- Modify: `src/components/test-lifecycle/trace/SyncBar.tsx` and `.test.tsx`, `trace/DocumentsDialog.tsx` and `.test.tsx`, `src/components/ui/dialog.tsx` only if the fix belongs there
- Create: `trace/DocumentsPanel.tsx` (+ test)

**Interfaces:**
- Produces: `DocumentsPanel({documents, canEdit, syncingId, onSync, onRemove?})` — a collapsible popover opened by the `N documenti` button in `SyncBar`; one row per document: title (link), type (`BRD`/`SRS`), initiative, `N requisiti`, last sync date, `Sincronizza` and, for editors, `Rimuovi`. `SyncBar` shows `N documenti`, the pending-changes badge and `Sincronizza tutti` instead of the single title. `DocumentsDialog` keeps import/remove but, when the API answers `initiative_required` or `initiative_mismatch` (409/422 with that `code`), shows an `Iniziativa` input (placeholder `PFM-1`, prefilled with nothing) and retries the sync with it (`initiative` in the sync body).
- Bug fix (spec point 5): the dialog footer overlaps the form. Reproduce in the browser pane at the dialog's real size (open the detail page against the local dev server) and fix the layout so the body scrolls (`max-h-[85vh] overflow-y-auto` on the body wrapper) while the footer stays below it without overlap.

- [ ] **Step 1: Write failing tests**: `SyncBar shows the document count instead of a single title`; `DocumentsPanel lists title, type, initiative, count and last sync per document`; `Sincronizza tutti syncs every document`; `viewer sees no Rimuovi`; `import shows the initiative field after an initiative_required error and retries with it`; `dialog footer is rendered after the scrollable body` (structure assertion: body wrapper has the overflow class and the footer is a sibling after it).
- [ ] **Step 2: Run** `npx vitest run src/components/test-lifecycle/trace` — Expected: FAIL.
- [ ] **Step 3: Implement**, then verify the overlap fix visually: start the dev server through `preview_start`, open the Documenti dialog, take a screenshot at default and at a short window height (`resize_window`), and record what was seen in the ledger.
- [ ] **Step 4: Run** the tests — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): documents panel and import dialog layout fix`.

---

### Task 6: Requirement form, scenario editor, guide

**Files:**
- Modify: `src/components/test-lifecycle/trace/RequirementFormDialog.tsx` and `.test.tsx`, `trace/LinkSuggestions.tsx` and `.test.tsx` (id prop), `RequirementPicker.tsx` and `.test.tsx`, `ScenarioCard.tsx` and `.test.tsx`, `src/app/(portal)/guida/page.tsx` and its test

- [ ] **Step 1: Write failing tests**: `form posts to the test object and shows the initiative derived from the typed code`; `form shows a hint when the code does not match the standard format`; `picker still lists the requirements of the scope's test object`; `scenario editor hides the picker when the scope has no test object`; `guide explains test objects and that initiatives come from the imported documents`.
- [ ] **Step 2: Run** `npx vitest run src/components/test-lifecycle src/app/(portal)/guida` — Expected: FAIL.
- [ ] **Step 3: Implement**; the form's code field drops the prefix hint and the initiative line is computed with a small helper `initiativeOf(code)` in `src/lib/traceability.ts` (same regex as the backend).
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): requirement form and guide for test objects`.

---

### Task 7: Whole-suite verification

- [ ] **Step 1:** `npx tsc --noEmit` — Expected: no errors.
- [ ] **Step 2:** `npx eslint src` — Expected: clean.
- [ ] **Step 3:** `npx vitest run` (alone, quiet machine) — Expected: all pass; name any failure.
- [ ] **Step 4:** with the backend running locally, open the cards and the detail pages in the browser pane and check: scope linked to a test object, card per test object, initiative chips, environment selector with *Tutti*, documents panel, import dialog.
- [ ] **Step 5:** prepare commit and PR texts (repo template) for the user; do not commit or push.
