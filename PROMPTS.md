# PROMPTS.md — Copy/paste prompts for Codex

All prompts assume Codex is opened at repository root. **Do not batch multiple features into one implementation request.**

## P00 — First prompt: understand the entire project (NO CODING)

```text
You are an architect working on Smart Student Card.
Read AGENTS.md, README.md, docs/INDEX.md, docs/ARCHITECTURE.md,
DECISIONS.md, PLANS.md and TASKS.md. Then inspect all 11 documents
under docs/reference/; use source DOCX files if a diagram/table is unclear.

Create a concise architecture inventory, a dependency graph, a table
of contradictions/underspecified requirements with file references, and
an implementation plan for P0. Propose ADR resolutions but do not
approve them, do not overwrite historical docs, and do not generate
application code. Flag any source file that could not be read.
```

## P01 — Decision workshop (NO CODING)

```text
Inspect DECISIONS.md and cross-check the exact source sections.
Rank OPEN/PROTOTYPE items by impact and implementation dependency.
For each, describe options, security/correctness tradeoffs, smallest
validation experiment, and recommended MVP default clearly marked
as recommendation. Update DECISIONS.md only with proposed entries,
not APPROVED status. Do not implement code.
```

## P02 — Java Card crypto POC

```text
Read AGENTS.md, docs/reference/java-card-design.md and
security-design-v1.1.md and the relevant ADRs. Plan and implement
T08-T11 in separate small commits/tasks, starting with T08 only.
Use the exact APDU constants from the specification, test malformed
and blocked commands, avoid logging sensitive APDU data. Before T10,
check jCardSim/Java Card version support for ECDSA P-256 and record
proof using repeatable tests. Do not claim persistence until T12.
```

## P03 — Backend repository foundation

```text
Read AGENTS.md, docs/reference/backend-design.md,
database-design.md, api-design.md and DECISIONS.md. Propose the
minimum NestJS modular-monolith scaffold for task T05.
Do not choose Prisma/TypeORM while ADR-001 is OPEN. Once approved,
implement only T05, then run and report build/lint/tests.
```

## P04 — PostgreSQL schema

```text
Implement T13 only after ADR-001 is APPROVED. Derive schema and
constraints from docs/reference/database-design.md. Include student,
card, credential, wallet, ledger, payment, challenge and audit models
needed for approved MVP. Do not create balance-changing shortcuts.
Write migration/rollback and constraint tests. Show table relationships
and risky uniqueness/locking assumptions before coding.
```

## P05 — Student & Card APIs

```text
Implement one task (T15 or T16) using the NestJS modular architecture.
Inspect api-design.md, backend-design.md, database-design.md and
security-design-v1.1.md. Match /api/v1 paths, success/error envelopes,
UUID, permissions and DTOs. Write IDOR/ownership, validation and
illegal-state negative tests. Run checks and update PROGRESS.md.
```

## P06 — Simulator Service

```text
Implement T21 only. Follow simulator-design.md and java-card-design.md.
Use a per-session APDU execution lock or equivalent sequential behavior,
strict card/session isolation, TTL and bounded resource usage.
Test session concurrent access and expired/unknown sessions. Do not
provide a public PIN endpoint or expose internal simulator API.
```

## P07 — Wallet and ledger

```text
Implement T24 only. Read database-design.md, backend-design.md,
security-design-v1.1.md, api-design.md. Model immutable double-entry
ledger and wallet snapshot, with balanced entries, atomic posting,
row-level concurrency protections and negative tests for overdraft,
double posting, duplicate requests and rollback.
```

## P08 — Payment authorization

```text
Before T26, validate ADR-003/004/005 and APDU test vectors.
Implement only T26 with challenge/expiry/one-time use, card &
credential checks, canonical signed payload, ECDSA verification and
strictly monotonic counter. No ledger mutation in the verification
helper. Include replay, bad key, wrong amount, wrong card, expired
challenge and malformed signature tests.
```

## P09 — Next.js Admin UI from Figma

```text
Read ui-ux-design.md, docs/FIGMA_REFERENCE.md and approved design
context/frame exports. Implement T30 only, using a shared token system
and reusable components. Do not guess exact Figma values if the frames
are unavailable. Provide responsive/sidebar/keyboard/accessibility
states and compare actual screenshots with supplied design assets.
```

## P10 — Flutter Student UI from Figma

```text
Read ui-ux-design.md, api-design.md, docs/FIGMA_REFERENCE.md and the
approved Figma frames. Implement T33 only: architecture, auth shell,
router and design tokens. Do not build payment signing until approved
PIN channel and backend are ready. Test navigation, small screens and
loading/empty/error states.
```

## P11 — Review changed code

```text
Review git diff for the last task against its acceptance criteria and
relevant specs. Look for auth/IDOR, financial concurrency, crypto/API
contract mismatches, security log leaks, missing negative tests and
unnecessary changes. Run available tests; separate failures actually
observed from unrun tests. Apply minimal fixes, then summarize.
```

## P12 — Update documentation and handoff

```text
Update PROGRESS.md based only on observed repository state and tests.
For each task, record changed paths, commands run, pass/fail evidence,
open risks, changed contracts, follow-up tasks and the next blocker.
Do not claim all tests pass unless command output proves it.
```

## P13 — Build end-to-end demo

```text
After P2-P7 gates are complete, implement/review T37. Write a
reproducible flow: admin creates student/card, provisions key, student
creates payment, enters PIN over the approved card channel, card signs,
backend verifies and atomically posts double-entry ledger. Capture
trace IDs and expected DB state. Test duplicate, replay and suspended
card cases. Use demo data only; no production credentials.
```
