# Operational pilot handoff — NOT a production cutover

Source data remains authoritative in Sheets. The status-only broker stage described
below is deployed; the Firestore route, public UI hook, and operational authority
remain disabled. No billing, archived repository, or Firestore rules changes. The explicitly approved
one-off operator canary did exercise real Firestore create/edit/cleanup on a
synthetic record; it is not the portal execution path.

Order: Events & Volunteers, Bike Nights, Shipments, Club Records, Storage Inventory,
Task Tracker, Sponsorships, Marketplace, Bikes for Tykes, Finance, Membership.
Do not move the next module ahead of a verified predecessor.

## Pilot contract and gates

- Events & Volunteers: source event reconciled to the existing clubEvents
  document; child tabs are empty. The request compiler deliberately refuses
  child writes until both collection names, linked-parent validation, identity,
  and scoped rules are independently tested. The existing read-only preview
  accepts date-only Updated At values; the operational adapter must also safely
  support ISO timestamps before it replaces that preview.
- Bike Nights: 149 baseline documents reconciled. The first supported mutation
  is only the planning flag. Never overwrite visited, date, location, or other
  fields, and never infer a new stable ID from changed source row ordering.
  Raw historical editing and other Bike Nights operations are not yet cut over.
- Actual quota checks: all five fresh verified readings, same Pacific quota
  day/month where applicable. 90% of Spark quotas is the maximum; the separate
  reservation journal holds before 80% of that allowance. Missing storage or
  outbound transfer stays unknown, not zero. Monitoring lag must be accounted
  for conservatively against concurrent portal activities.
- Before production: establish an authenticated server-side coordinator with
  exclusive durable reservation, no paid services, read-after-reservation,
  appropriate access rules, scoped identity, and bounded request/readback.
  Browser locks and synthetic identity are not a production security boundary.
  Production execution remains disabled in oneroad-budget.mjs.
- Reconcile current source and target again, verify permissions and all member
  and administrator workflows, and retain a current export/rollback baseline.
  No switch while apps, scripts, or automations still write the Sheets copy.
- Synthetic tests exercise typed REST request compilation, create-only/revision
  preconditions, one-field Bike Nights update, full readback, duplicate/stale
  conflict detection, quota refusal, role refusal, and ambiguous outcome hold.
  These offline tests do not assert a real live write succeeded; separate live canary evidence is below.
- Synthetic rollback is now implemented and tested: verified checkpoint, exact
  revision, separate reservation, original null flags, explicit synthetic-only
  create cleanup, and refusal on newer changes or ambiguous outcomes. Production business-record checkpoint persistence, recovery and rollback acceptance remain required.
- The draft owner-only read-only Apps Script preflight is in
  tools/oneroad-server. It gates on private server-configured journal data and
  lock, not client-supplied identity or numbers; production remains disabled.
  Provider storage returned no series, outbound bytes were unavailable, and
  39/39 provider rules simulation cases passed the current read-only rules.
  See tools/oneroad-server/README.md for evidence and remaining gates.

## Live acceptance — Dec 25, 8:21 PM ET

- **Passed:** one bounded real Firestore synthetic create, readback, edit,
  readback, revision-conditional cleanup, and confirmed absence. Original
  event and source stayed unchanged. Billing disabled; original rules unchanged.
- Two private quota reservations persisted and verified (16 reads, 2 writes,
  1 delete, estimated 128 KiB storage and 2 MiB egress, including rollback).
  Known operation totals and reservations stayed inside the 90% limits.
  Owner approved a one-time bounded exception for unavailable provider byte
  measurements, not an ongoing exception or change to the quota policy.
- Corrected the private ledger offset to B5:J in server preflight.
- Existing verified Google identity/role broker has a restricted secretary
  path (Events read-only). Three existing workbook editors/owner and portal
  direct writes must be reconciled before source authority changes.
  Signed event request email relay: no workbook reads/writes or installed
  triggers found; no email was sent during inspection.
- **Not complete:** normal Events operations still use Sheets, no production
  coordinator or persistent quota measurement is installed, and the
  direct-write freeze and end-to-end role tests are pending. Do not switch
  source authority or move on to Bike Nights merely because the canary passed.

## Run offline

`node --test docs/management/tests/oneroad-cutover-rehearsal.test.mjs docs/management/tests/oneroad-operational-adapter.test.mjs`

The synthetic fixture contains no personal or actual member data.

## Permanent route draft — 8:35 PM ET

The production-path candidate is now staged: exact three-tab access policies,
server-only quota reservation + durable checkpoint, scoped Firebase identity
binding and candidate rules, stable IDs/revisions, guarded existing UI routing,
and complete-source rollback planning. Local 84/84 checks and 47/47 candidate
provider rules simulation cases passed; the current released rules were not
changed. This is not a claim of live operational acceptance.

Live Firebase console still shows Spark without measured storage/monthly
transfer, and both private byte snapshots are blank. The cloud collector probe
has no installed trigger. The actual 90% limit across all five metrics cannot
be certified. No provisioning, IAM grants, source-freeze changes, live
application switch, or Firestore writes occurred in this phase.

See tools/oneroad-server/README.md for the exact deployment and rollback
sequence. Keep the Events route hook OFF and the old source authoritative until
the quota, roles, scoped service and source-reversal acceptance all pass.

## Live broker staging — 8:45 PM ET

- Existing BSSC Portal Access and Audit deployment updated in place from v5
  to v6, preserving web-app URL, execution identity and access policy. The
  exact prior deployed source matched the editor before the narrow addition.
- The status-only handler runs after the existing verified identity check;
  it returns Sheets authority and three exact scoped rights. List/save
  are explicitly held. No Firestore calls, business-record writes, workbook
  permission changes, or added OAuth consent. Existing broker actions unchanged.
- Actual editor self-test completed: source=sheets, adminReadWrite=3,
  secretaryWrite=0, noFirestore=true. This is configured-role evidence,
  not a live end-to-end secretary sign-in.
- After deployment, the existing signed-in Web Administrator portal displayed
  Operational (10/10 modules), full catalog access, and opened Events &
  Volunteers with Ready / Google Sheets. Direct browser access to the Apps
  Script endpoint returned a Google Drive error; the new authenticated status
  RPC has not been independently exercised from the client. UI hook stays OFF.
- 85/85 Node checks and 5/5 Python tests passed. Prior provider test results:
  47/47 candidate, 39/39 released rules. Version 5 remains the exact broker
  rollback. No additional production Firestore operations in this stage.
- The existing private monitoring collector's actual execution log confirmed
  HTTP 403 PERMISSION_DENIED: the quota API method requires billing enabled.
  Do not enable billing. Its independent collection path is not operational;
  measured storage and outbound remain unavailable. Keep the 90% policy and
  Sheets authority until the gates can actually be proven.

## Bike Nights — verified formula replacement rehearsal, Dec 25 evening

The live Bike Night List-2026 workbook and its restricted pre-migration backup
were reread. All populated cells and formulas on all three tabs still match:
149 raw records, 298 raw formulas (Month/Day), 1,405 Club Scorecard formulas
and 10 Dashboard formulas (1,713 formulas total). All 149 record fingerprints
are unique, and all club/date pairs are unique. Workbook timezone is
America/Los_Angeles; preserve its TODAY boundary, not the portal device's
timezone.

New uninstalled code `bike-night-views.mjs` derives all three legacy views
solely from validated Bike Nights records. Tested against the present source
rows without Firestore requests: exact displayed-value equality on all 13
Dashboard rows, 21 populated Scorecard rows, and 150 raw rows including
header. The actual workbook data was read for the test but is not included in
the repository. Tested logic preserves the existing goal, suggested club
selection, explicit exact club names (including current name variants),
planned/visited flags, priority sort, date presentation, and first-match tie
semantics. Equivalent server execution still needs integration and live
acceptance.

`bike-night-cutover.mjs` is an isolated draft contract for the immutable
149-ID source order, exact typed row edits with current revision, conditional
single-document writes and full readback. It covers visited/planned, club,
time, location and date; Month/Day are computed/read-only. A date edit writes
the ISO date and serial together. No generic create or delete path. New
document creation/year rollover must be separately confirmed against existing
workflows. Scoped dashboard and scorecard responses do not expose raw record
metadata. Current unscoped direct-file readers remain read-only in the
candidate until real role acceptance. The existing special president-direct
route and scoped permissions are not broadened.

These local contracts are not a deployed server executor and cannot perform
a source switch. The private source order must be persisted/read back after
reconciling actual current Firestore document IDs, and the source must be
protected against direct writers. Server-side integration, scoped live rules,
all-five quota gating, lock/checkpoint, real permissions and end-to-end
source-rollback tests are still required. No Firestore operations were made
by this rehearsal, no existing spreadsheet data or permissions changed.

Events source recheck at the same stage: all three live source tabs exactly
match the private backup; one event, zero assignments/checklist items and
zero formulas in these tabs. The previously deployed status-only v6 broker
remains staged in Sheets mode; no authenticated production cutover occurred.

All 100 Node tests and 5 Python canary tests passed. The unified GitHub
repository continued intermittent PR metadata visibility but file/tree and
direct browser access returned 404; do not publish to the archived repo or
blindly overwrite the unified branch. The actual operation relay remains
below its daily 90% limits; storage/monthly transfer still lack measured
evidence. Strict all-five cap remains in force.

## Temporary owner approval — Dec 25 9:03:39 PM ET to Dec 26 9:03:39 PM ET

The owner granted a single 24-hour exception for missing actual Firestore
storage and outbound transfer observations. It is recorded and read back in
the owner-only private journal, `Temporary Byte Exception!A1:F2`.
Keep the raw byte fields unknown; daily operations remain capped at
45,000 reads, 18,000 writes and 18,000 deletes, existing reservation limits
and actual byte limits remain when measured, and billing stays disabled.
The local server candidate validates the exact project, approval and
timestamp window and automatically refuses new operations at/after
2026-12-27T02:03:39Z unless strict measured gates pass. No caller override.

The owner-only `Events Checkpoints` sheet is now initialized and header
verified, with no checkpoint rows, no changed access, and no Firestore
writes. 112 local tests (107 Node + 5 Python) passed. The exception does
not bypass other operational release gates. Before permanent authority
switch, ensure the source can continue safely after expiry: otherwise new
operations may hold; no silent fallback to an obsolete spreadsheet.

## Bike Nights candidate and hourly retry window — Dec 25 9 PM ET

Prepared a local server coordinator, deterministic bundled view/edit helpers,
protected reservation/checkpoint bindings, additive candidate rule fragment,
client adapter, and disabled navigation wiring patch. The candidate shares one
bounded query across all three permitted views (149 documents; reserve 153 reads
in three pages). Existing raw edits use stable IDs and exact revisions; formula
columns and create/delete remain forbidden. Private `Bike Nights Checkpoints`
and `Bike Nights Source Order` journal tabs were created and their headers
verified empty; access remains owner-only. The source order must be reconciled
with actual Firestore document IDs before use. No Firestore calls or business
records changed in these steps. 121 Node and 5 Python tests passed locally;
provider rules, actual users, rollback, annual rollover, protected legacy
writers, and post-exception quota continuity have not passed live acceptance.
The disabled candidate UI patch must be rebased onto the actual unified branch;
never overwrite ongoing unrelated updates. Permanent routing remains off.
GitHub again returned 404 on draft PR #103. Hourly continuation is scheduled for
24 runs, 10 PM Dec 25 through 9 PM Dec 26 Eastern; waiver ends 9:03:39 PM Dec 26.
Prioritize completion of both Bike Nights and Events before additional modules.
