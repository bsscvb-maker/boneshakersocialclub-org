# OneRoad six-module offline readiness review — 2026-12-26

Scope: Sponsorships, Task Tracker, Storage Inventory, Marketplace, Membership,
Finance, in that order. This is non-production development. The existing 90%
Spark migration ceiling, all-five actual-usage gate, source authorities,
permissions, provider rules and existing production workflows remain unchanged.
No production reads, writes, deletes, emails, payments, source protections or
new identities were initiated in this review. Monthly outbound transfer is
unverified; no release authorization is recorded.

## Source review and remaining gates

| Module | Repository evidence reviewed | Remaining operational work |
| --- | --- | --- |
| Sponsorships | `docs/management/sponsorships-new.js` reads independent contribution/current/prospective/request and BFT source ranges plus reviewed overrides. `docs/forms-live/sponsors.html` sends through an existing Apps Script deployment; only a successful response resets the form. | Reconcile all 129 previously verified records against current source, preserve reviewed overrides and BFT reference; identify existing authorized deployment and narrowly scoped request/payment update; verify document/invoice/email workflow, replay safety, protected source, roles and exact rollback. No actual public request was submitted. |
| Task Tracker | `docs/management/task-tracker-command.html` reads before saving all tasks and after save; stale baseline refuses write. Readback signature compares ID, text, tier, status and notes. | Resolve the previously flagged duplicate ID without deleting either source record; confirm complete backend field contract (including any other fields), replace whole-list writes with scoped revision-conditional edits when ready; test intake/status/snooze/completion, role access and exact rollback. |
| Storage Inventory | `docs/management/index.html` loads Sheets metadata, Storage Sections and Storage Inventory; existing load contains a legacy seed path if data is missing. | Resolve 12 previously flagged duplicate underlying IDs without dropping the 74 unnamed metadata rows; preserve original photo references, sections, quantity and stock workflows, reject missing authority rather than initializing an empty migration target. |
| Marketplace | `docs/management/index.html` loads nine named legacy dashboard/order/fulfillment/pricing/history ranges; catalog publishing is independent. | Reconcile 113 previously copied records and all original source tabs; preserve checkout/payment/fulfillment/vendor reference, derived views and ledger idempotency. |
| Membership | `docs/management/index.html` routes roster year tabs and specialized LMS, Sister Patches and election views; `docs/management/membership-navigation.js` retains separate management navigation. | Reconcile current membership/dues history, roles, renewal, activation, specialized module dependencies and historical records; do not widen access or send real activation messages in rehearsal. |
| Finance | `docs/management/index.html` dispatches dashboard, control, activity, BFT, reconciliation, budget and transaction views and contains existing sheet mutation paths. | Reconcile transactions and balances against protected original and existing dependencies; test add/edit/reconciliation, duplicate prevention, finance-only permissions and exact rollback. |

The prior operational status (36/44 milestones, 6/15 fully operational, 6
copied, 3 pending) is not advanced by these offline tests. No claim that a
module was cut over, its backend accepted a write, its actual user permissions
were tested, or its current data was freshly reconciled is made.

## Offline tool

`offline-cutover-review.cjs` compares two explicitly supplied arrays of
`{id: "independently-reconciled-immutable-id", fields: {...}}` records.
It preserves type distinctions, reports only aggregate counts, and refuses
duplicates, malformed records, missing/extra IDs and differing fields.
Do not derive IDs from row position or convert dates/amounts/blank/null to
force a match. Compare each independent collection separately; absent
collections are not equivalent to confirmed empty ones, and legitimate
cross-reference mappings require separate verification. Never commit real
member, donor, financial, intake, or inventory data to the repository.

The per-module review contract lists required evidence but ALWAYS returns
productionAuthorized=false. It does not replace the existing server-side
quota, identity, protection, authority or transactional controls.

Run from repository root:
```sh
node --test tools/oneroad-server/offline-cutover-review.test.cjs
node --test docs/management/tests/oneroad-*.test.*
```

Tests mock all public sponsorship form responses and tracker transport, using
only synthetic records. They do not send real requests. The tracker test
documents the signature gap using a hypothetical extra field; whether the
real backend stores additional independent fields is still to be verified.
