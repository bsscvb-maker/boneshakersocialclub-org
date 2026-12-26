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

## Permanent route candidate — Dec 25, 8:35 PM ET

The new server coordinator supports the three current Event Center tabs, not
just the previously copied event. The source change remains **disabled**.
The live application still uses Sheets. The following are staged in this
draft only:

- `EventsCoordinator.gs` processes the verified broker's Events status/list/
  save actions using stable IDs, current direct workbook permission plus portal
  roles, exact revisions and parent checks. The secretary remains read-only
  with explicit parent and per-tab grants. There is no generic collection
  access, caller-provided source switch, deletion, retry or fallback.
- `EventsBindings.gs` binds the coordinator to the private Apps Script lock,
  exact B5:J reservation journal, all five fresh actual quota metrics, and a
  separate append-only `Events Checkpoints` tab. It checks project billing
  before execution, uses a dedicated Firebase Auth ID token pinned to a
  configured UID (not broad IAM for document requests), and writes no provider
  document until the reservation and durable checkpoint are verified. Ambiguous
  results freeze future Events operations. No real scoped credential exists yet.
- `events-rules.fragment` is an additive candidate only, with a placeholder
  service identity and two proposed child collection names. It is not a
  complete replacement ruleset. Provider simulator `events-rules-simulator.py`
  merged it only in memory with the exact currently released rules hash:
  **47/47 passed**, no rules compiler warnings, and the released hash remained
  unchanged. The simulator treats ISO-looking JSON strings as timestamps;
  candidate rules support historical date-only strings for exact restore,
  normal server writes use a validated ISO string encoded as Firestore
  `stringValue`. The live typed ISO path still needs acceptance testing.
- `docs/management/events-cutover-client.mjs` and
  `events-cutover-wiring.mjs` route only the known Events sheet-shaped calls
  through server authority, retain permissions and original audit behavior,
  refuse stale revisions, and do not fall back on provider error. The staged
  navigation hook is OFF until broker and source-protection acceptance.
  Unrelated Club Records and other modules keep original routes.
- `events-source-rollback.mjs` plans exact source restoration with every
  post-switch change and child record, not just the original baseline.
  Diverged archives, orphan children and partial readback block reopening
  Sheets. It is a pure plan, not a deployed restore executor.
- 79/79 Node checks + 5/5 Python canary tests pass; the prior 39/39 released
  rules tests continue to describe the unchanged production rules. No new
  production Firestore document requests or charges occurred in this phase.

### Deployment order / remaining pass criteria

1. Establish independently operating, owner-private usage collection and
   genuine provider evidence for storage and month-to-date outbound transfer.
   At recheck, the Firebase console explicitly showed Spark/no-cost but
   its Firestore Usage view exposed only operations; the Usage and Billing
   screen did not give measured storage or transfer. The private relay had
   fresh operations as of 01:34:12 UTC (11,065 reads, 4,046 writes, 76 deletes), both byte fields blank, and the
   manual snapshots were also blank. The existing cloud collector project
   had only a probe function and zero installed triggers when inspected.
   Do not record missing metrics as zero. Do not enable Blaze or use paid
   services to obtain them.
2. Before configuring any service identity, verify the actual empty child
   collection names against live inventory; scope the new Firebase Auth
   identity to exactly the three collections. Store credentials only in
   private Script Properties and validate the exact UID and email. Keep
   ordinary clients' existing rules unchanged; deploy only after actual
   UID/rule tests and typed live request acceptance. Do not grant unrestricted
   IAM document access as a substitute.
3. Install the reviewed scripts in the existing access/audit broker, behind
   its existing verified-email/token check. Route only
   `portalEventsStatus`, `portalEventsList`, and `portalEventsSave`
   to `orEvtCoordinator_(orEvtBindings_(freshVerifiedBrokerIdentity)).handle(request, verifiedEmail)`;
   the callback is SERVER code calling the existing fresh role lookup, not
   a client-supplied identity. Retain all other broker actions and existing
   deployment for rollback. Review scopes and service execution permissions.
   Initialize an owner-private checkpoint tab with `OR_EVT_CP_HEADER`;
   verify only the authorized service/operator can write the journal and
   checkpoints. The old browser preview and every other reservation writer
   must share the exclusive server reservation boundary or be disabled.
   Existing direct workbook owner/editors are reconciled, not removed from
   unrelated workbook tabs.
4. Configure private properties with `ONEROAD_EVENTS_MODE=sheets`,
   `ONEROAD_PRIVATE_JOURNAL_ID`, source workbook and secretary identity.
   Keep `ONEROAD_EVENTS_VERIFIED_GATES` unset until all requirements are
   independently proven. Never publish credentials/IDs in public source.
   Deploy broker in Sheets mode, verify existing real administrator/secretary/
   direct-editor/unauthorized account behavior, then deploy the guarded UI
   hook with the broker ready while source still Sheets and check desktop
   and mobile. Observe no Firestore mutation.
5. Reconcile the live event, assignments and checklist with a current source
   snapshot. Protect the three old tabs from direct writers, including an
   explicit owner procedure not to edit the archived source; verify no
   legacy application/automation writes. The signed email relay inspected
   previously is independent of the workbook. Ensure rollback can preserve
   every new Firestore record and verified checkpoint. Protect all other
   tabs and roles unchanged.
6. Under the durable exclusive service lock, transition source to `hold`,
   freeze legacy writes, recheck actual quota, reconcile again, and activate
   `firestore` only if all independent gates pass. Verify actual normal
   event create/edit, child assignment and checklist paths, constrained
   secretary access, no residual legacy writes, no duplicate record, and
   controlled rollback. No ordinary delete endpoint. If the source must
   reverse, hold the broker, reserve the scoped export, verify the protected
   archive, restore the complete current authoritative snapshot, compare
   every field on readback and reopen Sheets only after exact verification.
   Never fall back while new Firestore data might be untransferred.
7. Mark OneRoad complete only after live operational acceptance. Until then
   keep Sheets authoritative and do not move on to Bike Nights. Both
   storage and transfer remain unverifiable on the current Spark view; a
   new policy using estimates instead of measured 90% limits requires an
   explicit decision, not a silent change.

Run the candidate suite: `node --test docs/management/tests/*.test.* tools/oneroad-server/*.test.cjs`
and `python tools/oneroad-server/event-canary.test.py`.

## Deployed status-only first stage — Dec 25, 8:45 PM ET

`EventsStageStatus.gs` is deployed in the existing BSSC Portal Access and
Audit broker, version 6 (previous version 5 is the rollback). It is **not**
the production Firestore coordinator. After the existing token verification,
inside `portalControlRequest_(request,email)`, immediately after
`const isAdmin = email === PORTAL_WEB_ADMIN;`, insert only:

```js
if(action==='portalEventsStatus')return orEvtStageStatus_(email);
if(action==='portalEventsList'||action==='portalEventsSave')throw Error('HOLD: Events Firestore route not active.');
```

Append the status file to the prior unchanged broker source. Existing
deployment URL, execution identity and access policy are unchanged. No
additional OAuth scope approved. The private editor-only self-test completed
successfully: source=sheets adminReadWrite=3 secretaryWrite=0 noFirestore=true.
The existing signed-in Web Administrator portal still reported 10/10 modules
Operational and Events & Volunteers Ready / Google Sheets. Direct browser
navigation to the web app returned a Google Drive error, so the actual new
authenticated status RPC still needs client acceptance. The UI hook is off;
the editor self-test is not a live secretary browser session.

All 85 Node and five Python checks passed. There was no Firestore call from
the new stage and no new business-record write. The monitoring collector's
actual execution log confirmed HTTP 403 PERMISSION_DENIED due to billing
being disabled. Keep Spark, do not enable billing for a quota API. Independent
collector and measured storage/monthly transfer remain unverified; preserve
the 90% cap and hold the operational source switch.

## Bike Nights formula replacement and edit contract

See `docs/management/oneroad-operational-cutover-checklist.md` for the new
read-only live workbook parity evidence and local Bike Nights stage. All
1,713 existing formulas accounted for; all three populated source view
arrays matched exactly, with no Firestore reads or writes. The source order
and exact typed edit contracts are staged locally, not deployed. A verified
private immutable document ID/order map, server-hosted view derivation,
trusted existing role lookup, bounded service rules, exclusive quota and
checkpoint enforcement, actual source protection and live end-to-end
acceptance remain mandatory. No source activity is switched until all verified
90%-cap gates pass. The library recovery checkpoint (if saved) is private and
not a repository publication.

## Owner-approved temporary missing-byte evidence exception (Dec 25–26)

The owner authorized exactly 24 hours from 2026-12-26T02:03:39Z through
2026-12-27T02:03:39Z (Dec 25 9:03:39 PM through Dec 26 9:03:39 PM ET).
The exact authorization row exists on the owner-only journal's
`Temporary Byte Exception` tab and has been read back. Its project, scope and
timestamps must match the fixed reviewed one-time approval. This relaxes only
the missing storage/outbound evidence gate, not the actual daily-operation
caps, known byte caps, reservation stop, billing-off check, identity,
legacy-write freeze, reconciliation, rollback or operational tests.

`oneRoadEvaluate_` distinguishes strictly measured evidence
(`quotaEvidenceReady`, still false if any bytes are unknown) from temporary
execution eligibility (`quotaExecutionReady`, false after expiry or on
missing/stale operations, known measured limit, reservation limit or bad
approval). Neither observation nor reserved bytes are fabricated.
The server binding rechecks expiry before new provider operations and commits;
readback of a previously reserved commit may finish across expiry for safety.
If actual storage/transfer remain unavailable when the exception expires,
new operations hold; never silently switch back to a stale spreadsheet.
Permanent production activation must account for that service continuity
requirement before switching source.

The owner-only `Events Checkpoints` tab was created in the existing private
journal with the exact nine-column header and verified empty. No sharing
change, Firestore request, or business-record mutation. This does not establish
a distributed production lock or deployed runner. All 107 Node + 5 Python
tests passed, including expiry, invalid authorization, real-cap refusal and
commit/readback boundary tests. The code is a candidate until reviewed,
published, and actually installed in the existing broker.

### Bike Nights candidate, not deployed

`bundle-bike-nights.py` builds `BikeNightsCore.gs` from the reviewed pure
view/edit contracts. `BikeNightsCoordinator.gs` and `BikeNightsBindings.gs`
provide candidate status/list/save actions behind the existing broker's fresh
verified identity. One bounded scan serves permitted views (149 records;
153 reserved reads); raw rows expose only stable document IDs and revisions.
Edits use exact revision guards, a durable private checkpoint and readback;
formula columns and create/delete remain blocked. The additive
`bike-nights-rules.fragment` needs provider acceptance and a pinned dedicated
identity, not merely static testing. The two private journal tabs exist and
are header-verified empty. Actual stable order reconciliation is outstanding.
The client adapter and `bike-night-navigation.patch` are staged and disabled:
review/rebase against current unified source before applying; never enable
until live server, rules, source/dependency protection, real roles, rollover,
rollback and post-exception continuity are verified. 121 Node plus 5 Python
local tests pass. No Firestore operations, production authority switch or
billing changes occurred. GitHub remains inaccessible (404).
