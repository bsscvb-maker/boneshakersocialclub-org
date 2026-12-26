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
- Rollback is not implemented: preserve the prior verified record and revision
  and reserve any corrective writes independently. For a newly created document,
  deletion requires an explicit, independently verified rollback decision;
  for an existing record, restore only intended fields under an exact-revision
  precondition (including original null flags). A mismatch or unknown commit
  stops all operations and requires reconciliation rather than an automatic
  retry. Never switch the authoritative source until the entire rollback
  procedure has been exercised safely.

## Run offline

`node --test docs/management/tests/oneroad-cutover-rehearsal.test.mjs docs/management/tests/oneroad-operational-adapter.test.mjs`

The synthetic fixture contains no personal or actual member data.
