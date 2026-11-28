# UI completion report — 2026-11-28

**Status: partial.** The two applications build and serve usable development interfaces. This is not a complete production MVP: authentication, card provisioning, PIN/APDU, approved lifecycle and real wallet/payment APIs are absent. The Admin actor selector and Mobile demo session are expressly not authentication.

## Implemented screens and actions

| Surface | Available in development mode | Limits |
|---|---|---|
| Admin Dashboard | Student/card counts, total wallet balance, card status distribution, 7-day transaction chart, recent transactions, quick actions, Backend health | Counts derive from demo overlay, not PostgreSQL |
| Students | List, search, status filter, sorting, pagination, detail, create fictional student, edit new demo student or fixed demo student | No real RBAC; delete/deactivate pending business policy |
| Cards | List, detail, status filter, create one PENDING record for an active student without a current card, demo history; unavailable lifecycle controls are visibly disabled | No key/PIN provisioning, suspend, reactivate or terminate |
| Wallet/transactions | Balances, credit/debit labels, history/details, type and date filters, immutable ledger display | No financial mutation or top-up |
| Audit/Simulator/Settings | Existing audit list, provisioning history, service availability, demo roles/settings information | No Simulator Service, user management or authenticated permissions API |
| Student Home/Card/Wallet/Profile | Fixed student, card, wallet, transaction detail, wallet type filter, demo session entry/exit, refresh; PIN change is visibly unavailable | Network sync requires `DEMO_API_URL`; offline asset fallback is only a snapshot |
| Student Payment | Request amount and description, confirmation, security unavailable step, unposted result | No PIN collection, signature, Backend authorization or ledger posting |

Admin routes: `/` (all sections in local navigation), `/api/mock`, `/api/mock/students`, `/api/mock/students/{id}`, `/api/mock/cards`, `/api/mock/me`. Mobile Web route: `/` (four tabs and payment demo route). Demo actors: `admin@ssc.demo.invalid`, `operator@ssc.demo.invalid` with no credentials. Fixed student: `SV20260001`.

## Data and verification

- Persistent development overlay: `.cache/mock-data-state.json`. HTTP create/edit/card test created `SVDEMO9001`, then verified 101 students, 101 wallets, 111 cards, a zero-balance new wallet and one PENDING new card. A fresh Node process read back the edited name and card from disk. Duplicate card returned 409; invalid real-domain email returned 400; editing another seeded student and missing Origin returned 403. `node tools/mock-data/validate-state.mjs` passed wallet/ledger and relationship checks. This is same-origin demo protection, **not** user authorization.
- Cross-client test changed the fixed student's major via Admin `PATCH`, then `flutter test --no-pub --dart-define=MOCK_MODE=true --dart-define=DEMO_API_URL=http://127.0.0.1:3001/api/mock/me --dart-define=EXPECTED_DEMO_MAJOR='Cross Client Probe' test/demo_api_test.dart` passed. The original major was restored; direct Node comparison to the fixture confirmed restoration. Flutter UI was restarted with this endpoint.
- Admin `npm.cmd run typecheck`, `npm.cmd run lint`, `npm.cmd run test` (3 passed), and `npm.cmd run build` passed after the final UI changes. Backend `npm.cmd test` (1 passed) passed. Flutter `flutter analyze --no-pub`, `flutter test --no-pub` (3 passed, 3 demo-only tests skipped without defines), network adapter test (1 passed), demo logout/login widget test (1 passed with `MOCK_MODE=true`), and `flutter build web --no-pub` passed. The session test found and fixed an asynchronous `setState` refresh callback defect.
- Production Next server with `MOCK_MODE=true` returned 404 for demo read/write routes. Admin `/`, Mobile `/`, and `/api/mock/me` returned 200 in development; the Mobile origin received the expected local CORS header.
- Figma file pages `Mobile` and `Web` and their frame inventory were inspected. Design context for the dashboard returned sparse metadata; the Figma Starter plan then rejected further calls at its tool limit. No design screenshot was returned. Styling follows `docs/reference/ui-ux-design.md` and the user's supplied design tokens; no pixel-perfect claim is made.
- Integrated browser tooling returned `Unsupported dynamic tool namespace: null`. A local Chrome headless desktop screenshot attempt exited `-2147483645` and produced no image. Desktop/tablet/mobile viewport screenshots and visual inspection were **not executed**. Flutter widget tests exercised navigation and demo payment state; HTTP checks confirmed pages served, not visual layout quality.
- Final post-edit checks: Admin typecheck, ESLint, 3/3 tests and optimized build passed. Flutter analyze, default tests (3 passed, 3 skipped by demo-mode gate), explicit demo-session test (1/1) and Web build passed. `validate-state.mjs` passed with 101 students, 101 wallets and 111 cards. HTTP health/pages returned 200 on Backend 3000, Admin 3001 and Mobile 3002. This checkout has no `.git` metadata in the project or its two parent folders, so a Git diff/status could not be produced.

## Remaining issues

1. Real auth/session/RBAC/ownership, including login identifier ADR-018, are not implemented. Student Mobile has no write API and cannot modify another student's record through its UI; this is not proof of server authorization.
2. PostgreSQL schema/ORM and business APIs require ADR-001. Current local JSON overlay is deliberately limited and is not a substitute for production persistence.
3. Card credential lifecycle and provisioning require ADR-002/005/006/015/017 and Simulator integration. The demo creates only PENDING metadata.
4. Top-up/payment authorization and wallet posting require ADR-009/013 plus payment/cryptography prerequisites. No demo UI action changes the financial ledger.
5. Full browser visual review, device/emulator test, and Figma matching remain unverified due tooling/access limits.

Exact launch and reset commands are in [MOCK_DATA.md](MOCK_DATA.md). Stop each running server with Ctrl+C.
