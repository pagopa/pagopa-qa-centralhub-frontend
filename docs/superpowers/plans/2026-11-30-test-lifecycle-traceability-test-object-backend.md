# Traceability by test object — backend implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the *test object* the unit of requirements traceability (requirements, documents, syncs, cards), derive initiatives from the imported documents, and compute results only from the latest run.

**Architecture:** New table `tl_test_objects`; `tl_scopes.test_object_id` replaces prefix and scope link; the three requirement tables move from `scope_id` to `test_object_id`. Services keep their shape and are re-keyed. Results read only the latest `test_runs` row per (test type, env) of the test object.

**Tech Stack:** FastAPI, SQLAlchemy 2 async, Alembic, pytest against local Postgres (`tests/_db.py`).

**Spec:** `docs/superpowers/specs/2026-11-30-test-lifecycle-traceability-test-object-design.md` (frontend repo). Earlier spec: `2026-11-28-test-lifecycle-traceability-design.md`.

Run from `/Users/andrea.ferracci/projects/pagopa-qa-centralhub-backend`. New branch `feat/test-lifecycle-test-object` from an up-to-date `main` (`git pull --ff-only`). Commits are prepared, never pushed or created without the user's explicit confirmation; no AI attribution trailers; English only in code/comments/messages visible in the repo (user-facing API messages stay Italian like the existing ones).

## Global Constraints

- Requirement tag format unchanged: `CODE_RE = ^([A-Za-z0-9]+-\d+)_(BRD|SRS)_(\d{2,})$`; initiative = group 1 as written.
- Code uniqueness stays global and case-insensitive (`uq_tl_requirements_code_lower`).
- Coverage states, readiness, satisfaction rules and the Confluence parser are unchanged.
- `reference_env` values: NULL (automatic), `DEV`, `UAT`, `PROD`, `ALL`.
- Latest run: per (test object, test type, env) the `test_runs` row with the greatest `timestamp_start` (nulls last), across all suite versions; only its executions count.
- Test-object names compare case-insensitively.
- Existing API error shapes are kept (`{"code": ..., "message": ...}`).

## Review Focus

- A test object whose scopes have no scenarios, or whose requirements have no results: no crash, `0%`/`none` states.
- Two runs of the same suite and env: only the newer counts; a scenario passed in the older run only is "not run".
- Same scenario tags in runs of different test types: each test type uses its own latest run.
- A document whose codes mix initiatives: initiative = most frequent; others produce a warning, not a failure.
- Migration with the real situation (one scope with prefix `PFM-1`, 14 BRD requirements, one document, scope "POS e2e") and with scopes without requirements.
- Renaming a scope's test object: requirements stay with the test object, not the scope.

---

### Task 1: Schema, models, migration

**Files:**
- Create: `alembic/versions/0049_requirements_by_test_object.py`
- Modify: `app/models/test_lifecycle.py` (TlScope, TlRequirement, TlRequirementDocument, TlRequirementSync; new `TlTestObject`)
- Test: `tests/test_tl_test_object_models.py`

**Interfaces:**
- Produces: `TlTestObject(id, name, reference_env, created_at, updated_at)`; `TlScope.test_object_id: UUID | None` (FK `tl_test_objects.id` ON DELETE SET NULL); `TlRequirement.test_object_id`, `TlRequirementDocument.test_object_id`, `TlRequirementSync.test_object_id` (non-null FK, ON DELETE CASCADE); `TlRequirementDocument.initiative: str | None` (String(32)). Removed: `TlScope.requirement_prefix`, `requirement_scope_id`, `reference_env`, and the `scope_id` columns of the three requirement tables.

- [ ] **Step 1: Write failing model tests** in `tests/test_tl_test_object_models.py`: `test_test_object_name_is_unique_case_insensitive` (inserting `POS` then `pos` raises IntegrityError); `test_reference_env_check` (`ALL`/`DEV` ok, `FOO` fails); `test_deleting_test_object_cascades_requirements` and `test_deleting_test_object_nulls_scope_link`; `test_scope_has_no_prefix_columns` (attribute absent on `TlScope`).
- [ ] **Step 2: Run** `python -m pytest tests/test_tl_test_object_models.py -v` — Expected: FAIL (`TlTestObject` missing).
- [ ] **Step 3: Implement models**: unique index `uq_tl_test_objects_name_lower` on `lower(name)`; CHECK `ck_tl_test_objects_reference_env`; index `ix_*_test_object` replacing the scope indexes. Delete the old CHECKs/indexes of prefix and link from `TlScope`.
- [ ] **Step 4: Write migration 0049** (down_revision `0048`): create table; add nullable `test_object_id` columns; data step: for each scope that owns requirements/documents/syncs or has a prefix, create a test object named after the scope `name` (case-insensitive reuse if it already exists) with `reference_env` copied (only when it is one of the allowed values), set `scopes.test_object_id`, fill the three tables from their `scope_id`; scopes with `requirement_scope_id` take the target's test object; set `documents.initiative` to the scope's prefix; then set NOT NULL, drop old FKs/indexes/columns/CHECKs (`ck_tl_scopes_*`, `uq_tl_scopes_requirement_prefix_lower`). `downgrade()` restores the columns best-effort (prefix = initiative of the first document) and is tested only for running without error.
- [ ] **Step 5: Add** `test_migration_moves_requirements_to_test_object` to the test file: build the pre-migration state with raw SQL on a scratch schema copy is impractical, so run `alembic upgrade 0048`, insert the PFM-1 situation by SQL, run `alembic upgrade 0049`, assert the requirements, document (`initiative = 'PFM-1'`) and scope all point to one test object named after the scope; then `alembic downgrade 0048` runs. Use the repo's existing migration-test helper if present (see `tests/test_tl_requirement_models.py`), otherwise the `alembic.command` API against the test DB.
- [ ] **Step 6: Run** the new tests — Expected: PASS. Run `python -m pytest tests -q -x -k "tl_"` and read failures: the services still use `scope_id`; those failures are fixed by Tasks 2–5, so only confirm the new tests pass here.
- [ ] **Step 7: Commit** (prepare, do not run without confirmation): `feat(test-lifecycle): add test objects and move requirements under them`.

---

### Task 2: Test objects service/API and scope link

**Files:**
- Create: `app/services/test_lifecycle/test_objects.py`, `app/api/v1/test_lifecycle_test_objects.py` (included in `router.py` under `/test-lifecycle`)
- Modify: `app/services/test_lifecycle/scopes.py` (remove prefix and `_check_link`/`ScopeLinkError`/prefix-conflict logic), `app/api/v1/test_lifecycle.py` (remove `_link_invalid`, prefix errors), `app/schemas/test_lifecycle.py` (scope Create/Update/Out), `app/models` imports
- Test: `tests/test_tl_test_objects.py`; update `tests/test_tl_scopes.py`, `tests/test_tl_scope_rename.py`; delete `tests/test_tl_scope_link.py` and `tests/test_tl_scope_requirements_fields.py` (replaced)

**Interfaces:**
- Produces:
  - `async def list_candidates(db) -> list[TlTestObjectOut]` — union of distinct `qachub.test_suites.test_object`, non-null `sp_applications.test_object` and existing `tl_test_objects.name`, case-insensitive de-duplicated (first spelling wins, existing row spelling preferred); each item `{id: UUID | None, name: str, scope_count: int}`.
  - `async def ensure(db, name: str) -> TlTestObject` — get or create by case-insensitive name; raises `TestObjectUnknownError` if `name` is not among the candidates.
  - `async def set_reference_env(db, test_object_id, env: str | None) -> TlTestObjectOut`.
  - Scope schemas: `test_object: str | None` on Create/Update (a candidate name; `None` clears), `test_object_id` and `test_object` (name) on Out. No prefix/link/env fields.
  - Endpoints: `GET /test-lifecycle/test-objects`, `PATCH /test-lifecycle/test-objects/{id}` body `{reference_env}` (`422` on a bad value, `404` if missing).

- [ ] **Step 1: Write failing tests** `tests/test_tl_test_objects.py`: `test_candidates_merge_suites_and_status_page_names`; `test_candidates_dedupe_case_insensitive`; `test_scope_create_with_test_object_creates_row_once`; `test_scope_update_changes_and_clears_test_object`; `test_unknown_test_object_name_is_422`; `test_two_scopes_share_one_test_object`; `test_patch_reference_env_accepts_all_and_rejects_foo`; `test_scope_out_carries_test_object_name`.
- [ ] **Step 2: Run** them — Expected: FAIL.
- [ ] **Step 3: Implement** the service and endpoints; in `scopes.py` replace the prefix/link handling with `ensure()` on create/update (clearing sets `test_object_id = None`). Remove the dead code and the now-obsolete tests listed above.
- [ ] **Step 4: Run** `python -m pytest tests/test_tl_test_objects.py tests/test_tl_scopes.py tests/test_tl_scope_rename.py -v` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): link scopes to a test object`.

---

### Task 3: Requirements keyed by test object, with initiative

**Files:**
- Modify: `app/services/test_lifecycle/requirements.py`, `app/schemas/test_lifecycle.py` (`TlRequirementOut.initiative`, `TlRequirementCreate` unchanged), `app/api/v1/test_lifecycle_traceability.py`
- Test: update `tests/test_tl_requirements.py`

**Interfaces:**
- Produces: `initiative_of(code: str) -> str | None` (group 1 of `CODE_RE`, else `None`); `list_requirements(db, test_object_id)`, `create_requirement(db, test_object_id, data)`; `list_requirements_for_scope(db, scope_id)` (empty when the scope has no test object) used by the scenario editor; `TlRequirementOut.initiative: str | None`.
- Endpoints: `GET/POST /test-objects/{test_object_id}/requirements`; `GET /scopes/{scope_id}/requirements` kept (resolves through the scope). `check_code(code, kind)` no longer takes a prefix: validates format and that `_BRD_`/`_SRS_` matches `kind`. `ScopeWithoutPrefixError` is removed. `is_standard_code(code)` drops its prefix argument; `nonstandard_code` = origin document and code not matching `CODE_RE`.

- [ ] **Step 1: Write failing tests**: `test_initiative_of_standard_and_placeholder_codes` (`PFM-1_BRD_03` → `PFM-1`, `FOO` → None); `test_create_requirement_derives_initiative_from_code`; `test_create_requirement_rejects_kind_mismatch`; `test_two_initiatives_coexist_in_one_test_object`; `test_scope_requirements_come_from_its_test_object`; `test_scope_without_test_object_has_no_requirements`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** by renaming `scope_id` → `test_object_id` throughout `requirements.py`, dropping prefix parameters, and filling `initiative` in `to_out`. `_link_maps` and `set_links` check "same test object".
- [ ] **Step 4: Run** `python -m pytest tests/test_tl_requirements.py -v` — Expected: PASS.
- [ ] **Step 5: Commit** `refactor(test-lifecycle): key requirements by test object`.

---

### Task 4: Documents and sync with inferred initiative

**Files:**
- Modify: `app/services/test_lifecycle/requirement_sync.py`, `app/schemas/test_lifecycle.py` (`TlDocumentCreate.initiative: str | None`, `TlSyncRequest.initiative: str | None`, `TlDocumentOut.initiative`), `app/api/v1/test_lifecycle_traceability.py` (`/test-objects/{id}/documents|syncs|link-suggestions`; `DocumentScopeError` → removed)
- Test: update `tests/test_tl_requirement_sync.py`

**Interfaces:**
- Produces: `infer_initiative(parsed: ParsedDocument, title: str | None) -> str | None` — most frequent standard prefix among parsed codes (ties: the one of the first code); else the id inside a leading bracket of the title (`\[\s*([A-Za-z0-9]+-\d+)`); else `None`. `sync_document(db, document_id, actor, initiative: str | None = None)`: uses, in order, the explicit value, `document.initiative`, the inferred one; stores it on the document; if none → `SyncRejectedError(422, code "initiative_required", "Indica l'iniziativa del documento")`. For a BRD, if another BRD of the same test object already has that initiative → `SyncRejectedError(conflict=True)` with message naming the initiative. Codes whose prefix differs from the initiative produce a parser warning (as today), not a failure. Placeholder codes become `<initiative>_X_<slug>`.
- Tagged-code scan (`_tagged_codes`) and link suggestions run over the test object's scopes (`scopes where test_object_id = X`).

- [ ] **Step 1: Write failing tests**: `test_infer_initiative_majority_and_title_fallback`; `test_sync_sets_document_initiative`; `test_sync_requires_initiative_when_not_inferable` (422 `initiative_required`, then succeeds with explicit `initiative`); `test_second_brd_same_initiative_is_rejected`; `test_brd_of_another_initiative_coexists`; `test_srs_placeholder_uses_document_initiative`; `test_mixed_initiative_codes_warn`; `test_tagged_codes_include_every_scope_of_the_test_object`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** `add_document` takes `(db, test_object_id, kind, url, initiative=None)` and no longer requires a prefix; it keeps one document per (test object, confluence page id) and no longer replaces a BRD on a new link.
- [ ] **Step 4: Run** `python -m pytest tests/test_tl_requirement_sync.py tests/test_tl_requirement_parser.py -v` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): infer the initiative from the imported document`.

---

### Task 5: Latest-run results

**Files:**
- Modify: `app/services/test_lifecycle/traceability.py` (`collect_tagged_scenarios`, `resolve_env`, `results_by_requirement`, `TraceResults`)
- Test: update `tests/test_tl_traceability_coverage.py`, `tests/test_tl_traceability_results.py`

**Interfaces:**
- Produces:
  - `collect_tagged_scenarios(db, test_object_id)` — scenarios of every scope with that test object (replaces `initiative_scope_ids`).
  - `async def latest_run_ids(db, test_object_name: str) -> dict[tuple[str, str], uuid.UUID]` — key `(test_type, env)`, value run id (greatest `timestamp_start`, nulls last, ties by id), joining `test_runs` to `test_suites` on `lower(test_object)`.
  - `results_by_requirement(db, test_object_id, env: str | None = None, *, refs=None, hub_tags=None) -> TraceResults` with `TraceResults.by_env: dict[str, dict[str, RequirementResult]]` (one result map per environment present in the latest runs), `env` (chosen), `envs`, and `by_code` = `by_env[env]`. Executions are read with `nrt._executions(db, tags, run_ids=latest ids)`; a pool scenario missing from the chosen env's latest runs has no result; external tagged executions are filtered to the same run ids and env. `resolve_env(available, reference_env, explicit)` treats `ALL`/`None` as automatic (highest of PROD, UAT, DEV available).

- [ ] **Step 1: Write failing tests** (use `tests/tl_nrt_fixtures.py::nrt`): `test_only_latest_run_counts` (two runs of one suite/env: older passed the scenario, newer did not include it → counts as not run, satisfaction lowered); `test_latest_run_is_per_test_type_and_env` (an e2e run does not hide the newer API run, nor DEV hide UAT); `test_latest_run_spans_suite_versions`; `test_external_tagged_results_use_latest_run_only`; `test_by_env_has_one_map_per_environment`; `test_all_reference_env_behaves_as_automatic`; `test_test_object_without_runs_has_no_results`; `test_scopes_sharing_a_test_object_pool_their_scenarios`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** `latest_run_ids` with one query (window/`DISTINCT ON (test_type, env)` ordered by timestamp desc nulls last) and re-key the module; remove `initiative_scope_ids`.
- [ ] **Step 4: Run** `python -m pytest tests/test_tl_traceability_coverage.py tests/test_tl_traceability_results.py -v` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): compute traceability results from the latest run only`.

---

### Task 6: Report by test object (cards, detail, CSV)

**Files:**
- Modify: `app/services/test_lifecycle/traceability_report.py`, `app/schemas/test_lifecycle.py` (`TlTraceCard`, `TlTraceDetail`, `TlTraceRequirement`), `app/api/v1/test_lifecycle_traceability.py` (`/traceability`, `/traceability/{test_object_id}`, `/traceability/{test_object_id}/csv`; `env` query removed)
- Test: update `tests/test_tl_traceability_api.py`

**Interfaces:**
- Produces: `TlTraceCard`: `test_object_id`, `name`, `initiatives: list[str]`, counts/readiness/test types as before, no `scope_id`/`prefix`. `TlTraceDetail`: `test_object_id`, `name`, `reference_env: str | None`, `initiatives: list[TlInitiativeSummary]` (`{initiative, brd_count, srs_count, readiness, covered, must_total}`), `contributing_scopes`, `documents` (with `initiative`), `environments_available`, `env`; each `TlTraceRequirement` gains `initiative` and `env_states: dict[str, str]` (result state per environment). Cards: only test objects with requirements or with linked scopes that have tagged scenarios. Radar (tags with an unknown requirement code) matches any initiative already present in the test object. CSV filename `tracciabilita-<test-object-slug>.csv`, with an `Iniziativa` column.

- [ ] **Step 1: Write failing tests**: `test_cards_one_per_test_object`; `test_card_lists_initiatives`; `test_detail_groups_initiative_summaries`; `test_detail_env_states_for_every_environment`; `test_detail_lists_contributing_scopes`; `test_detail_404_for_unknown_test_object`; `test_csv_has_initiative_column`; `test_patch_reference_env_changes_detail_env`; `test_radar_suggests_tags_of_known_initiatives_only`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** by re-keying `build_detail`/`build_cards`; the card readiness stays global; per-initiative readiness reuses the same function on the filtered requirement rows.
- [ ] **Step 4: Run** `python -m pytest tests/test_tl_traceability_api.py -v` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(test-lifecycle): traceability cards and detail by test object`.

---

### Task 7: OpenAPI and full suite

**Files:**
- Modify: `openapi/qa-hub-be.json`

- [ ] **Step 1:** `python -m scripts.generate_openapi --apim-compatible`, review `git diff --minimal --numstat openapi/qa-hub-be.json` (only the changed endpoints/schemas).
- [ ] **Step 2:** `python -m pytest tests -q`; read the tail. Expected: green apart from the known unrelated failures (ea_service, ea_sync_tracing, gpd_position, status_page, seed_dq, and the shared-DB `test_end_to_end` flake); name every other failure and fix it.
- [ ] **Step 3:** run the project's linter/formatter (`ruff check .` and `ruff format --check .` if configured in `pyproject.toml`) and report.
- [ ] **Step 4:** prepare the commit and PR texts (repo PR template) for the user; do not commit or push.
