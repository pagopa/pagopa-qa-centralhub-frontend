# Test Lifecycle Traceability: Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store BRD/SRS requirements per Test Lifecycle scope, import them from Confluence, and compute at read time which requirements are covered by tagged scenarios and with what test result.

**Architecture:** New tables hang off `tl_scopes` (requirements, documents, SRS→BRD links, sync log). The scenario→requirement link is only the tag in `tl_scenario_contents.extra_tags`; a read-only `traceability` service derives coverage, test types, results (reusing `nrt` helpers) and the radar. Confluence import reuses `TlConfluenceClient.get_page` and a new tolerant table parser.

**Tech Stack:** FastAPI, SQLAlchemy async, alembic, pytest on real Postgres (`tests/_db.py`), ruff, `httpx` client already present.

**Spec:** `pagopa-qa-centralhub-frontend/docs/superpowers/specs/2026-11-28-test-lifecycle-traceability-design.md` (the frontend plan `2026-11-29-test-lifecycle-traceability-frontend.md` consumes the API defined here).

Work in `/Users/andrea.ferracci/projects/pagopa-qa-centralhub-backend`, on a new branch `feat/test-lifecycle-traceability` cut from `main` (pull first; ask the user if the tree is dirty). Never commit, push or open a PR: at each "Commit" step stop and show the user the files and a proposed message instead.

## Global Constraints

- Alembic revision `0047`, `down_revision = "0046"`, schema `qachub`, same style as `alembic/versions/0046_issue_kind_unmanaged_file.py`.
- Code, comments, log and error strings that are not user-facing: English. API error messages shown in the UI: Italian, like the existing ones.
- Tag format of a requirement code: `^[A-Za-z0-9]+-\d+_(BRD|SRS)_\d{2,}$`; matching is case-insensitive; stored `code` keeps the case of the source. It already satisfies `_EXTRA_TAG_RE` in `app/schemas/test_lifecycle.py` (letter first, up to 50 chars, `-` and `_` allowed): do not change that regex.
- Scope prefix format `^[A-Za-z0-9]+-\d+$`, unique case-insensitively, frozen once the scope has requirements.
- A requirement `code` must start with `<scope prefix>_` (case-insensitive) and is unique case-insensitively across the table.
- Importance values: `must | should | could | wont`; source `MUST HAVE`/`MUST` → `must`, `SHOULD HAVE`/`SHOULD` → `should`, `COULD HAVE`/`COULD` → `could`, `WON'T HAVE`/`WONT`/`WILL NOT HAVE` → `wont`; anything else is a parse warning and `should`.
- Coverage states: `none | planned | hollow | covered`. Result states: `green | amber | red | grey`. Reference environment default: highest of PROD, UAT, DEV with results.
- Permissions: the TL router does not enforce roles (the frontend gates with `edit:tl_feature`; the actor is passed as `actor_email`). Follow that: write endpoints take `actor_email` in the body or query like the existing ones.
- Do not run `ruff --fix` repo-wide; only targeted fixes on files you touch. Pre-existing failures on clean `main` (11 failed + 1 error in `test_ea_service.py`, `test_ea_sync_tracing.py`, `test_gpd_position_service.py`, `test_status_page_service.py`, `test_seed_dq.py`, `messaging/test_end_to_end.py`) are not yours; name them if the full run shows them.
- Run tests with `.venv/bin/python -m pytest`; after the migration run `.venv/bin/alembic upgrade head` on the local Postgres.

## Review Focus

1. A tag typed in lower case (`@pfm-1_brd_03`) must still match the requirement.
2. A scenario with `@skip` or `@broken` plus a requirement tag must not turn the requirement green.
3. A requirement tag present only in an unpublished working revision must be `planned`, never `covered`.
4. A Confluence page with no requirements table, or a table with extra/empty columns, must fail with a clear error and write nothing.
5. A re-sync where a document row vanished must keep the requirement (`missing_in_document`) and its scenarios' coverage visible.

---

### Task 1: Schema and models

**Files:**
- Create: `alembic/versions/0047_requirements_traceability.py`
- Modify: `app/models/test_lifecycle.py` (new classes after `TlScope`; two columns on `TlScope`)
- Test: `tests/test_tl_requirement_models.py`

**Interfaces:**
- Produces: `TlScope.requirement_prefix: str | None`, `TlScope.reference_env: str | None`; enums `TlRequirementKind` (`brd`,`srs`), `TlRequirementImportance` (`must`,`should`,`could`,`wont`), `TlRequirementOrigin` (`document`,`manual`), `TlRequirementDocState` (`in_sync`,`changed`,`missing_in_document`), `TlDocumentKind` (`brd`,`srs`); models `TlRequirementDocument`, `TlRequirement`, `TlRequirementLink`, `TlRequirementSync` with the columns of the design's data-model section (plus `TlRequirement.doc_ref: str | None` = the id as written in the document, and `TlRequirement.review_needed: bool` default false, set when a covered requirement changed). Unique index on `lower(tl_requirements.code)` and on `lower(tl_scopes.requirement_prefix)`; `tl_requirement_links` unique `(srs_id, brd_id)`; cascade deletes from scope.

- [ ] **Step 1: Write the failing test** `test_requirement_roundtrip_and_code_uniqueness`: create a scope, a BRD document, two requirements; assert persistence, that inserting a second requirement whose `code` differs only in case raises `IntegrityError`, that a link row is unique, and that deleting the scope deletes documents, requirements and links.
- [ ] **Step 2: Run** `.venv/bin/python -m pytest tests/test_tl_requirement_models.py -v`. Expected: FAIL (import error on the new models).
- [ ] **Step 3: Implement** the models and the migration (enum types created in `upgrade`, dropped in `downgrade`, as in earlier TL migrations; `reference_env` is a plain string checked to `DEV|UAT|PROD` by a CHECK constraint).
- [ ] **Step 4: Run** `.venv/bin/alembic upgrade head` then the test. Expected: PASS; also `.venv/bin/python -m pytest tests/test_tl_models.py -q` still passes.
- [ ] **Step 5: Commit** (stop and ask the user): `feat(test-lifecycle): add requirements traceability schema`.

### Task 2: Scope prefix and reference environment

**Files:**
- Modify: `app/schemas/test_lifecycle.py` (`TlScopeCreate`, `TlScopeUpdate`, `TlScopeOut`), `app/services/test_lifecycle/scopes.py`, `app/api/v1/test_lifecycle.py` (error mapping in the scope handlers)
- Test: `tests/test_tl_scope_requirements_fields.py`

**Interfaces:**
- Consumes: Task 1 columns.
- Produces: API fields `requirement_prefix`, `reference_env` on scope create/update/out; new exceptions `ScopePrefixConflictError(prefix)` (HTTP 409, message in Italian) and `ScopePrefixFrozenError` (HTTP 409) in `scopes.py`.

- [ ] **Step 1: Write failing tests**: set a prefix on a scope (`PFM-1`); reject an invalid format (422); a second scope with `pfm-1` gets 409; changing the prefix once the scope has a requirement gets 409 (insert one directly with `TestSession`); `reference_env` accepts `PROD` and rejects `STAGE`; both fields appear in `GET /scopes`.
- [ ] **Step 2: Run** the new file. Expected: FAIL.
- [ ] **Step 3: Implement** validators (regexes in Global Constraints) and the checks in `create_scope`/`update_scope` (prefix uniqueness mirrors `_code_taken`; the frozen check runs under the existing scope row lock).
- [ ] **Step 4: Run** the new file and `tests/test_tl_scopes.py tests/test_tl_scope_rename.py`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): add requirement prefix to scopes`.

### Task 3: Requirement service and API (manual CRUD, links, waive)

**Files:**
- Create: `app/services/test_lifecycle/requirements.py`
- Modify: `app/schemas/test_lifecycle.py` (`TlRequirementOut`, `TlRequirementCreate`, `TlRequirementUpdate`, `TlRequirementLinkSet`, `TlWaive`), `app/api/v1/test_lifecycle.py`
- Test: `tests/test_tl_requirements.py`

**Interfaces:**
- Consumes: Task 1 models, Task 2 prefix.
- Produces (service, all `async`, take `db: AsyncSession`, flush/commit like sibling services): `create_requirement(db, scope_id, data: TlRequirementCreate, actor_email) -> TlRequirement`, `update_requirement(db, requirement_id, data, actor_email)`, `delete_requirement(db, requirement_id, actor_email)`, `set_links(db, srs_id, brd_ids: list[uuid.UUID])`, `set_waiver(db, requirement_id, testable: bool, reason: str | None)`, `acknowledge(db, requirement_id)` (sets `doc_state=in_sync`, `review_needed=False`; `missing_in_document` stays), exceptions `RequirementNotFoundError`, `RequirementCodeError(message)` (prefix missing, bad format, duplicate). Endpoints under `/scopes/{scope_id}/requirements` (POST), `/requirements/{id}` (PATCH, DELETE), `/requirements/{id}/links` (PUT), `/requirements/{id}/waive` (PUT), `/requirements/{id}/acknowledge` (POST). A requirement with `origin=document` rejects edits of title/description/importance/type (409) but allows waive, links, acknowledge and code assignment when `doc_ref` is non standard; a link requires an SRS and a BRD of the same scope.

- [ ] **Step 1: Write failing tests** for: create a BRD with code `<prefix>_BRD_01` (201); wrong prefix, bad format and duplicate-in-other-case give 422/409 with Italian message; edit a manual requirement; editing a document-origin requirement's title gives 409; link an SRS to a BRD and read both directions; linking across scopes gives 409; waive with reason; acknowledge clears `review_needed`.
- [ ] **Step 2: Run** `tests/test_tl_requirements.py`. Expected: FAIL.
- [ ] **Step 3: Implement** the service and endpoints (error translation next to the existing `_translate`-style mappers in the API module).
- [ ] **Step 4: Run** the file plus `tests/test_tl_scopes.py`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): manage requirements and SRS to BRD links`.

### Task 4: Confluence table parser

**Files:**
- Create: `app/services/test_lifecycle/requirement_parser.py`, `tests/fixtures/requirements/brd_pfm1.xhtml`, `tests/fixtures/requirements/srs_template.xhtml`
- Test: `tests/test_tl_requirement_parser.py`

**Interfaces:**
- Produces: `@dataclass(frozen=True) class ParsedRequirement: doc_ref: str; title: str; description: str; importance: str | None; req_type: str | None; jira_issue: str | None; notes: str`, `@dataclass class ParseResult: kind: str; requirements: list[ParsedRequirement]; warnings: list[str]`, `def parse_requirements_page(storage: str, kind: Literal["brd", "srs"]) -> ParseResult`, `class RequirementParseError(Exception)` (message in Italian). Use `bs4`/`lxml` only if already a dependency (check `pyproject.toml`); otherwise `html.parser` from the stdlib.

Parsing rules: find the table whose header cells (text, case-insensitive, stripped) contain `Business Requirement` + `Importance` (BRD) or `Requirement` + `Type` + `Importance` (SRS), never by position; the ID is the first cell of the row (strip whitespace, bold, links; the BRD example has IDs inside headings `<h5>`); rows with an empty ID cell are skipped silently; cell text is normalised (collapse whitespace, keep paragraph breaks as `\n`). BRD title is the second cell; SRS has no title, so `title` is the first 80 characters of the requirement text. `req_type` `Funzionale|F` → `F`, `Non Funzionale|NF` → `NF`.

- [ ] **Step 1: Write failing tests** against a fixture built from the real BRD: 14 requirements `PFM-1_BRD_01`..`14`, BRD_03 title and `MUST HAVE` importance, BRD_14 notes mentioning BRD_06 and BRD_07; stray spaces in `#####  PFM-1_BRD_03` are removed; an SRS fixture with the empty template rows returns zero requirements and one warning; a page without a requirements table raises `RequirementParseError`; a table with an unknown importance word yields a warning and importance `None`.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement** the parser. Build the BRD fixture by saving the page body once with the Confluence client or by hand-writing equivalent storage XHTML (headings in the first cell, `<strong>` titles, `<ul>` inside description) so the stray-whitespace and nested-markup cases are real.
- [ ] **Step 4: Run** the file. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): parse BRD and SRS tables from Confluence storage format`.

### Task 5: Documents, sync, diff and link suggestions

**Files:**
- Create: `app/services/test_lifecycle/requirement_sync.py`
- Modify: `app/schemas/test_lifecycle.py` (`TlDocumentCreate`, `TlDocumentOut`, `TlSyncOut`, `TlSyncDiff`, `TlLinkSuggestion`), `app/api/v1/test_lifecycle.py`
- Test: `tests/test_tl_requirement_sync.py` (use a fake Confluence client like `tests/test_tl_confluence_page.py` does)

**Interfaces:**
- Consumes: Task 3 service, Task 4 parser, `get_confluence_client()` / `TlConfluenceClient.get_page`.
- Produces: `add_document(db, scope_id, kind, url, actor_email) -> TlRequirementDocument` (page id parsed from the URL `/pages/<id>/`; one BRD per scope; another BRD URL replaces the source); `sync_document(db, document_id, actor_email, client=None) -> TlSyncOut`; `delete_document(db, document_id)` (requirements become `origin=manual`); `list_syncs(db, scope_id)`; `acknowledge_sync(db, sync_id)`; `link_suggestions(db, scope_id) -> list[TlLinkSuggestion]` (SRS whose description or notes contain a BRD code of the scope; nothing is linked). Endpoints: `POST /scopes/{id}/documents`, `POST /documents/{id}/sync`, `DELETE /documents/{id}`, `GET /scopes/{id}/syncs`, `POST /syncs/{id}/acknowledge`, `GET /scopes/{id}/link-suggestions`.

Sync rules: all in one transaction, nothing written on failure; codes from the document must start with the scope prefix (else error naming the prefix found); a code already used outside this document is a conflict error listing codes; new → inserted (`origin=document`, `doc_state=in_sync`); existing → compare `content_hash` (sha256 of title, description, importance, type), different → fields updated, `doc_state=changed`, diff recorded, and `review_needed=True` when the requirement has any scenario carrying its tag; absent from the page → `missing_in_document` (kept); manual requirements untouched; the stored SRS id that does not match the code format is imported with a null-coverage flag (`code` set to `doc_ref`, API field `nonstandard_code=True`) and is excluded from coverage until edited. Importance `None` from the parser keeps the old value on updates and `should` on inserts.

- [ ] **Step 1: Write failing tests**: first sync inserts 14 requirements and records `added`; second identical sync records an empty diff and no `changed`; a changed description marks `changed` with before/after; a removed row marks `missing_in_document` and keeps it; the same code reappearing returns it to `in_sync`; a manual requirement survives; wrong prefix → error and zero rows; a Confluence error (fake client raises `TlConfluenceError`) → clean API error and zero rows; two SRS documents with the same code → conflict; deleting a document turns requirements manual; `link_suggestions` finds `PFM-1_BRD_03` inside an SRS description and links nothing.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement** with the rules above; the review flag query only needs `exists(tl_scenario_contents.extra_tags ? code)` (lower-case compare).
- [ ] **Step 4: Run** the file. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): import and sync requirement documents from Confluence`.

### Task 6: Coverage service

**Files:**
- Create: `app/services/test_lifecycle/traceability.py`
- Test: `tests/test_tl_traceability_coverage.py`

**Interfaces:**
- Consumes: Task 1 models; `TlFeature`, `TlFeatureRevision`, `TlScenario`, `TlScenarioContent`.
- Produces: `@dataclass class ScenarioRef: scenario_id, scenario_tag, title, feature_id, feature_code, feature_title, feature_status, test_type: str | None, status_tag: str ("runnable"|"skip"|"broken"|"none"), flaky: bool, published: bool` and `async def collect_tagged_scenarios(db, scope_id) -> dict[str, list[ScenarioRef]]` keyed by lower-case requirement code, plus `def coverage_state(refs: list[ScenarioRef]) -> str` returning `none|planned|hollow|covered`.

Rules: for every feature of the scope read the published revision's contents and the working revision's contents; a tag found in the published revision gives `published=True`; found only in the working one gives `published=False`; a scenario in both uses the published flag when its tag is in the published content. A tag counts only if it matches the requirement code pattern. `covered` = at least one ref with `published=True`, `status_tag="runnable"` (`@flaky` on top of `@runnable` still counts; `@flaky` without `@runnable` does not) and feature status `implemented` or running; `planned` = refs exist but none of the above holds because the feature is not yet implemented or the tag is unpublished; `hollow` = refs exist, all published in an implemented feature, but none runnable; `none` = no refs.

- [ ] **Step 1: Write failing tests** (build features through the API helpers used in `tests/test_tl_nrt.py::_feature`, then edit tags): published runnable scenario in an implemented feature → `covered`; same tag only in the working revision → `planned`; `@skip` → `hollow`; `@broken` → `hollow`; tag in lower case matches the upper-case code; scenario with no requirement tag is absent; features of another scope are ignored.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement** with one query per revision kind (no per-scenario queries).
- [ ] **Step 4: Run** the file. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): compute requirement coverage from scenario tags`.

### Task 7: Results and satisfaction

**Files:**
- Modify: `app/services/test_lifecycle/traceability.py`
- Test: `tests/test_tl_traceability_results.py` (seed runs with `tests/tl_nrt_fixtures.py`)

**Interfaces:**
- Consumes: Task 6, `nrt._tag_map`, `nrt._executions`, `nrt._group`, `nrt.run_status`.
- Produces: `async def results_by_requirement(db, scope_id, env: str | None) -> dict[str, RequirementResult]` with `@dataclass class RequirementResult: env: str | None, per_scenario: list[ScenarioResult], external: list[ScenarioResult], passed: int, counted: int, state: str, satisfaction: float | None`, and `def resolve_env(available: dict[str, ...], reference_env: str | None) -> str | None` (explicit value, else scope's `reference_env`, else highest of PROD, UAT, DEV with results). `ScenarioResult` carries `scenario_tag`, `status`, `run_id`, `run_at`, `allure_url`, `origin`.

Rules: per scenario and environment, the most recent run containing the scenario (any age), status by `nrt.run_status`; SKIPPED-only runs do not count (as in `COUNTED`); the pool of a BRD = its direct scenarios plus those of its linked SRS; satisfaction = `passed / runnable pooled scenarios` (a scenario with no result counts in the denominator); external executions (tag equals the requirement code, belonging to no hub scenario) are added to numerator and denominator once per distinct test name; state: `green` all runnable pooled scenarios pass, `amber` some pass and some fail or are not run, `red` none pass and at least one fails or any broken, `grey` no result at all; `satisfaction=None` when the pool is empty.

- [ ] **Step 1: Write failing tests**: one scenario passing in the latest run and failing in an older one → green 100%; two runnable scenarios with one never run → amber 50%; all failing → red; no executions → grey; an execution carrying only the requirement tag → counted as external; a BRD pools its SRS scenarios; PROD result ignored when `env=UAT` is requested; `resolve_env` picks PROD over UAT when both have results and honours an explicit value.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement** by calling the `nrt` helpers with all pooled scenario ids and tags in one batch.
- [ ] **Step 4: Run** the file and `tests/test_tl_nrt.py -q`. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): compute requirement results and satisfaction`.

### Task 8: Overview, detail, radar, CSV and API

**Files:**
- Modify: `app/services/test_lifecycle/traceability.py`, `app/schemas/test_lifecycle.py` (`TlTraceCard`, `TlTraceRequirement`, `TlTraceDetail`, `TlRadarFinding`), `app/api/v1/test_lifecycle.py`
- Test: `tests/test_tl_traceability_api.py`

**Interfaces:**
- Consumes: Tasks 3, 5, 6, 7.
- Produces: `GET /traceability?env=` → `list[TlTraceCard]` for scopes that have a prefix (`scope_id, code, name, prefix, brd_count, srs_count, readiness: float | None` = share of `must` non-waived requirements that are `covered` and `green`, `by_importance: dict[str, {total, covered_green}]`, `test_types: dict[str, int]` (requirements covered per test type), `radar_count`, `unacknowledged_sync: bool`, `env`); `GET /traceability/{scope_id}?env=` → `TlTraceDetail` (card fields, `documents`, `last_sync`, `environments_available`, `requirements: list[TlTraceRequirement]` with `id, code, kind, title, description, importance, req_type, jira_issue, origin, doc_state, review_needed, testable, waiver_reason, nonstandard_code, brd_codes, srs_codes, coverage, test_types, scenarios, result, srs_covered/srs_total (BRD only)`, `radar: list[TlRadarFinding]`); `GET /traceability/{scope_id}.csv?env=` (`text/csv`, columns: code, kind, title, importance, type, coverage, test_types, scenarios, state, satisfaction, doc_state, waived).

BRD coverage: if it has linked SRS, covered when all its non-waived SRS are covered or it has a direct covered scenario; `srs_covered/srs_total` reported; without SRS only direct scenarios. Radar kinds: `orphan_tag` (a scenario tag of the scope matching the code pattern with no requirement; key = tag), `no_tests`, `hollow`, `missing_in_document`, `changed`, `srs_without_brd`, `nonstandard_code`, `review_needed`.

- [ ] **Step 1: Write failing tests**: end-to-end through the API with one BRD, one SRS linked to it, one covered green scenario tagged with the SRS code → BRD `covered`, `srs_covered=1/1`, card readiness 1.0 when it is the only `must`; waived requirement excluded from readiness; a typo tag `@PFM-1_BRD_99` yields an `orphan_tag` finding; CSV has a header and one line per requirement; scope without prefix is absent from the overview; unknown scope → 404.
- [ ] **Step 2: Run** the file. Expected: FAIL.
- [ ] **Step 3: Implement** the aggregations in `traceability.py` and the three endpoints.
- [ ] **Step 4: Run** the file. Expected: PASS.
- [ ] **Step 5: Commit** (ask): `feat(test-lifecycle): expose traceability overview, detail and CSV`.

### Task 9: OpenAPI and full verification

**Files:**
- Modify: `openapi/qa-hub-be.json` (regenerate with `--apim-compatible` using the project's existing script; find it in `README.md` or `scripts/`)

- [ ] **Step 1: Regenerate** the OpenAPI file; `git diff --stat openapi/` should show only the new paths and schemas.
- [ ] **Step 2: Run** `.venv/bin/python -m pytest tests -k "tl_" -q` then `.venv/bin/ruff check` on the touched files. Expected: all TL tests pass; only the pre-existing E501 on `features.py`.
- [ ] **Step 3: Run** the full suite once and list failures; compare with the pre-existing list in Global Constraints.
- [ ] **Step 4: Commit** (ask): `chore(test-lifecycle): regenerate OpenAPI for traceability`.
