# BFT historical results live read verification — 2026-12-26

Production Apps Script owner-only test, existing Spark project. The test
was read-only and the active source remained Sheets.

- Dedicated, pinned Firebase identity authenticated successfully.
- 59 sales, 245 tickets, 41 payments, 2 adjustments: **347/347** records.
- Exact typed cell, source-row and header reconciliation against the
  original four Google Sheets tabs passed.
- Anonymous, Bike Nights, Events and oversized reference queries denied.
- Four read-only rules published; all existing rules preserved. No
  member roles, source records, subscription, or billing changes.
- 53 local tests passed. No secrets in this repository.

This verifies the historical-reference broker connection, not completion
of the entire operational Bikes for Tykes migration. Remaining gates:
existing-role browser acceptance, historical source freeze, client route
switch, current dashboard, donation/receipt, ticket-control, budget and
Finance Sync authority and write/readback acceptance. No completion flag
may be set while any production source remains Sheets.
