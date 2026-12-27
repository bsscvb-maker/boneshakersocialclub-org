# OneRoad private Firebase usage relay

The management portal checks the private usage journal every five minutes while its authorized OneRoad view is open. To refresh the provider snapshot interactively, use Google Cloud Shell as the existing authorized BSSC web administrator and run:

```sh
python3 tools/oneroad-monitor-relay.py --spreadsheet YOUR_PRIVATE_JOURNAL_ID --watch-minutes 30
```

This command is foreground-only, at most 30 minutes. Cloud Shell is not an unattended workload host. Without a successful relay, the last reading becomes stale. The relay queries Cloud Monitoring through five minutes before each check to accommodate ingestion lag, uses existing Google CLI authorization without storing tokens, and writes only the existing private journal's dedicated Firebase Usage Relay tab with readback. It does not read or write Firestore documents, change billing or grant IAM permissions. Missing observations remain blank, never zero. Billed monthly outbound transfer is not available from the supported metric; use verified provider evidence when available.

## Current free-plan policy

- Keep Firebase on Spark. Never enable billing or change to Blaze to collect monitoring data.
- Actual free limits govern operations. Former 50%, 80%, 90% and artificial reservation stops are retired; the 80% warning is informational. Operational authorization, data integrity, actual provider limits and measured daily/storage checks remain independent safeguards.
- Unknown outbound transfer is labeled unknown; it is not an artificial cutover stop. Do not fabricate or replace actual usage with an estimate.
- The Pacific quota day is the provider day. After a provider RESOURCE_EXHAUSTED response, avoid repeated document calls; allow the quota to recover and check once before resuming bounded work. The Firebase console and actual provider responses are authoritative for enforcement.

## Unattended monitoring acceptance

This interactive relay and in-page refresh are not proof of automatic cloud monitoring. The owner-only unattended collector must independently demonstrate a successful authorized metadata-only collection, fresh verified journal readback, and a subsequent scheduled execution while the portal is closed. The monitoring pathway must use existing authorized resources and no paid services. If the Google API returns permission, scope or billing errors, record the collector as unavailable and the affected observations as unknown or stale; do not loosen permissions, silently substitute estimates or turn on billing. Keep the last verified timestamp intact. Verify actual usage and current quota period in the Firebase console before live migration batches.

A final green monitoring milestone requires evidence of real scheduled successful refreshes and honest failure reporting, not merely an installed trigger or a successful offline parser test.
