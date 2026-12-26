# Operational pilot handoff — NOT a production cutover

Source data remains authoritative in Sheets. Nothing in this draft executes a
network request, changes the deployed application, enables billing, modifies
the archived repository, or changes Firestore rules.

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
  No test asserts a real live write succeeded.
- Synthetic rollback is now implemented and tested: verified checkpoint, exact
  revision, separate reservation, original null flags, explicit synthetic-only
  create cleanup, and refusal on newer changes or ambiguous outcomes. Production
  checkpoint persistence, recovery and rollback acceptance remain required.
- The draft owner-only read-only Apps Script preflight is in
  tools/oneroad-server. It gates on private server-configured journal data and
  lock, not client-supplied identity or numbers; production remains disabled.
  Provider storage returned no series, outbound bytes were unavailable, and
  39/39 provider rules simulation cases passed the current read-only rules.
  See tools/oneroad-server/README.md for evidence and remaining gates.

## Run offline

`node --test docs/management/tests/oneroad-cutover-rehearsal.test.mjs docs/management/tests/oneroad-operational-adapter.test.mjs`

The synthetic fixture contains no personal or actual member data.
