# AGENTS.md — Smart Student Card

Instructions for Codex and any repo-aware coding agent. This file is a **project-wide policy**; narrower `AGENTS.md` files may be added later, but must not weaken security invariants.

## 1. Mission and boundaries

Implement the **Smart Student Card MVP**, not a generic university ERP or a POS system. Read `README.md`, `docs/INDEX.md`, `DECISIONS.md`, `PLANS.md`, `TASKS.md` before planning changes. For every task, read the *actual relevant source documents* in `docs/reference/`; summaries are navigation aids, not substitutes.

Do not implement the separate POS-lite scheduling/multithreading assignment found in the user's Drive folder.

## 2. Sources and precedence

1. Explicitly approved decisions in `DECISIONS.md` (including dated decisions by project owner).
2. Security invariants in `docs/reference/security-design-v1.1.md`, `docs/reference/java-card-design.md`, `docs/reference/api-design.md`.
3. Subsystem specifications (`database-design.md`, `backend-design.md`, `simulator-design.md`, `ui-ux-design.md`, `deployment-design.md`).
4. `system-design.md` and original `business-requirements.md` as business/architecture context.
5. `security-design-v1.0.md` as historical/reference only when it disagrees with v1.1.

**No source is permission to invent missing implementation details.** Most input documents say Draft, Proposed or Initial Design. If two requirements conflict, document the conflict and present options; do not quietly choose. Preserve original references and requirement IDs where possible.

## 3. System boundaries (non-negotiable without explicit redesign)

- Student Mobile: **Flutter/Dart**. Admin/Operator Portal: **Next.js/TypeScript**.
- Backend: **NestJS/TypeScript modular monolith** with strict module boundaries.
- Database: **PostgreSQL** is authoritative for business state, wallets, payments, ledger and audit.
- Smart Card Applet: owns PIN verification, private card credential, transaction counter and signing.
- Simulator Service: **Java + jCardSim**, owns virtual-card runtime/session and APDU execution; does not own student/wallet/payment business logic.
- Avoid direct DB access from Simulator; avoid cross-module repository leakage from Backend.
- NFC/NTAG physical extension, campus library, attendance, tuition, access-control and production payment-gateway integration are outside core MVP unless separately approved.

## 4. Security and correctness invariants

- Never export the card's private key; Backend/clients store only public-key/credential metadata.
- Never send PIN plaintext to general Backend endpoints or log it. Design a **controlled APDU/PIN channel** with scoped, short-lived authorization after the related decision is approved.
- Don't invent cryptography or silently downgrade ECDSA P-256, signature encoding or key generation; fail closed and record runtime limits.
- Challenge must be server-generated, bound to canonical transaction context, expire and be single-use. Backend verifies signature, card/credential status and monotonic counter.
- Backend, not Applet or Simulator, decides settlement. All financial mutations require **idempotency**, **atomic transactions**, appropriate row locks/constraints and **immutable double-entry ledger**.
- Never expose secrets in code, Docker images, test output, screenshots, logs or commits. Use `.env.example` with dummy values only.
- Enforce authentication, permission checks and ownership/IDOR protections on all access paths. Internal APIs are private and authenticated.
- Use negative tests for replay, wrong PIN, blocked card, invalid signature, duplicate request, concurrent settlement, malformed APDU and simulator timeouts.
- Unknown outcome of a mutating APDU must **not** trigger blind retries.

## 5. Coding workflow

For a task:
1. Inspect existing repository state; do not overwrite work in progress.
2. Read relevant references and identify requirements, dependencies and unresolved decisions.
3. Propose a small implementation plan with precise files, data flow and tests.
4. Unless the user explicitly authorizes implementation, **stop at the plan**. Implement only approved task scope.
5. Write minimal cohesive code, migrations and tests. Prefer existing patterns; avoid premature abstraction or adding broad dependencies.
6. Run relevant format/lint/typecheck/unit/integration/E2E checks **where tools actually exist**.
7. Review diff for credentials, architecture drift, data loss and API contract mismatch.
8. Update `PROGRESS.md` with changes, checks actually run, failures and next action. Never claim a test passed without running it.

## 6. Implementation details

- API: version under `/api/v1`, documented OpenAPI 3.1, consistent success/error envelopes, domain error codes, UUIDs, ISO 8601 UTC timestamps and **string representation of integer minor-unit amounts** per source API spec.
- ORM choice is **OPEN**. Do not install both Prisma and TypeORM. Choose only after ADR approval.
- Schema: preserve ledger auditability; use constraints and transaction boundaries. Do not handwave balance correctness as simple balance UPDATE.
- Code samples in source docs are **design examples** until reviewed against the stable contract.
- APDU: follow exact byte order, CLA/INS, status word and signed payload semantics in `java-card-design.md`. Prototype support on chosen Java Card SDK/jCardSim version.
- Simulator session state persistence and re-provisioning policy are **not proven**; do not silently regenerate a virtual private key behind an existing active credential.
- Mobile/web: Figma must be supplied as design context for exact styling; no pixel-accuracy claims from the URL alone. Implement loading/empty/error/permission-denied states and accessibility basics.
- Test data only; never store real student identifiers, real PINs or real money in dev fixtures.

## 7. Proposed repo layout after Phase 1 (not yet implemented)

```text
apps/student-mobile/     # Flutter
apps/admin-web/          # Next.js
services/backend/        # NestJS
services/simulator/      # Java + jCardSim
smart-card/applet/       # Java Card Applet
contracts/               # OpenAPI/APDU shared artifacts
infrastructure/          # Compose, environments, scripts
tests/                   # Cross-service E2E/contract suites
```

Do not generate empty frameworks for all parts unless `TASKS.md` explicitly asks for the foundation phase.

## 8. Definition of done

A task is done only when: accepted requirements are satisfied; tests cover positive/negative cases; relevant commands have been run and results recorded; no secrets or unrelated edits appear; docs and API contract are updated; no unresolved critical design decision is silently bypassed.
