# OneRoad private Firebase usage relay

The management portal checks a private journal tab every five minutes while its authorized OneRoad view is open. To refresh the provider snapshot, open Google Cloud Shell interactively as the existing BSSC web administrator and run the Python 3 script with the existing private OneRoad journal spreadsheet ID:

```sh
python3 tools/oneroad-monitor-relay.py --spreadsheet YOUR_PRIVATE_JOURNAL_ID --watch-minutes 30
````

The command is foreground-only, at most 30 minutes. Cloud Shell is not an unattended workload host. Without an active relay, the last reading becomes stale and cannot authorize a migration. The relay reads the provider through five minutes before each check to accommodate ingestion lag. It uses existing Google CLI authorization; no token is stored, no IAM or billing change is made, and no Firestore documents are read/written by the relay. Only the existing private journal's dedicated Firebase Usage Relay tab is updated. Missing data remain blank; billed outbound transfer is not available from the supported metric and must be checked in Firebase manually. Treat Cloud Monitoring readings as observational estimates, not binding quota or billing totals. Never enable billing to run this script.

The dashboard gates projected actual usage at 90% of each free Spark quota, treats 80% as actual-usage caution, and requires all five fresh metrics. At least 10% of every quota remains reserved. The independent reservation journal has the same 90%-of-free ceiling and retains its more conservative 60% warning and 80%-of-reservation stop; reservations and actual usage are never added together. Use the Firebase console as final authority before each batch.
