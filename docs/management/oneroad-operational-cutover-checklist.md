# Operational pilot handoff — NOT a production cutover

Source data remains authoritative in Sheets. Nothing in this draft changes the deployed application, enables billing, modifies
the archived repository, or changes Firestore rules. The explicitly approved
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
