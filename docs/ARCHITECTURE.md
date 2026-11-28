# Architecture map — derived guide (not a substitute for source specs)

## Actors and applications

- **Student** uses the **Flutter mobile app** for profile, virtual card, wallet, payment and history.
- **Admin/Operator** uses the **Next.js web portal** for students, issuing/provisioning/suspending cards, transactions and audit according to permissions.

## Core topology

```text
Flutter Student App ── public REST ──┐
                                    ├── NestJS Backend (Modular Monolith) ── PostgreSQL
Next.js Admin Web ─── public REST ───┘          │
                                               ├── Card/Identity/Student/Wallet/Payment/Audit
                                               │
                                         internal authenticated API
                                               │
                                      Java Simulator Service
                                               │
                                         jCardSim / APDU
                                               │
                                          Java Card Applet
                                     PIN, private key, counter, sign

Flutter ── controlled card/APDU channel [transport OPEN ADR-002] ── Simulator Gateway
```

The diagram's last line represents **intended responsibility**, not a finalized transport implementation.

## Ownership matrix

| Responsibility | Owner | Must not live in |
|---|---|---|
| Student record and access | Backend + PostgreSQL | Applet |
| Card lifecycle & registered public key | Backend + PostgreSQL | Simulator DB as independent authority |
| PIN checks and card private key | Java Card Applet | Backend logs, PostgreSQL, client app |
| APDU dispatch/runtime/session | Simulator Service | Wallet/ledger domain logic |
| Financial balance and double-entry postings | Backend + PostgreSQL | Java Card/Simulator |
| Canonical payment challenge and signature verification | Backend | Trusting client-supplied success flag |
| Student mobile UX | Flutter | Next.js Admin screens |
| Admin operations | Next.js + Backend RBAC | Unprotected public APIs |

## Payment happy path

1. Authenticated student creates PENDING payment; Backend persists canonical amount/card/currency/details and a unique expiring challenge.
2. Student confirms payment and enters PIN through controlled card interaction transport, not general Backend request/logging.
3. Applet validates PIN, card state and signs the exact **canonical binary** payload including counter.
4. Backend receives signature/counter; independently checks authority, credential/public key, challenge, status, signature and anti-replay conditions.
5. Backend atomically posts immutable double-entry entries, updates snapshot and final payment state; duplicate request cannot post twice.
6. Frontends show success/failure and transaction history from Backend authoritative data.

## Important caveats

- Original business exploration described an on-card wallet deduction, but later `database-design.md`/`backend-design.md` consistently use server-side authoritative ledger. Refer to ADR-016.
- jCardSim persistence and ECDSA behavior are **prototype requirements**, not proved capabilities.
- Top-up endpoint is designed but actual MVP UI/provider scope is open.
- Figma design is referenced, but no frame export is stored in this pack.
- These documents describe an architecture; they do not certify that runnable code exists.
