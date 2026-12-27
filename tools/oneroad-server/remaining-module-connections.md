# Remaining modules — guarded Firestore connection candidates (2026-12-26)

This adds individual source selectors, a read coordinator and a bounded Firestore REST batch-get transport for the six remaining modules, in the approved order. The adapter is not installed in the existing Apps Script broker. No production Firebase requests, writes, rules, account changes, billing changes, source changes, or live submissions were performed. All tests use synthetic data and a mocked transport. 28 new tests passed; 114 locally available OneRoad tests passed in total.

## Verified source evidence and remaining workflow dependencies

The existing private migration journal was inspected read-only; the restricted source backup metadata was also inspected. The following counts are previously reconciled copies recorded in that journal, not new Firestore readbacks. No private IDs, credentials or records are published here.

| Order | Module | Previously reconciled | Connection candidates | Still required |
|---|---|---:|---|---|
| 1 | Sponsorships | 129 | Contributions, current, prospective, requests, reviewed | 8 source tabs in restricted backup; read-only scoped identity previously verified. Existing public intake, invoice/document/email/payment processing not migrated. Verify all fields and real source drift with private mappings, keep BFT dependency separate, preserve permissions and existing intake. |
| 2 | Task Tracker | 274 | Existing getAll records response | 121 saved tasks, 153 separate intake; 2 saved rows share an ID. Retain both, reconcile immutable IDs and intake; keep email previews private. Replace whole-list writes only after scoped concurrency/rollback acceptance. |
| 3 | Storage Inventory | 90 | Existing inventory rows | 12 rows with conflicting underlying IDs; preserve all 74 unnamed metadata rows and photo references. Sections and authorized adjustments still require independent mappings and acceptance. |
| 4 | Marketplace | 113 | Orders, merchandise activity | 36 orders, 76 activity entries, 1 vendor payment. 11-tab backup; order financials, vendor payments, fulfillment, history, pricing, reservations and calculated views require separate reconciliation. No payment/checkout action is exposed. |
| 5 | Membership | 1,381 | Dues, member-list and roster selectors | 78-tab backup and 4 private history collections; copied history does not prove current roster views exist in Firebase. Two active rows share an email and earlier identity inventory was denied. Keep authentication/grants, renewals, election/LMS/waiver and historical dependencies unchanged. |
| 6 | Finance | 1,073 | Formatted 2025/26 ledgers and 2026 formula view | 930 2026 and 143 2025 transactions; 20-tab backup. Reconcile formulas, derived balances, reports, tally/import/PayPal workflows, bank controls, budgets, edit permissions and rollback. No finance mutation is exposed. |

## Strict quota verification

A current read of the private usage relay showed an empty outbound-transfer byte field. The manual verified storage/egress snapshot rows have no measurements. There is no new verified support response in the connected email search. The journal includes earlier historical text describing retirement of the custom quota cap; that is not authority to weaken the current owner-approved 90% limit. Do not treat absent byte data as zero, apply the historical exception, or independently change the private tracker. Current code requires genuine all-five evidence without exceptions, a fresh checked timestamp, persisted reservation at exactly 90%, and Spark verification. A reservation bound is not actual usage.

## Integration boundary

The candidate uses logical module/view keys only, source-specific render modes, a private manifest tied to the actual source range and exact row shapes, and a scoped token pinned by trusted server bindings. The broker must own exclusive lock, permission recheck, billing verification, actual usage, reservation persistence and identity pinning. The existing source remains authoritative. Actual private document mapping, per-view parity, credential/rules tests, source protection, mutations and exact rollback remain required; the code does not guess any collection or install new identities. It rejects duplicate task IDs, unexpected provider responses, role denial, mismatched row widths and any quota exception. The transport is deliberately not registered with any live endpoint. A single-view manifest is capped at 500 documents; larger views need verified partition planning and complete reconciliation before switching, not truncation. No automatic fallback after cutover.

Last verified milestone counts remain 36/44 (81.8%), with 6/15 operational (40%). Staged read code does not count as operational module acceptance. Continue with Sponsorships when all gates are met, then the other five in order. Current signed-in operational acceptance has not been performed in this stage.


## Read-only source freshness check — December 26 (after code and CI deployment)

Compared current original workbook values against the existing restricted December 25 backup, using bounded native Sheets ranges and the same unformatted representation. These are current source-versus-backup comparisons only; no fresh Firestore record read or migration occurred. No business records or credentials are included in this report.

| Module | Compared source | Result |
|---|---|---|
| Sponsorships | Contributions, Current, Prospective, Requests, Reviewed | All five views match exactly (27, 15, 3, 4, 85 returned rows, respectively, including headers and any existing blanks). |
| Task Tracker | Tasks and Task Intake | Tasks match exactly (122 returned rows). Intake has 157 returned rows vs. 154 backup rows: 3 additional rows. Preserve and reconcile all three before the intake switch. No email previews read. |
| Storage Inventory | Inventory A1:K1130 | Exact match, including blank slots and existing metadata. Storage Sections tab was absent from both inspected source and backup metadata; do not create one automatically. |
| Marketplace | Orders, Merchandise Activity, Vendor Payments | All three match exactly (37, 77, 2 returned rows including headers). |
| Membership | 2027, 2026, 2025, Dues Payments | 2027, 2025 and dues match exactly. 2026 has 44 changed effective values, exclusively in column P (Waiver); formula-mode comparison had zero changed cells. Preserve current effective waiver results; reconcile their dependency rather than overwrite or replay a stale snapshot. |
| Finance | 2026 and 2025 transaction ranges | Exact match (945 and 144 returned rows including header/blank slots). |

The exact source-backup matches do not prove latest Firebase parity, and the drift findings are new mandatory reconciliation work. No tracker completion percentage is increased. New credential-free GitHub Actions workflow passed, and Pages deployment #265 passed. Source connections are still staged and private live broker activation remains held by the unverified outbound-transfer safeguard.

## Production verification update — December 26, 2026, 6:53 PM Eastern

Supersedes the earlier staging-only descriptions for Sponsorships intake and portal reads, not for the other five modules. The private broker now serves five verified Sponsorships views from Firestore, with 129 historical rows reconciled. The public Sponsor Apps Script deploys library version 17 and invokes native intake before its existing invoice/document/email stages. The caller converts Date values to numeric spreadsheet serials in the original workbook timezone, avoiding cross-library Date identity failures. Deployment v13 was rolled back after its test failed before a provider write. A controlled TEST submission then passed on corrected code; the private probe returned Firestore source, four matched request rows (three original plus one marked TEST), no probe writes, Spark-only. Corrected public deployment v14 succeeded at 6:53 PM Eastern and the existing endpoint returned its online health response. Regression CI for commit 39c4c258d05254a22c6314b726535e5e6b929b63 passed. Retain the explicitly marked test record for traceability. Existing payment reconciliation bridge and numeric quota guard remain; direct legacy contribution/contact-log edit routes in index.html and payment editor require further cutover, so the module is not marked fully complete.

Task Tracker: the previously approved three missing intake documents were created and verified, so copied records total 277 (121 tasks + 156 intake), preserving duplicate source IDs and raw review-required rows. The live tracker endpoint was matched to the existing version 15 deployment (not the separate undeployed project). Its source still performs a whole-sheet reset on save; native per-record writes and intake workflows are not yet switched. The private dashboard tracker was updated and reread (36/44 completed milestones, 81.8%). No billing change.

### Active scope reconciliation

The legacy Sponsorships editor is not an active navigation route: sponsorships-new.js removes its original navigation and redirects direct showModule('sponsors') calls, while portal-navigation.js aliases sponsors to sponsorsnew. The active dashboard and public submission behavior are verified, and the already tested scheduled payment compatibility bridge retains the established payment workflow. Accordingly the active operational milestone is complete, not a claim that all spreadsheet projections or dormant code were eliminated. The tracker was read back at 37/44 (84.1%) and the dashboard classification test using actual tracker rows returned 7/15 operational (46.7%), with explicit payment compatibility labeling; Task Tracker remains copied but not operational. Dashboard code commit f4ccaf3d88972499d0b2a0fb7318a7afffc8083e. No billing, permission or source record deletion.


## Task Tracker live migration evidence — December 26, 2026, 7:18 PM Eastern

- Reconciled the newly discovered intake row 158: one create with absence precondition and exact readback. Historical records now 278 (121 saved tasks and 157 intake records), original source retained.
- Scoped rules published for the already authorized Task Tracker identity only, no deletes. Native saved-task seed verified 121 overlays; controlled canary proved create, update and archive with no deletion. Broker v18 deployed and `TASK_NATIVE_SAVED_TASKS_ACTIVE` verified.
- Native intake seed verified 157 overlays, no new business record created during seed; controlled unchanged-value update/readback passed. Broker v19 deployed and `NATIVE_INTAKE_ACTIVE` verified. The active portal routes for saved tasks and intake now use the authorized Firebase broker; private Email Previews remain separate. The incoming spreadsheet remains an append-only compatibility feed. A 15-minute time-driven cloud sync trigger was registered, preserving the existing sponsor trigger; first scheduled execution/new appended row still needs observation.
- GitHub OneRoad CI passed commit 317bfb1cf1799364fd1b9cc9d713d387cb905246; public website preview checks passed commit 58a228761f513eee5d06d8d147abaf3afc1fdad2. Live browser requested fresh Google verification; authenticated end-to-end portal read/save is still unverified. Old standalone tracker pages have not been retired. Do not increment the operational milestone yet. Spark billing unchanged, source data retained, numerical quota guard in place.
