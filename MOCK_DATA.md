# Development demo data

The project currently has no business PostgreSQL schema or authenticated NestJS CRUD endpoints. Its development demo uses a deterministic **fictional** fixture and a local persistent overlay. The overlay is a UI development adapter, not the approved production architecture. It never writes to PostgreSQL.

## Data and persistence

- `tools/mock-data/generate.mjs` creates 100 students, 100 wallets, 110 cards, 500 transactions, 102 ledger accounts, 500 posted ledger transactions, 1,000 balanced ledger entries, provisioning history and audit events. Seed: `ssc-demo-v1-0x5c2026`; anchor: `2026-11-28T23:59:59Z`.
- Admin Web serves the fixture through `GET /api/mock`. Successful demo mutations are written atomically to `.cache/mock-data-state.json`; this file is ignored by Git and survives browser refresh and server restart. The generated fixture remains unchanged.
- `POST /api/mock/students` creates a fictional student, user, zero-balance VND wallet and wallet ledger account. `PATCH /api/mock/students/{id}` edits a new demo student or the fixed demo student `SV20260001`. Server validation requires `SVDEMO` codes and `.demo.invalid` email for new records. Existing student codes cannot be changed.
- `POST /api/mock/cards` creates one current `PENDING` record for an active student who has no current card. It records demo history and audit. It does **not** provision a Java Card, generate a key or verify a PIN.
- Student Mobile can fetch `GET /api/mock/me`, which contains only fixed demo student `SV20260001`, their wallet/cards/transactions. Pass `DEMO_API_URL` at launch. The app has a refresh button. If no endpoint is configured, it uses the bundled fixture asset and will not reflect Admin edits.
- No UI/API writes to posted transactions, ledger entries or wallet balances. Payment flow is an explicit interface simulation with no PIN collection, signing, authorization or settlement. No actual authentication/RBAC exists; the Admin actor picker only changes a label. Same-origin requests are required for demo writes, but that is not user authorization.

## Commands

From `Smart_Student_Card_Codex_Starter_Pack`:

```powershell
node tools/mock-data/generate.mjs
node tools/mock-data/validate.mjs
node tools/mock-data/validate-state.mjs  # after at least one demo write
node tools/mock-data/reset.mjs           # explicitly discards local overlay
```

Run in three separate terminals. Use the project root as `$root` in each terminal:

```powershell
$root='D:\HocBai\Nam5_Ki1\theThongMinh\smart-student-card\Smart_Student_Card_Codex_Starter_Pack'
cd "$root\services\backend"
npm.cmd run start
```

```powershell
$root='D:\HocBai\Nam5_Ki1\theThongMinh\smart-student-card\Smart_Student_Card_Codex_Starter_Pack'
cd "$root\apps\admin-web"
$env:MOCK_MODE='true'
npm.cmd run dev
# http://127.0.0.1:3001
```

```powershell
$root='D:\HocBai\Nam5_Ki1\theThongMinh\smart-student-card\Smart_Student_Card_Codex_Starter_Pack'
cd "$root\apps\student-mobile"
$env:GIT_CONFIG_COUNT='1'
$env:GIT_CONFIG_KEY_0='safe.directory'
$env:GIT_CONFIG_VALUE_0=("$root\.cache\flutter-sdk").Replace('\','/')
$env:APPDATA="$root\.cache\flutter-appdata"
$env:LOCALAPPDATA="$root\.cache\flutter-localappdata"
& "$root\.cache\flutter-sdk\bin\flutter.bat" run -d web-server --web-hostname=127.0.0.1 --web-port=3002 --no-pub --dart-define=MOCK_MODE=true --dart-define=DEMO_API_URL=http://127.0.0.1:3001/api/mock/me
# http://127.0.0.1:3002
```

For an Android emulator use `--dart-define=DEMO_API_URL=http://10.0.2.2:3001/api/mock/me` if Admin Web is reachable from the emulator; the current development server binds loopback, so that requires changing its listen address deliberately. A physical device needs a reachable development host and corresponding CORS/network policy. Neither was verified here.

## Safeguards and limits

Both adapters require explicit `MOCK_MODE=true` in development. Next production routes return 404 even when the variable is set; Flutter release builds ignore mock mode. Demo data contains no real PIN, credential or payment secret. The fixture uses integer VND strings and balanced entries. Mutations leave the ledger immutable and can be checked with `validate-state.mjs`.

Card provisioning/suspend/terminate, student deletion/deactivation, wallet top-up, real login/RBAC, password/PIN changes and actual payment remain unavailable pending the contracts and decisions listed in `DECISIONS.md`. The current API design does not define unrestricted hard deletion of historical students/cards. Do not treat a simulated screen as proof of physical card or payment security.
