# OneRoad staged Firestore snapshot adapter and scope review — 2026-12-26

## Status

Source inspection at main commit 5dac1098. The new VerifiedSnapshotAdapter.gs is a read-only projection candidate and is **not deployed to the Apps Script broker**, not a production route, and not an authorization to consume Firestore quota. The regression suite contains 32 new synthetic tests; combined locally available OneRoad checks: 86 passing. No real records or credentials are included. No new quota requests, data, permissions, rules, or billing changes were made.

## Ordered remaining modules

| Order | Module | Acceptance still required |
|---|---|---|
| 1 | Sponsorships | Pin exact reconciled sponsor, contribution, outreach, request and review view mappings, test existing public intake and admin role/read/write behavior. |
| 2 | Task Tracker | Map every field and ID across all tracker variants; verify create, update, status, existing authorization, no duplicate or residual legacy writes. |
| 3 | Storage Inventory | Map inventory rows and sections; verify empty views and quantity changes without automatic reseeding or normalization writes. |
| 4 | Marketplace | Map order, item, payment, fulfillment and history views; reconcile derived totals and preserve existing workflow permissions. |
| 5 | Membership | Reconcile roster years and related dependencies, LMS/waivers/dues, identity, status, grants and rollback; no account or role changes. |
| 6 | Finance | Reconcile transactions, reports, budgets and requests, exact values and blank/zero distinctions; confirm existing Treasurer/authorized workflow and rollback. |

Use the server-owned, private manifest to explicitly pin project, module, permitted collections, exact view mappings, row order, representation, document IDs and revisions after independent source reconciliation. A view with more than 500 documents needs bounded partition planning plus a complete reconciliation; do not silently truncate. Never publish real manifests or credentials. The adapter validates the exact provider response and projects it into sheet values or record objects, without network calls or write methods. It does not determine permissions or reserve quota. Real provider bindings, existing-role enforcement, durable quota reservations, exact source/write/rollback contracts and the live end-to-end acceptance are separate mandatory work. Keep existing source routing until these pass. Do not use any temporary exception: missing monthly outbound transfer evidence holds every new cutover under the approved 90% guard. Preserve free Spark.

## Remaining scope verified from repository source

- **Administration**: portal-navigation.js preserves existing role-controlled module navigation; the access/audit broker and OneRoad server files remain a distinct control plane. Keep current authorization, audit trail and identity. Verify which remaining actual audit/access records are sheet-backed and require a migration; do not move the control plane wholesale or count as operationally accepted yet.
- **Website Analytics**: website-analytics.js retrieves metrics from the Google Analytics Data API (GA4), firebase-analytics.js uses the same external API for management analytics, and assets/public-analytics.js contains the public tag integration. No Firestore data copy is required for this reporting integration itself. Current authenticated refresh and history acceptance have not been newly verified.
- **Public Website**: repository docs and GitHub Pages serve public HTML, assets and media. Those static assets do not require a Firestore copy; the public sponsorship/intake and other linked destinations are backend dependencies, not evidence of a full site data migration. Verify forms and backend dependencies individually; do not count a static deployment as a completed Firebase cutover.

## Completion accounting

No cutover milestone changes based on synthetic acceptance. Last verified status: 36/44 milestones (81.8%); 6/15 modules operational (40%). Six remaining cutovers and three scope checks are not newly marked complete. No production source switch until genuine monthly transfer is verified and remaining per-module gates pass. No authenticated live portal verification in this stage.
