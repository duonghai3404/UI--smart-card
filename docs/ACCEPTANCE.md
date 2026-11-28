# Cross-cutting acceptance & security test checklist

## API

- Success/error envelope and domain error codes match `api-design.md`.
- UUID and ISO 8601 UTC are consistent. Monetary amounts are JSON decimal-integer strings per API contract.
- Every secured endpoint checks both role/permission and record ownership (not just authentication).
- Pagination and validation errors are deterministic; never leak stack traces or secrets to clients.
- Document public/internal API separation; internal Simulator Service does not get an Internet route.

## Applet & card protocol

- Unsupported CLA/INS, malformed `Lc/Le`, invalid payload version, unauthorized state return spec-consistent status words.
- Wrong PIN decrements attempts; blocked PIN prevents signing; no PIN/private-key recovery through APDU.
- ECDSA P-256 implementation verified on selected runtime; exported public key interoperates with Backend verification.
- Cryptographic signature binds the **complete** canonical transaction context; a changed amount/card/nonce is rejected.
- Counter progresses monotonically; replay tests cover same, smaller and wraparound values.
- Reset/restart behavior is measured, and loss/reprovisioning does not silently orphan or clone active identity.

## Wallet & payment

- Every monetary change creates a balanced double-entry posting and is atomic with payment status/challenge consumption.
- Duplicate idempotency key cannot create an extra posting; conflicting payloads under same key rejected per contract.
- Concurrent debits cannot overspend; row locks/constraints actually tested.
- Challenge expires, is single-use and belongs to correct payment/card; blocked/terminated cards cannot sign/authorize.
- Simulator timeout has an unknown-outcome recovery path (not unconditional retry).
- Ledger entries are append-only after posted; test rejected edits/deletes.

## UX

- Student Flutter: profile, virtual card/status, wallet/history, payment and PIN flow for approved MVP.
- Admin Next.js: student/card management, state changes, transaction and audit visibility as authorized.
- Loading, empty, validation, network failure, forbidden and success states exist.
- No actual PIN in telemetry, navigation arguments, persistent client logs or screenshots.
- Screen fidelity is judged against approved Figma node screenshots/tokens, not invented mockups.

## Deployment

- Health/readiness endpoints; structured redacted logs; containerized local setup with persistent Postgres volume.
- `.env.example` contains placeholders only; no committed production keys or PII.
- Backup restores to a clean DB and checks business consistency.
- Deployment remains a proposed local MVP until production decisions are explicitly approved.
