# MVP requirement → owner → source → tasks (starter matrix)

| Req | Capability / invariant | Primary owner | Main source references | Tasks |
|---|---|---|---|---|
| R-01 | Student/Admin authentication, token rotation, RBAC | Backend | api-design, security v1.1 | T14,T18 |
| R-02 | Student profile CRUD and own-data access | Backend, Admin & Mobile | api-design, backend-design | T15,T31,T34 |
| R-03 | Issue/provision/activate/suspend/replace card | Backend, Simulator, Applet | system-design, java-card-design, api-design | T16,T17,T21 |
| R-04 | Card owns PIN and private key | Applet | java-card-design, security v1.1 | T09,T10 |
| R-05 | Use APDU with defined encoding/status | Applet, Simulator | java-card-design, simulator-design | T08,T21 |
| R-06 | Virtual card session isolation and scoped access | Simulator/Gateway | simulator-design, api-design | T21,T22,T23 |
| R-07 | Public key registration and ECDSA verification | Applet, Backend | java-card-design, security v1.1 | T10,T11,T17,T26 |
| R-08 | Server challenge + counter anti-replay | Backend, Applet | api-design, security v1.1 | T11,T25,T26 |
| R-09 | Atomic wallet/ledger double-entry settlement | Backend, Database | database-design, backend-design | T24,T27 |
| R-10 | Idempotent payments under retry/concurrency | Backend | api-design, database-design | T25,T27,T38 |
| R-11 | Wallet balance and history | Backend, Mobile | api-design, ui-ux-design | T28,T34 |
| R-12 | Admin management UX | Next.js | ui-ux-design | T30–T32 |
| R-13 | Student Mobile UX | Flutter | ui-ux-design | T33–T36 |
| R-14 | Error responses, audit & secure logging | Backend, Simulator | api-design, deployment, security v1.1 | T18,T19,T22,T39 |
| R-15 | Local Docker & database persistence | Infrastructure | deployment-design | T06,T39,T40 |
| R-16 | Simulator restart/recovery behavior | Simulator, Backend | simulator-design, security v1.1 | T12,T17,T40 |
| R-17 | Card suspension denies authorization | Backend, Applet | security v1.1, api-design | T16,T26,T38 |
| R-18 | NFC/NTAG physical extension | Future scope | business-requirements, system-design | Excluded from MVP |

This is a navigational index, not a full automatically parsed requirement database. Validate all endpoint field names, flags, status words and transaction semantics in original specs before coding.
