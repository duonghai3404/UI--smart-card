# DECISIONS.md — Architecture & security decision register

**Owner approval is required to mark an OPEN item as APPROVED.** These are notes generated from source documents, not records of owner approvals.

## Interpretation

- **SPECIFIED**: stated consistently in source design; can be used as the baseline, but source documents are drafts.
- **PROPOSED**: source suggests it, project owner has not formally confirmed it in this pack.
- **OPEN**: an explicit conflict or pending choice; block dependent implementation.
- **PROTOTYPE**: technical capability must be demonstrated; do not claim support without tests.
- **FUTURE**: outside MVP unless approved separately.

## Baseline described in source specifications

| ID | Status | Source-stated decision / baseline | Source |
|---|---|---|---|
| ADR-BASE-01 | SPECIFIED | Flutter Student Mobile; Next.js Admin Web | `ui-ux-design.md`, `system-design.md` |
| ADR-BASE-02 | SPECIFIED | NestJS Modular Monolith + PostgreSQL business source of truth | `backend-design.md`, `database-design.md` |
| ADR-BASE-03 | SPECIFIED | Java + jCardSim Simulator Service separate from Backend | `simulator-design.md`, `system-design.md` |
| ADR-BASE-04 | SPECIFIED | Java Card Applet manages PIN, card private key, signature and counter | `java-card-design.md`, `security-design-v1.1.md` |
| ADR-BASE-05 | SPECIFIED | Backend verifies transaction and performs wallet / immutable double-entry ledger settlement | `database-design.md`, `api-design.md` |
| ADR-BASE-06 | SPECIFIED | REST `/api/v1`, OpenAPI 3.1, JWT/refresh + permissions | `api-design.md` |
| ADR-BASE-07 | SPECIFIED | ECDSA P-256 target, binary versioned APDU, short APDU for MVP | `java-card-design.md` |
| ADR-BASE-08 | SPECIFIED | Financial writes use idempotency, canonical challenge, counter and atomic posting | `api-design.md`, `database-design.md` |
| ADR-BASE-09 | PROPOSED | Docker Compose for local development; JSON structured logging | `deployment-design.md` |
| ADR-BASE-10 | FUTURE | Physical NTAG/NDEF and Java Card hardware; extra campus workflows | `business-requirements.md`, `system-design.md` |

## Open / prototype items — resolve before dependent code

| ID | Status | Question / conflict | Safe next action | Blocks |
|---|---|---|---|---|
| ADR-001 | OPEN | **ORM**: Database allows Prisma or TypeORM; Backend suggests Prisma | Approve exactly one; write short trade-off rationale and migration/test conventions | Permanent DB repository/migrations |
| ADR-002 | OPEN | **PIN/APDU transport** from Flutter to virtual card: direct channel vs controlled Simulator Gateway; Backend must never log plaintext PIN | Threat-model options, choose TLS/WSS transport and scoped session tickets, auth, TTL, permissions | Mobile PIN, simulator gateway, card interaction API |
| ADR-003 | PROTOTYPE | **ECDSA P-256 support** in selected Java Card SDK/jCardSim version | POC keygen/sign/verify with interoperable public key/signature | Real signing and authorization |
| ADR-004 | PROTOTYPE | **Signature encoding**: DER vs raw `r || s`, public-key point encoding, payload canonicalization | Specify test vectors in `contracts/`, run cross-language POC Java ↔ Node.js | Payment authorization |
| ADR-005 | PROTOTYPE | **Counter/key persistence** across Applet reset and simulator process restart | Fault-injection POC; document loss/recovery policy; never rebind a new key silently | Persistent virtual card lifecycle |
| ADR-006 | OPEN | **Initial PIN provisioning** and reset/replace security | Define secure bootstrap, PIN change, failed attempts, log policy and admin privileges | Provision card and PIN UI |
| ADR-007 | OPEN | **Who owns profile encryption keys?** Security v1.1 says undecided | Defer profile encryption if not mandatory; else approve authenticated encryption/key custody design | Encrypted student profile |
| ADR-008 | OPEN | **AES-GCM in MVP?** Java Card roadmap includes encrypted profile, Security v1.1 labels AES-GCM not required for MVP | Set explicit MVP scope, do not invent fallback crypto | Encrypted profile/APDU set/get |
| ADR-009 | OPEN | **Top-up in MVP?** System/API describe top-up; UX open decisions leave it pending | Decide demo ADMIN_ADJUSTMENT-only vs actual top-up UI/provider and permission model | Top-up UI and end-to-end flow |
| ADR-010 | OPEN | **Notifications**: realtime vs polling | Select based on MVP demo need and operational cost | Notification frontend/API |
| ADR-011 | PROPOSED | UI design direction, bottom navigation, and web dashboard are *Proposed*; Figma reference not imported | Confirm actual frames/tokens and screen inventory | Pixel-accurate UI |
| ADR-012 | OPEN | **Simulator timeout semantics**: state may have changed while backend gets timeout | Define command reconciliation, no blind retry and state readback strategy | APDU retry workflow |
| ADR-013 | OPEN | **Payment actor/merchant model** and required ledger accounts for demo | Align payment API, wallet entries, merchant/clearing accounts, test data | Payment integration |
| ADR-014 | OPEN | **Production deployment**: hosting, backup target/RPO, secret store | Keep local Compose for development; decide before production | Prod rollout |
| ADR-015 | OPEN | **Card status transitions** and suspension/reactivation vs rekey/reissue policy | Harmonize Card API, Applet states and credential lifecycle | Card lifecycle E2E |
| ADR-016 | OPEN | Original business doc puts balance deduction on Applet; newer DB/backend designs make Backend authoritative | Accept Backend-authoritative online wallet; treat original as historical or formally revise spec | Payment architecture review |
| ADR-017 | OPEN | `java-card-design.md` SIGN_TRANSACTION says the command input omits the 4-byte counter (116 bytes), but its example uses `Lc=0x78` (120 bytes). The signed payload is 120 bytes after the Applet adds the counter. | Protocol owner must approve the command `Lc` and exact rejection behavior for the other length; update examples and byte vectors together. | SIGN_TRANSACTION implementation, simulator/APDU contract, payment signing |
| ADR-018 | OPEN | `api-design.md` section 4.1 defines login request field `username`, while `database-design.md` section 3.1 defines `users.email` but no `username` column. | Product/API/data owners must choose login identifier and align API, schema, UI and tests. | Identity persistence, login endpoint, admin/mobile login UI |

## Reversible development assumption (2026-11-28)

**DEV-NOTE-001 — Shared read-only fixture for UI previews.** The Backend currently has no business tables, ORM choice or protected read APIs. Until those contracts are approved and implemented, the two frontends use one deterministic fictional fixture: the Admin Web reads it through a development-only typed `/api/mock` adapter, and Flutter bundles an identical copy as an asset. Both require explicit `MOCK_MODE`; production builds disable the adapter. This is an implementation convenience for UI demonstration, not an approved persistence, authentication, card or payment architecture. Replacing the adapters with real API repositories remains part of T31–T34. See `MOCK_DATA.md` and T42.

**DEV-NOTE-002 — Local persistent UI demo overlay (2026-11-28).** The user explicitly authorized functional demo CRUD when NestJS business APIs/PostgreSQL seed are unavailable. Admin Web therefore writes only limited fictional student records and unprovisioned PENDING card records to an ignored local `.cache` JSON overlay. Flutter may read its fixed demo student through a read-only `/api/mock/me` adapter. The overlay preserves existing ledger entries and wallet balances; it does not authorize users, provision keys, verify PINs or settle payments. This is reversible development behavior, not approval of ADR-001/009/013/015/018 or a production API contract. The previous DEV-NOTE-001 read-only description records the earlier state and is superseded only for these specified demo mutations.

## Required protocol/test vector decisions

Before TASK-08 / TASK-24, add approved examples to `contracts/`: canonical payment payload bytes; UUID encoding; endian; amount units; ECDSA curve; signature encoding; public-key encoding; APDU CLA/INS/SW mapping; challenge TTL; counter increment/consumption semantics; idempotency and duplicate response semantics. **Do not substitute JSON signing for binary signing without approval**.

## Decision record template

```markdown
### ADR-XXX — Title
Status: PROPOSED | APPROVED | SUPERSEDED
Date:
Owner:
Context:
Options considered:
Decision:
Consequences/security impact:
Source documents:
Prototype/test evidence:
```
