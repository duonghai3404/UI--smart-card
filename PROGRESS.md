# PROGRESS.md — Execution log

**State as of pack generation (2026-11-27):** Documentation prepared. No application code, POC, build, lint, integration or E2E test has been run by this pack. Do not mark implementation tasks as complete.

## Task log

| Date | Task | Status | Changed paths | Commands actually run | Evidence/result | Next step |
|---|---|---|---|---|---|---|
| 2026-11-27 | Documentation packaging | Completed (documentation only) | `docs/`, `AGENTS.md`, plan files | `python tools/verify_pack.py` (see pack verification output) | 11 sources packaged | Review ADRs, start P0 |
| 2026-11-27 | T00 documentation verification | Checks passed; reviewer pending | None | `C:/Users/admin/AppData/Local/Programs/Python/Python314/python.exe tools/verify_pack.py`; PowerShell manifest/index check | 11 source documents and original hashes validated; 11 source URLs structurally indexed; local media paths valid. Remote Drive contents were not checked. | Reviewer approval for T00; continue T01. |
| 2026-11-27 | T05 backend foundation | In progress | `services/backend/` | `npm.cmd install --ignore-scripts --cache .npm-cache`; `npm.cmd run typecheck`; `npm.cmd test`; `npm.cmd audit --omit=dev --offline` | NestJS 11.2.12 backend builds; 1 HTTP health test passes; typecheck passes; audit reports 0 vulnerabilities. Other workspaces remain. | Continue foundation; obtain decisions for blocked modules. |
| 2026-11-27 | T04 APDU review | Blocked by ADR-017 | `contracts/APDU_CONFORMANCE.md`, `DECISIONS.md` | Manual byte-length calculation against `java-card-design.md` section 5.11 | Input sums to 116 bytes; shown `Lc=0x78` requires 120 bytes. No APDU/runtime test run. | Protocol owner approves command length and vectors. |
| 2026-11-27 | T09-T11 jCardSim feasibility probe | Probe passed; production tasks remain open | `tools/jcardsim-poc/`, `.cache/jcardsim/` (existing from prior work); `PROGRESS.md` (this session) | `jar tf .cache/jcardsim/jcardsim-3.0.5.11.jar`; `Get-FileHash .cache/jcardsim/jcardsim-3.0.5.11.jar -Algorithm SHA256`; `node tools/jcardsim-poc/probe.mjs` | Reused 499643-byte JAR (SHA-256 `F6C3B6B8140401A47CF39D7B9DBFC052E381474C6C3B22018051024BE1FCA97C`, 516 entries). Probe passed PIN gate/retry block/reset, P-256 key generation/signature, Node verification and tamper rejection. Signature was 71 bytes. No production APDU contract, persistence or physical-card proof. `git status`/`git diff` unavailable because directory is not a Git repository. | Continue production APDU and card lifecycle after ADR-017 approval. |
| 2026-11-27 | jCardSim POC editor diagnostics | Fixed | `../.vscode/settings.json`, `PROGRESS.md` | VS Code Problems on `ProbeApplet.java` and `ProbeRunner.java`; `node tools/jcardsim-poc/probe.mjs`; PowerShell check of referenced JAR path | Java extension initially reported unresolved `javacard` imports because its project classpath lacked the cached JAR, although CLI probe passed. Workspace settings now reference the existing JAR; Problems shows no errors in either Java file. Probe passes again. | Reload Java project in VS Code if old diagnostics remain visible in an open editor. |
| 2026-11-27 | Admin Web local preview (partial P6, not T30 complete) | Running preview; production flows remain blocked | `apps/admin-web/`, `PROGRESS.md` | `npm.cmd install --ignore-scripts`; `npm.cmd run build`; `npm.cmd run typecheck`; `npm.cmd audit --omit=dev`; `npm.cmd run dev`; backend `npm.cmd run build` and `npm.cmd run start`; HTTP probes for `/`, `/api/health`, backend `/api/v1/health`; browser navigation to Students | Next.js 16.4.6 build/typecheck pass, audit 0 vulnerabilities. Local web returns 200 at `http://127.0.0.1:3001`; backend health and web proxy both return 200. Browser shows dashboard and Students empty state. Written UI spec used as preview basis because Figma frames are unavailable; no auth, protected data or business writes implemented. Next dev generated `apps/admin-web/AGENTS.md`. | Obtain approved UI/auth/API decisions before production admin flows. |

### 2026-11-28 — T42 shared development mock data

Status: DONE (development-only fixture and UI integration; production tasks remain open).

Files changed: `tools/mock-data/generate.mjs`, `validate.mjs`, `reset.mjs`; `fixtures/mock-data.json`; `apps/student-mobile/assets/mock-data.json`, `lib/demo_repository.dart`, `lib/main.dart`, tests, `pubspec.yaml`, `.env.example`, README; `apps/admin-web/lib/mock-types.ts`, `mock-client.ts`, `mock-query.ts`, `app/api/mock/route.ts`, `app/page.tsx`, `app/globals.css`, tests, package files, lint config, `.env.example`, README; `MOCK_DATA.md`, `TASKS.md`, `PROGRESS.md`, `DECISIONS.md`.

Checks run: `node tools/mock-data/reset.mjs` (counts, UUIDs, relationships, balanced ledger and wallet snapshots PASS); SHA-256 before/after reset identical (`47A73AF2C430AA6A503BEBD406E3ECAB262EAEF8D6B99F31576E43640DD2F5A1`); Admin `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test` (1/1), `npm.cmd run build` PASS; Backend `npm.cmd test` (1/1) PASS; Flutter `flutter analyze --no-pub`, `flutter test --no-pub` (2 pass, 1 skipped because mode off), `flutter test --no-pub --dart-define=MOCK_MODE=true test/demo_asset_test.dart` (1/1), `flutter build web --no-pub` PASS. Development HTTP checks: Admin `/`, `/api/mock`, `/api/health` 200; Backend `/api/v1/health` 200; Flutter `/` and bundled fixture 200; demo student ID, wallet balance and anchor date match. Production-mode `/api/mock` returned 404 even with `MOCK_MODE=true`; the temporary production server was stopped.

Limits: No ORM, business database schema or protected Backend APIs exist, so this is a read-only fixture adapter and does not seed PostgreSQL. No real login, RBAC, PIN, signature, APDU, provisioning or payment authorization is simulated. Visual browser inspection was unavailable in this tool environment; Flutter widget tests and HTTP checks passed. An initial production HTTP probe used a PowerShell parameter unsupported by this shell; it was corrected and the 404 check passed. Production API/UI tasks T24–T36 and open decisions in `DECISIONS.md` remain pending.

Next: Resolve the relevant ADRs before implementing real financial and card flows. Use `MOCK_DATA.md` to run the two development interfaces.

### 2026-11-28 — T43 CRUD demo verification request

Status: BLOCKED for real CRUD and authorization; read-only checks executed. Existing data was preserved.

Commands actually run: `GET`, `POST`, `PUT`, `PATCH`, `DELETE` against `http://127.0.0.1:3001/api/mock`; `GET` and `POST` against `http://127.0.0.1:3000/api/v1/students`; `GET` of Flutter's bundled asset at `http://127.0.0.1:3002/assets/assets/mock-data.json`; `node tools/mock-data/validate.mjs`; source inspection for forms, mutation fetches, routes and Backend modules. Admin Web, Backend and Flutter web-server were already listening on ports 3001, 3000 and 3002 respectively.

Results: Admin `/` and `/api/health`, Backend `/api/v1/health`, and Flutter `/` each returned 200. Admin mock `GET` 200 without credentials; `POST`/`PUT`/`PATCH`/`DELETE` each 405. Backend student `GET` and `POST` each 404. Fixture bytes were unchanged after mutation attempts. Flutter asset `GET` 200. Validator passed counts, links, balanced ledger, wallet snapshots and mobile copy. No CRUD form, authenticated session, business database repository or writable API exists. Therefore persistence after a successful write, cross-client write propagation, mutation validation, authorization, wallet mutation consistency and lifecycle transitions could not be tested. These are not passes.

Required decisions: select ORM and migration convention (ADR-001), login identity/auth contract (ADR-018), card lifecycle policy (ADR-015), and top-up/payment actor model before financial mutation work (ADR-009/013). The existing API specification uses `POST`/`PATCH` and card terminate actions; it does not define unrestricted DELETE for historical students/cards. T43 was added to `TASKS.md`; no application code or fixture data changed during this verification.

### 2026-11-28 — T44 UI implementation continuation

Status: PARTIAL, with tested development mutations. Production CRUD and security flows remain blocked by the ADRs above.

Files changed: Admin `lib/demo-store.ts`, typed mock models/query helper, `/api/mock` GET plus `/students`, `/students/[id]`, `/cards`, `/me` routes, student form, dashboard/detail controls, simulator/settings panels and CSS; Flutter demo repository, shell, payment flow and tests; `tools/mock-data/reset.mjs`, `validate-state.mjs`, `MOCK_DATA.md`, `UI_COMPLETION_REPORT.md`, `DECISIONS.md`, `TASKS.md`, `PROGRESS.md` and mobile `.env.example`. The generated fixture files were not edited; the ignored `.cache/mock-data-state.json` contains one development test student/card.

Actual checks: Admin typecheck/lint/test (3 passed)/build PASS; Backend test (1 passed) PASS; Flutter analyze/test (3 passed, 2 skipped without defines)/network adapter test (1 passed)/web build PASS. HTTP create student, edit student, create PENDING card, GET after writes, duplicate card 409, missing Origin 403, Mobile `/api/mock/me` cross-client read, and production 404 gates passed. `validate-state.mjs` passed 101 student/101 wallet/111 card relationships and ledger immutability. A Flutter test read a temporary Admin edit to the fixed student's major; the original value was restored. One initial HTTP assertion failed due PowerShell's decoding of Vietnamese response text; a subsequent ASCII assertion and direct Node fixture comparison passed. A Flutter widget tap test initially failed after the new action displaced a row below the fold; it was fixed with `ensureVisible` and rerun successfully.

Visual checks: Figma page/frame inventory read, dashboard context sparse, then Figma Starter rate limit; no screenshot. Browser tool failed with `Unsupported dynamic tool namespace: null`, so no visual viewport verification. Admin, Backend and Student Web remain served locally on 3001, 3000 and 3002. Next action: implement real identity, card and payment APIs only after relevant ADR approvals; complete browser/device visual review when available. See `UI_COMPLETION_REPORT.md`.

Follow-up verification: Admin KPI now includes total wallet balance and card status distribution; transaction list/detail distinguishes credits and debits. Admin typecheck/lint/test (3 passed)/build reran successfully. Added Flutter demo session widget test; its first run exposed a `setState` callback returning a Future on refresh, which was fixed. Rerun passed (1/1). Final Flutter analyze, default tests (3 passed, 3 skipped without demo defines), network adapter test (1/1) and web build passed. Flutter development server hot restarted on port 3002. A fresh Node process confirmed the locally created student/card survived a separate process read. Chrome headless screenshot attempt exited `-2147483645` with no image; no visual screenshot claim. The Figma screenshot request was also rejected by the Starter call limit.

Final UI pass: Card detail now displays disabled provisioning and lifecycle controls with reasons; the Mobile card view displays a disabled PIN-change control. After those edits, `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test` (3/3), and `npm.cmd run build` passed for Admin. Flutter SDK at `.cache/flutter-sdk/bin/flutter.bat` ran `analyze --no-pub` (no issues), `test --no-pub` (3 passed, 3 demo-only skipped), explicit `demo_session_test.dart` with `MOCK_MODE=true` (1 passed), and `build web --no-pub` (passed). `node tools/mock-data/validate-state.mjs` passed (101 students, 101 wallets, 111 cards). Live HTTP checks returned 200 for Backend 3000 health, Admin 3001 root and demo student endpoint, and Student Web 3002 root. Git status/diff were attempted, but this copied project and its parent folders contain no `.git` metadata; existing files were retained. Figma visual comparison and viewport screenshots remain unverified.

## Reusable handoff template

```markdown
### YYYY-MM-DD — TXX
Status: TODO / IN_PROGRESS / BLOCKED / DONE_REVIEWED
Source requirements:
Files changed:
Tests run (actual commands):
Test results:
Security/API review:
Known limitations:
Next action / owner review:
```
