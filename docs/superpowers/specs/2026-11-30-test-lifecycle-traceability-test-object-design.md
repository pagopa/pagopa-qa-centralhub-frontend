# Traceability by test object — design

Follows [2026-11-28-test-lifecycle-traceability-design.md](2026-11-28-test-lifecycle-traceability-design.md).
Status: draft for approval. Date: 2026-11-30.

## Why

The first version made the *scope* the unit of traceability and put the initiative prefix (`PFM-1`) on
the scope. Functional testing showed this is wrong: a component under test (a *test object*, e.g. POS)
is built by one initiative and later evolved by others (`PFM-X`, …); the prefix is not even stable. The
same test object is also tested by several scopes (POS integration, POS e2e). So:

- the stable unit is the **test object**;
- an **initiative** is something the requirement documents *carry*, not something the scope declares;
- several scopes can feed the same test object.

## Goals

- A scope is linked to a test object (picked from a list), not to a prefix or to another scope.
- Requirements, documents and syncs belong to the test object. Initiatives are derived from the
  documents.
- Coverage and results are computed only on the **latest run** (see below).
- The documents of a test object are easy to browse, and the import dialog renders correctly.

## Non-goals

- No master-data screen for test objects (they come from existing data).
- No change to the requirement tag format (`@PFM-1_BRD_03`), nor to coverage states, readiness or the
  Confluence parser.
- No per-initiative document uniqueness beyond "one BRD per initiative".

## Decisions

### 1. Test object as the unit
- New table `tl_test_objects` (`id`, `name` unique case-insensitive, `reference_env` nullable).
  A row is created the first time a scope or the traceability picks that name.
- Candidate names (the dropdown): distinct `test_object` of `qachub.test_suites` ∪ non-null
  `test_object` of Status Page applications. Selection only, no free text.
- `tl_scopes.test_object_id` (nullable FK, ON DELETE SET NULL) **replaces** `requirement_prefix` and
  `requirement_scope_id` (both dropped; the self-link was merged a few days earlier, nothing uses it yet, so the
  migration simply drops it).
- `tl_requirements`, `tl_requirement_documents`, `tl_requirement_syncs`: `scope_id` becomes
  `test_object_id` (data migration: the scope's test object; scopes with requirements but no test
  object get one created from the scope name — only PFM-1 on "POS e2e" exists today).
- Tagged scenarios of a test object = scenarios of every scope linked to it (as the contributor logic
  already does).
- Scope form: field "A quale test object è collegato questo ambito?" (dropdown, optional).
- `reference_env` moves from the scope to the test object, chosen in the traceability detail (the
  environment selector already there). Options: Automatico (highest of PROD, UAT, DEV with results),
  DEV, UAT, PROD, Tutti. *Tutti* = the detail shows the three environments side by side; the card ring
  uses the automatic one.

### 2. Initiatives are derived
- Initiative of a requirement = the prefix of its code (`PFM-1` of `PFM-1_BRD_03`). No table.
- Initiative of a document = most frequent standard prefix among its parsed codes; otherwise the
  bracketed id in the page title (`[PFM-1 …]`); otherwise the import dialog asks for it.
- Free-text SRS ids get the placeholder `<initiative>_X_<slug>` as today, using the document initiative.
- One BRD per (test object, initiative): a second BRD whose codes belong to an initiative that already
  has one is rejected at sync with a clear message (remove the old one first); BRDs of other
  initiatives coexist. SRS documents stay many.
- Manual requirement: the code (typed in full) decides the initiative; the form validates its format.

### 3. Page structure
- Cards page: one card per test object (ring, test-type chips, readiness, review flag as today).
  Test objects without scopes or requirements are not listed.
- Detail page `/test-lifecycle/tracciabilita/[testObjectId]`: requirements grouped by initiative with an
  initiative filter; a small per-initiative coverage next to the global figure (the global one mixes
  initiatives). Header lists the contributing scopes.
- Documents: the bar shows "N documenti" plus a panel (popover) listing, per document: title (link),
  type, initiative, requirement count, last sync, sync / remove actions. "Sincronizza tutti" in the bar.
- The documents dialog layout is fixed (footer buttons currently overlay the content).

### 4. Latest run only
- For a test object, an environment and a test type, take the **most recent run** of that suite
  (`test_runs` by `timestamp_start`, same `test_object`/`test_type`/`env`). Only the executions of that
  run feed the results.
- A requirement's pool scenario that is **absent from that run** counts as "not run" (lowers
  satisfaction, as a scenario with no result does today). An older passing result is never used.
- Tests carrying only the requirement tag (external) are read from the same latest run.
- Result rows keep `run_id`, `run_at` and the Allure link of that run.
- Reference environment default stays "highest with results", now judged on latest runs.

## Approaches considered

1. **Test-object table with requirements hanging on it (chosen).** Clean; matches the domain; costs a
   migration of three tables.
2. Keep requirements on one "anchor" scope and let others point to it. Smallest change, but it is the
   workaround that produced the problem: the anchor is arbitrary and renaming/deleting it breaks the rest.
3. Store the test-object name as a string on scope and requirements. No migration of keys, but no
   referential integrity and renames drift.

## Migration and compatibility

- Alembic migration: create `tl_test_objects`, add/fill `test_object_id`, drop `scope_id` columns,
  drop `requirement_prefix`, `requirement_scope_id`, `reference_env` from `tl_scopes`.
- API: scope create/update take `test_object_id`; traceability endpoints are keyed by test object;
  OpenAPI regenerated. The frontend is updated in lockstep (not released separately).
- The Confluence parser fix (importance from the status badge) is independent and ships first.

## Left to the builder

Exact endpoint names, the initiative-inference tie-breaks, the popover vs. side panel for documents, and
the Italian copy, following the existing screens.

## Open call to confirm

- `reference_env` moves to the test object (it was a scope field); the detail selector persists it for
  editors and drives the cards too; the `env` query parameter is removed from the traceability API.
- The candidate list comes from suites ∪ Status Page applications.
