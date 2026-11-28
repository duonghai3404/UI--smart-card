# PLANS.md — Incremental engineering plan

This is a **proposed implementation order**, not a claim that any phase has been started or approved. Follow dependencies, not just phase numbers. Task IDs refer to `TASKS.md`.

| Phase | Scope & deliverables | Gate / evidence | Tasks |
|---|---|---|---|
| P0 | Review all 11 specs, identify contradictions, freeze MVP & ADRs; evidence map | Approved scope, security boundaries, dependency graph | T00–T04 |
| P1 | Build/repo foundation + quality pipeline + local PostgreSQL/Compose skeleton | `build/lint/test` on scaffold; no secrets | T05–T07 |
| P2 | Java Card & simulator risk prototypes: OwnerPIN, APDU, P-256, signature encoding, persistence | Cross-language signature test vectors, reset/restart results | T08–T12 |
| P3 | Schema and Backend core: ORM, migrations, IAM, Student, Card lifecycle | DB constraints, RBAC/IDOR tests, API contracts | T13–T20 |
| P4 | Simulator production-shaped API and interaction gateway | Session isolation, APDU lock ordering, auth, timeout safety | T21–T23 |
| P5 | Wallet/ledger/payment canonical authorization | Concurrent settlement and idempotency E2E, replay rejection | T24–T29 |
| P6 | Admin Web based on validated Figma UX | Admin flows with loading/errors, authorization, E2E | T30–T32 |
| P7 | Flutter Student App based on validated Figma UX | Student virtual card, PIN channel, payment E2E | T33–T36 |
| P8 | Hardening, deployment, integration and demo | E2E green, restore drill, threat checks, demo runbook | T37–T41 |

## P0 focus: avoid costly wrong decisions

1. Reconcile original business flow vs Backend-authoritative wallet.
2. Agree API/crypto cross-language payload before payments.
3. Run POC to prove ECDSA P-256 / jCardSim capabilities and persistence assumptions.
4. Clarify PIN transport/ticket issuance before wiring client to simulator.
5. Freeze practical MVP (especially top-up and encrypted profile) and UI designs.

## Developer execution loop

- Choose **one** task and its exact docs. Start with read-only analysis and an implementation plan.
- Confirm prerequisites/status in `DECISIONS.md`. For OPEN or PROTOTYPE gates, do a decision or POC task first.
- Implement a small vertical slice; include validations and negative paths.
- Run and report actual test commands; update contract/docs when behavior changes.
- Inspect changes with `git diff`, capture a commit, update `PROGRESS.md`.

## MVP demo success journey (high level)

1. Admin creates Student → issues/provisions virtual card → Applet generates keypair and registers public key.
2. Student logs in, sees virtual card and wallet.
3. Backend creates PENDING Payment and challenge; Applet checks PIN over approved controlled transport and signs canonical payload.
4. Backend verifies public key/signature/counter/challenge/status → posts immutable double-entry ledger atomically → reports transaction result.
5. Admin can suspend a card; suspended card cannot authorize new payments. Replay/duplicate attempts are rejected or answered idempotently.

Only pursue this end-to-end after critical prototypes and transport decisions are cleared.
