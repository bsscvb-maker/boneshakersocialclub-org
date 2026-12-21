# Launch readiness — December 20, 2026

This is a planning record, not authorization to launch. Keep the official .com working, the .org preview unlinked where appropriate and noindex, and protected member/admin services separate. No redirects, DNS edits, emails, invitations or production permissions changes are authorized by this record.

## Verified preview and tests
- Visual parity and functional regression (PRs #9–10), native catalogue (#12), owner-only checkout handoff (#13), club-hosted product and category artwork (#15), and donation thank-you preview (#16) were merged into the preview. Existing live public form handlers remain the handoff; synthetic responses and field-contract checks do not establish actual receipt delivery.
- Native Marketplace has 24 products, 284 variants, 17 priced products and seven intentionally unavailable pending price approval. Existing official Marketplace remains unchanged; live checkout is disabled on the native preview.
- Original color assets: the 30 additional exact club-controlled images are paired with 11 existing default artworks. Tests exercise all 41 color choices without contacting a payment provider.
- The separate private checkout gateway v5 remains owner-only and unchanged. Private tests established signed server-side quotes, equal pricing, held stock deduction, cross-channel oversell protection, cash/PayPal atomic synthetic posting and replay blocking. The actual .org private handoff returned a verified sample price without payment or order creation.
- A new disabled sandbox-only candidate in the existing private Apps Script editor passed 13 provider-flow fixtures plus a durable synthetic test and replay in the approved private test workbook. It does not deploy or activate a network adapter and has no live credentials or production ledger routes.

## Release gates (all must be satisfied before cutover)
1. **Provider** — authenticate to PayPal Developer Dashboard; configure sandbox-only client, merchant credentials and a distinct owner-only callback, never the pinned v5 URL. Exercise actual sandbox create, approve, capture, failure, cancellation and reconciliation; no live testing without specific approval.
2. **Shared checkout authority** — verify both storefronts and administrative receiving use the same guarded reservation/atomic posting service. Retire legacy direct-writing paths only after acceptance and rollback arrangements. Configure a distinct live deployment only with authorization; do not broaden access to the restricted pilot.
3. **Public forms** — verify authorized sandbox deliveries, validation/rejection, duplicate handling, receipts and routing for all six forms. Do not generate real submissions or emails in preview testing.
4. **Member/admin** — independent restricted pilot in the existing private member authentication staging branch; complete recovery/return-domain and authorized role tests before accepting launch. Preserve current credentials, training records and existing administration.
5. **Launch** — confirm remaining legacy path classification and historical Search Console URLs, DNS/MX preservation, HTTPS, redirects with no loops, indexing/canonicals and rollback. Keep `migration/redirect-inventory.json` inactive. Obtain explicit club launch approval; no DNS, redirects or production activation in this preview batch.
