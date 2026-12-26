# Owner-only server preflight — staging only

`Preflight.gs` is a standalone Apps Script candidate for the existing
OneRoad journal. It is not installed or deployed. It makes no Firestore
request and writes nothing. A passing preflight is **not** cutover approval.

## Configuration and permissions

In a private, owner-restricted Apps Script project, set
`ONEROAD_OWNER_EMAIL` and `ONEROAD_PRIVATE_JOURNAL_ID` as private Script
Properties (not source code). Both Google Workspace active and effective user
must match the configured owner. No anonymous web app; do not make the
journal or settings public. Use the existing private journal, not a copy.
The current browser-side previews do not confer server execution authority.

The script uses a server script lock, checks exact headers at Ledger!B5:J, provider project,
freshness, quota periods, manual byte evidence, and current reservations.
It conservatively counts all applicable migration reservations against the
observed provider numbers as well as applying the separate 80%-of-90%
reservation stop. It has no client-provided metric, identity or plan.

A production mutation service must maintain the same exclusive lock across
reservation, persisted pre-change checkpoint, conditional commit, readback,
and checkpoint completion; an interrupted or ambiguous operation must hold
until reconciliation. The journal and checkpoint store must be writable only
by the authorized server path. A readable sheet and a lock alone are not a
durable production executor. Authenticate the server role and restrict access
by document/operation. Never use an unrestricted Google admin/ADC token as a
substitute for collection-level Firebase rules. No credentials belong in
public code, browser storage, logs, or this repository.

Current deployed rules permit only administrator list queries (Events limit 2,
Bike Nights limit 150) and deny all Get/Create/Update/Delete. A production
credential/rules design must be separately proven and staged before any live
write is enabled. Existing management portal code still reads/writes Sheets
directly; source authority must not be switched until those paths and
dependent scripts have been reconciled.

## Acceptance evidence, Dec 25 2026 ET

- Cloud Monitoring, 01:09:11 UTC Dec 26: storage metric query across the entire
  project with a 24-hour interval yielded zero series, no pagination or
  execution errors. The Firestore metric descriptor inventory lists storage
  byte metrics and network connection/listener counts, not billable outbound
  transfer. Service Usage/Monitoring quota metric inventory includes
  database and operation counters, not the required monthly outbound bytes.
  No measurement is inferred from an absent time series.
- Code of the released Cloud Firestore rules (SHA-256
  `85b3c64ea8aad4de30008941971c874422cb02c844f73617d16372fc9065e9c1`)
  passed 39/39 provider rules-simulator cases against synthetic paths.
  Bounded administrator lists passed; anonymous/member/identity spoofing,
  invalid limits, CRUD on both pilot collections, and other collections
  denied. The rules simulation itself made no Firestore document requests or rules deployment.
- Rollback rehearsal in `docs/management/oneroad-operational-adapter.mjs`
  stores synthetic verified checkpoints and performs separately reserved
  exact-revision restoration, including blank/null Bike Night planning
  flags, and synthetic create cleanup only with express test confirmation.
  It rejects unauthorized or newer-revision rollback, unknown outcome,
  and missing quota evidence. The live synthetic canary cleanup below is separate from production restoration of business records.

Run all local pilot and server preflight tests:

`node --test docs/management/tests/oneroad-*.test.* tools/oneroad-server/preflight.test.cjs`

## Live synthetic canary — PASS, 8:21 PM ET, Dec 25

The approved one-time, bounded pilot ran the one-off operator tool
`event-canary.py` against the real Firestore project with the existing
Web Administrator identity. It is **not** the production service or a client
authorization test. Billing was independently confirmed disabled and the
released rules hash was unchanged. The existing event matched Sheets exactly
before and after the test (one event, zero assignments, zero checklist items).
A synthetic document was conditionally created, verified, conditionally edited,
verified, then conditionally removed using its exact revision. Its absence
and the original event's unchanged revision were verified. The private
operator checkpoint reached complete; no actual business record was changed.

Before any Firestore activity, two append-only journal entries were persisted
and read back from the actual Ledger!B5:J layout. Total estimated reservation:
16 reads, 2 writes, 1 delete, 128 KiB storage and 2 MiB transfer, including
rollback. The known actual operations plus all reservations remained below
the 90% caps. Storage and monthly outbound measurements are unavailable;
these estimates are not measured usage. The owner authorized only this
bounded exception; there is no general bypass. The tool refuses a repeat
when the live pilot reservation is present. Operator-local flock and durable
checkpoint are not a distributed production lock.

The existing access broker verifies Google access tokens and maintains scoped
portal role permissions. Secretary access to Events tabs is read-only;
direct workbook access includes three existing file editors/owner. A real
source switch must preserve these permissions, reconcile direct writers,
route all supported reads and writes through the verified service, and avoid
any silent fallback to Sheets. The separately inspected signed event request
email relay contains no spreadsheet access and has zero installed triggers;
do not change or invoke it as part of this pilot.

Local canary test: `python tools/oneroad-server/event-canary.test.py`.

**HOLD FOR OPERATIONAL SWITCH:** The live canary completed; normal Events
workflows remain on Sheets. No measured storage or transfer readings, no
scoped deployed production mutation service, and no verified retirement of
direct Sheets writes. No IAM, billing, released rules, or legacy repository
changes. Spark remains free.
