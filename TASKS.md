# TASKS.md — Codex implementation backlog

Every task starts **TODO**, even when its requirements are in documents. `Blocked` means a prerequisite must be reviewed first; Codex must not call tasks DONE without tests/evidence.

Status syntax: `[ ]` not started, `[x]` complete after reviewer approval.

## P0 — Documentation, architecture & approval

- [ ] **T00** Validate `docs/reference/` completeness against `docs/source-manifest.json`; list conversion caveats. **DoD:** 11 docs present, source links validated, images resolvable.
- [ ] **T01** Build requirement-to-component traceability from `docs/reference/` to `docs/REQUIREMENTS_TRACEABILITY.md`. **DoD:** each MVP flow has owner and acceptance case.
- [ ] **T02** Reconcile conflicts: on-card wallet vs server ledger; Security v1.0/v1.1; AES-GCM and top-up scope. **DoD:** ADR review with proposed resolution and impact, no silent assumptions.
- [ ] **T03** Approve ORM, PIN channel, initial PIN provisioning, core card states and Figma baseline. **DoD:** updated owner-approved records in `DECISIONS.md`.
- [ ] **T04** Build a minimal APDU + payment canonical payload conformance table. **DoD:** byte-level test vectors and expected signing inputs reviewed.

## P1 — Foundation

- [ ] **T05** Initialize agreed monorepo skeleton (apps, services, smart-card, contracts, infrastructure). **DoD:** each workspace has documented build commands and versions.

Current execution: T00 checks passed locally on 2026-11-27; checkbox remains open pending reviewer approval. T05 has a buildable NestJS backend foundation but the other workspaces are not yet initialized, so it remains open. T04 has a conformance review artifact but is blocked on ADR-017 before byte vectors can be approved.
- [ ] **T06** Local Docker Compose for PostgreSQL and service skeletons with `.env.example`. **DoD:** services start with healthchecks; secrets excluded; DB volume persists.
- [ ] **T07** CI/check scripts for format, lint, typecheck, unit/integration tests. **DoD:** reproducible commands and failure on errors.

## P2 — Java Card/jCardSim prototypes (block payment until proven)

- [ ] **T08** Java Card APDU command skeleton (`CLA`, `INS`, `P1/P2`, `SW`) matching spec. **DoD:** valid/invalid/malformed APDU tests.
- [ ] **T09** PIN lifecycle with OwnerPIN, max retries, change PIN and blocked state. **DoD:** failed PIN attempts and security-state tests; no sensitive log.
- [ ] **T10** ECDSA P-256 key generation, public key export and sign on selected runtime. **DoD:** key stays internal; signed bytes verify externally; limitations documented.
- [ ] **T11** Cross-language signature vectors Java Card ↔ NestJS/Node.js. **DoD:** positive, tampered payload, wrong key, encoding mismatch and counter tests.
- [ ] **T12** Reset/restart persistence + virtual card recovery POC. **DoD:** state matrix for RAM/session/process restart and safe handling of lost keys.

## P3 — Database, IAM and core Backend

- [ ] **T13** Select approved ORM and implement initial PostgreSQL schema/migrations. **DoD:** constraints, indexes and reversible migration tested.
- [ ] **T14** Identity/JWT/refresh-token rotation/RBAC. **DoD:** login/refresh/revoke, expiry, least privilege and authorization tests.
- [ ] **T15** Student module CRUD/list/get-my-profile, permissions and ownership. **DoD:** API schema + IDOR & validation tests.
- [ ] **T16** Card module records, types, lifecycle transitions, ownership and credential registration. **DoD:** legal/illegal transitions tested; no private key in DB.
- [ ] **T17** Card provisioning orchestration plus operation status and failure recovery. **DoD:** retries are safe, no duplicate credentials, audit trail exists.
- [ ] **T18** Backend public API contract scaffold, error envelope, pagination, request IDs, OpenAPI 3.1. **DoD:** generated spec/schema tests match reference.
- [ ] **T19** Audit/security event capture and redacted logging. **DoD:** no PIN/private keys/tokens in logs; event trace can be correlated.
- [ ] **T20** Backend module architecture tests and service/transaction boundary enforcement. **DoD:** controllers thin, no direct cross-module repositories.

## P4 — Simulator integration

- [ ] **T21** Java jCardSim session registry, lifecycle, per-session sequential APDU, limits. **DoD:** concurrency/expiration/isolation tests.
- [ ] **T22** Internal simulator REST API, service authentication, structured errors and metrics. **DoD:** cannot access public Internet; unauthenticated requests denied.
- [ ] **T23** Approved card interaction gateway with short-lived Card+Session scoped ticket. **Blocked:** ADR-002/006/012. **DoD:** PIN never traverses Backend business API/logs; one Card cannot use another card's session.

## P5 — Wallet, ledger and payment

- [ ] **T24** Wallet + ledger double-entry schema, immutable posting, snapshots and constraints. **DoD:** balanced entries, no post-edit/delete, concurrent tests.
- [ ] **T25** Payment creation, server challenge, canonical immutable pending payload and TTL. **DoD:** binding to card/amount/currency/reference and expiry tests.
- [ ] **T26** Payment authorization: verify public key, ECDSA signature, card state, challenge, counter. **Blocked:** ADR-003/004/005. **DoD:** replay/tamper/expired/blocked rejection tests.
- [ ] **T27** Atomic settlement with idempotency, row locking and consistent payment/ledger/challenge transitions. **DoD:** concurrency/race/failure injection and duplicate request tests.
- [ ] **T28** Transaction history and wallet read APIs with authorization/pagination. **DoD:** Student own-only; Admin permission coverage.
- [ ] **T29** Top-up demo endpoint/UI only if ADR-009 approved. **DoD:** bounded admin permissions, truthful payment confirmation and immutable ledger entry.

## P6 — Admin Web

- [ ] **T30** Shared design token mapping and Next.js Admin shell/sidebar from approved Figma. **Blocked:** ADR-011. **DoD:** responsive, accessible, reusable components.
- [ ] **T31** Student/card management screens, provisioning, state changes. **DoD:** real API integration, loading/empty/error/permissions.
- [ ] **T32** Wallet/transaction/audit screens as MVP scope. **DoD:** filters/pagination and role-aware routes, E2E admin journey.

## P7 — Flutter Mobile

- [ ] **T33** Flutter app structure/auth/state management and design tokens from approved Figma. **Blocked:** ADR-011. **DoD:** mobile responsive, session handling tests.
- [ ] **T34** Student profile, virtual card, status, wallet, transaction history screens. **DoD:** API-integrated states and ownership tests.
- [ ] **T35** Controlled PIN interaction client with approved channel/ticket. **Blocked:** ADR-002/006. **DoD:** no PIN to Backend business API, no PIN in app logs, timeout handled safely.
- [ ] **T36** Payment confirmation/signature/result flow. **Blocked:** P5 integration. **DoD:** success/fail/duplicate/replay/card-blocked scenarios, E2E.

## P8 — Reliability and deployment

- [ ] **T37** End-to-end provisioning → payment → ledger → history demo. **DoD:** script reproducible with fresh database and simulator.
- [ ] **T38** Negative security E2E: wrong PIN, replay, tampering, IDOR, wrong session, timeout, duplicate requests. **DoD:** fail-closed and log redaction verified.
- [ ] **T39** Structured logging, health/ready checks, monitoring and operational runbook. **DoD:** safe alarms and no sensitive content.
- [ ] **T40** PostgreSQL backup/restore drill and simulator recovery demo. **DoD:** restore actually tested and limitations recorded.
- [ ] **T41** Demo documentation, API examples, UI walkthroughs and release checklist. **DoD:** all commands documented, no unresolved critical risk disguised as complete.

## Development demo data (independent of production API tasks)

- [x] **T42** Deterministic, shared, read-only mock data for the existing Admin Web and Flutter Student screens. **DoD:** 100 students and wallets, 110 cards, 500 transactions, balanced demo ledger, fixed demo student in both clients, typed adapters, search/filter/pagination, explicit development-only mode, tests and usage documentation. **Evidence:** `node tools/mock-data/reset.mjs`; Admin typecheck/lint/test/build; Flutter analyze/tests/web build; HTTP comparison of both served fixture copies on 2026-11-28. This task does not complete T24–T36 or approve any open ADR.

- [ ] **T43** Persistent development CRUD demonstration across Admin Web and Flutter. **Partially implemented for demo:** Admin now has a persistent local overlay for fictional student create/edit and PENDING card record creation; full CRUD remains blocked because Backend has no business endpoints, PostgreSQL repository or authentication. ADR-001 (ORM), ADR-018 (login identity), ADR-015 (card lifecycle), and ADR-009/013 (top-up and financial actors) gate the affected production workflows. **DoD:** create/update/read supported entities through the authoritative development API; refresh and second-client reads reflect writes; validation and authenticated permission/ownership checks pass; destructive operations respect historical FK and immutable ledger rules; wallet snapshots reconcile with balanced entries; legal/illegal card transitions tested. Student/card hard deletion is not implied by the current API contract. **Evidence needed:** real HTTP integration and negative tests, not fixture-only UI assertions.

- [ ] **T44** Complete Admin and Student UI from the written UX specification and available Figma frames. **In progress:** shared visual tokens, Admin student create/edit and PENDING card record creation, sort/date filters, Simulator/Settings information panels, Mobile demo session, read-only cross-client adapter, wallet filtering and explicitly unposted payment flow implemented. **Remaining:** authenticated production API integration and RBAC, approved card provisioning/lifecycle and financial mutations, broader device/browser visual review and responsive fixes. **DoD:** each in-scope screen and permitted action is verified with real navigation/API/widget tests; no unapproved security claim.

## Task template for new work

```markdown
- [ ] TXX — Name
  - Sources:
  - Dependencies / ADR gates:
  - Implementation scope:
  - Positive tests:
  - Negative tests:
  - Commands run:
  - Evidence / reviewer:
```
