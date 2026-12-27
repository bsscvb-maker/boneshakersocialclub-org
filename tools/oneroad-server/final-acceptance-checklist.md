# OneRoad final live acceptance checklist

This is a release checklist, not a completion receipt. A staged helper, passing synthetic test, copied record, or successful website build does not establish Firestore production authority. Preserve all existing permissions, accounts, URLs, records, restricted backups and source integrity; no billing or plan upgrade.

## Membership — remaining direct source paths

The active portal source was inspected in `docs/management/index.html` and `portal-navigation.js`. Eleven historical roster years already use their separate archive route; do not repeat bulk archive migrations. For the current roster, reconcile the private rendered-source materialization plan and confirm actual provider readiness before routing access.

| Existing action or dependency | Required live verification |
| --- | --- |
| `save2027RosterEdits` | Route current saves through the authorized native broker, not its old workbook metadata / batch update / formula path. Verify exact revision, authorized field edits, gray/manual override behavior, duplicate refusal, ambiguous outcome and readback. |
| `loadMembershipSheetSource` | Preserve formatted/formula views, the prior-year roster and sanitized renewal intake dependency. Verify current roster derivation, fallback refusal after native activation, role-specific field masking, and explicit refresh. |
| `ensureRenewalDecisionsSheet`, `loadRenewalDecisions`, `saveRenewalDecision` | Replace existing worksheet-create/header and direct update paths for renewal decisions with a verified native equivalent before claiming all future saves are native. Test existing and new decisions without altering real member status in a rehearsal. |
| Membership dues, waivers, attendance, onboarding, training, officer records, historical data | Identify each active source, reader and writer, including scheduled forms/scripts and cross-module references. Preserve exact UI, rights and records. Distinguish operational compatibility feeds from an authoritative native workflow; prove those feeds are no longer required before marking them removable. |

The native bridge must reject unverified source changes and a stale mutation response; never silently write to the older workbook after observing native authority. Current roster activation is separate from historical archives.

## Finance — remaining direct source paths

Finance is sequenced after Membership. Reconcile each actual source collection with its protected baseline, including historic rows and both legacy and post-reconciliation balance semantics. No financial data or private formula parameters belong in this repository.

| Existing action or dependency | Required live verification |
| --- | --- |
| `openNewTransactionForm`, `appendSheetRow(s)`, `restoreAppendedTransactionBalances` | Verified native transaction creation with stable identity, duplicate-safe intake and balance recalculation; no legacy dimension/formula writes after activation. |
| `openTransactionEditForm`, `deleteFinanceTransaction` | Preserve actual edit and authorized void/archive semantics, conditional revisions and auditable restoration. No hard deletion or silent ledger changes. |
| `saveFinanceControlEdits`, transaction-list maintenance | Verify separately authorized control and classification saves in native storage, not just transaction reads. |
| `openBankMissingForm`, reconciliation | Validate missing-transaction create, review state, bank/processor matching, exact readback and retry safety; no real money movement during testing. |
| `updatePendingTallyEntry`, `enhanceFinanceTally` | Eliminate or explicitly retire the direct Sheets update endpoint and tally-to-ledger write dependency; verify idempotent processing, dues matching and historical preservation. |
| Finance dashboard, control, activity, BFT, transaction, budget and reconciliation views | Reconcile each report to actual native data and the existing authorized baseline; preserve exact-cent balances, opening anchors, prior-year data, timing, adjustments and all permissions. |

## Final verification and legacy-file retirement

1. Individually verify the live authoritative read and ordinary save path of every module, the correct scoped identities and administrator/limited-role behavior. Record provider success and end-to-end readback, not merely configuration.
2. Inventory each older workbook and all active producers/consumers: portal source, direct workbook users, Apps Script deployments/triggers, imports, forms, projections, bank/processor workflows, reports, exports and cross-module reads. In particular recheck intake and payment compatibility feeds established during earlier cutovers.
3. Prove no required runtime reader or writer depends on a proposed retired workbook. Record each remaining compatibility feed or deliberately retained archive separately. Do not label a workbook removable on the basis of matching Firebase counts alone.
4. Verify current backup/export, intact historical records, restore procedure, data/role parity, and existing public/private URLs. Keep every original workbook; recommend restricted retention/archive through an agreed review period. Actual deletion requires a separate explicit owner decision.
5. Demonstrate unattended no-cost monitoring against actual provider telemetry: fresh collection timestamp, correct Pacific quota period, verified readback, successful subsequent scheduled execution without the portal open, honest unknown/stale state and actionable failure reporting. Provider quota/billing enforcement is authoritative. No artificial threshold may masquerade as provider usage.
6. Reconcile the private tracker to the actual acceptance receipts. Only declare the project 100% complete when every required milestone has passed; do not advance it for staging or offline tests. Rebranding is the final separate presentation step, with existing URLs, accounts and access unchanged.
