# Public website migration

12 current publicly accessible pages transferred from the existing site; the preview is not the official site. Private records, internal member forms, and military recognition have not been copied. Existing GoDaddy site, .com domain, email, and management portal remain unchanged. Existing image URLs and the already-public shared website data feed are temporarily retained; localize images and verify the public feed before the final switch. Marketplace and join routes link to the current site pending migration and payment/form integration tests. Preview contact, sponsor and volunteer forms are disabled to prevent unintended submissions; the current live forms remain accessible. Test preview page rendering and navigation, finish remaining pages and assets, verify integrations, then configure custom domain and DNS.


## Second pass
- Added public leadership, code of conduct, public club history and membership overview.
- Added link-only gateways for guest waiver, funding, event support, marketplace. Existing authenticated membership and forms remain on the official .com; no submitted records copied.
- Internal club pages, Hall of Honor, military recognition, and management portal excluded. No DNS changes. Verify deployed navigation and externally hosted media; existing payment and forms remain in service.

## Asset independence pass
- Copied 27 previously public club-owned GitHub assets into the new repository, verifying exact Git blob hashes before rewriting links on seven pages.
- Inventory of remaining public GoDaddy image references is in `migration/public-image-inventory.json`.
- No records from the management portal or authentication settings were migrated. Public dynamic feeds and existing forms remain in place.

## GoDaddy media import
- Copied all 96 public GoDaddy image URLs from the inventory to 94 distinct validated image files (15.6 MB actual unique size).
- Reviewed all 20 page files against their pre-migration contents; only exact image URL substitutions occurred. All referenced image files exist with expected byte sizes.
- Import workflow is manual-only for future use. Original website, forms, email and private portal untouched. External third-party logos, public data feed and transactional services remain dependencies.

## Remaining sponsor logos
- Imported three more source images (WAVY, WTKR, Shadowlawn Eats).
- Three source URLs failed: Fusion Cycles and Sunrise Cycles returned 403, Commitment Issues returned 404. Replaced with verified matching public logo files already hosted in the club's own sponsor asset directory.
- Sponsor and media link destinations are unchanged. All GoDaddy and identified third-party image sources now reference local assets. GitHub workflow is manual-only, with no recurring schedule.

## Dynamic public media and payment icons
- Copy of five payment icons with Apache license and attribution. All static HTML image paths are local.
- Three additional public partner assets copied and a local URL remapper applied to public dynamically inserted images and background styles. Shared public giving-data refresh remains intact; the original portal is unchanged.

## Public services and payment continuity
- Added an accessible Forms & Requests directory and support navigation on all 21 pages, including a direct verified PayPal donation link.
- Expanded the guest waiver, funding, event support and merchandise informational pages. Current forms, stock, cart, order routing and cash reservation remain on the existing official service.
- Removed dormant form markup and submission scripts from contact, sponsor and volunteer pages; the volunteer handoff dialog retains keyboard focus, Escape and the existing official form link.
- Read-only browser checks confirmed all six public forms render; donation and four sponsorship PayPal hosted pages opened, and fixed amounts match the existing site. No payment, reservation, submission or record changes were made. PayPal and existing submission backends are not modified.
- GitHub Pages is a static informational host and restricts sensitive transactions and sites primarily facilitating commerce. Keep merchandise checkout and personal-data entry on a separately verified service. Do not retire the .com site until an independently hosted forms/checkout backend has passed sandbox success, failure, duplicate submission and receipt/routing tests. Preserve current email, DNS/MX, private portal and protected member content.
- Run `python migration/check-public-services.py` to verify handoff links, approved PayPal URLs, preview robots and absence of local submission forms. The check is offline and cannot verify backend receipt or payment capture.


## Administration portal connection
- Added a direct Administration navigation link on all 21 public preview pages to the existing BSSC Management Portal. Its Google sign-in screen was observed; authenticated permissions and access were not changed or retested.
- The existing .com Member Login already points to this same portal. A distinct Members Only destination and role-based routing need confirmation before adding a separate link; do not duplicate the admin entry or expose internal resources on the public site.
- Keep existing portal hostname and authentication unchanged for now. Any custom portal subdomain and OAuth-origin migration require separate end-to-end testing before launch. No DNS, email, portal or live .com changes were made.


## Launch readiness and automated regression checks
- Run the public preview checks automatically on changes to page files, with read-only repository permissions. Checks ensure every public page retains one Administration link, local navigation destinations exist, the legacy service handoffs remain intact and preview pages remain noindex/nofollow. They do not attempt authentication, transactions or external form submissions.
- Domain cutover is not authorized yet. Keep the .com host and .org preview separate until all public pages and services are complete. Collect Search Console indexed URLs and search performance baselines; map each old URL to the equivalent new URL and confirm 301 support at the .com host.
- Do not redirect live .com service routes (including contact, sponsor, volunteer, waiver, funding, event support, marketplace and join) to .org handoff pages while those pages still link back to .com; doing so would create redirect loops. Migrate and test the underlying services or retain their existing routes until replacement is verified.
- At cutover, verify DNS/HTTPS, preserve mail records, validate member/admin access using authorized test accounts, enable public indexing and canonical URLs, submit the .org sitemap and use Search Console's domain move process if applicable. Keep the .com domain and old-path redirects; monitor errors and performance after launch. No live redirects or DNS changes were made in this pass.

## December 20: sitemap inventory and standalone form checks
- Observed the live .com sitemap index and its three children. The website sitemap supplies 37 unique paths; the store sitemap adds 4; the appointment sitemap duplicates the root. All 41 unique routes are in `migration/redirect-inventory.json`. Eleven have candidate destinations pending live validation; 30 are held (9 legacy dependencies, 13 unmapped or potentially restricted, 4 account paths, 4 store paths). Historical Search Console URLs have not been exported. This file is not an active redirect configuration.
- Updated the offline preview checks to cover all six standalone form pages, their existing Google Apps Script POST handoffs, the public wrapper links, noindex status, and the inactive route map. Local verification passed: 21 public pages, six standalone forms, eight service fallbacks, five PayPal links, and 41 classified legacy paths. No backend requests were sent and no receipt or transaction is established by these tests.
- Live .com home and sitemap loaded; .org HTTPS was not reachable in the browser (HTTP/2 protocol error). The existing .com site remains the live destination. The GoDaddy domain connector could not find the .org in the currently connected account; ownership/registrar DNS still needs confirmation before modifying any records.
- Before approval to launch: verify .org DNS and HTTPS; confirm form delivery, rejection, duplicate handling, and receipts with an authorized sandbox; verify store checkout and member/admin roles; inventory remaining public and restricted routes; collect Search Console history; remove preview banners and noindex from only approved public launch pages; check every candidate against real live responses. Do not redirect the .com root while preview fallback links still point there. Preserve .com email and all legacy services, with no redirect activation until approved.

## Members Only gateway (December 20)
- Added Members Only navigation to all 21 existing public preview pages and a new noindex member gateway. It links directly to the existing invited-member Foundations Training email/password service; password setup and reset remain with that service. The existing Google-authenticated Administration entry remains separate and unchanged.
- Public gateway has no password form, session tokens, private records or permissions logic. Member training accounts are scoped to enrolled learners; no member can be promoted to admin by this change. General member dashboard, roster-based role enforcement, unified sign-in and admin backend migration remain pending. Verify real learner and admin test accounts separately before changing any permissions or migrating credentials. No invitations, emails, DNS changes, private data or existing portal code changes.

## Unified website entry design
- Added a local `admin.html` and redesigned `members.html` with the same responsive branded account layout, shared stylesheet, public-site navigation and separate authentic sign-in handoffs. All 23 public preview pages link to the two local account entry points; neither receives a password or private information. The existing member training Firebase and Google administration services remain unchanged and separately protected. No redirects, DNS changes, role changes or public launch/SEO changes. The full private dashboard and single credential/administration session are still a separate gated backend workstream.

## Mobile header and home composition
- Replaced the expanded mobile navigation with a shared responsive club-logo header and accessible hamburger menu on all 23 pages. The club-owned logo is embedded in the shared stylesheet from the existing verified BSSC GitHub asset (no GoDaddy asset dependency). Desktop navigation and all links are retained; mobile menu remains reachable if JavaScript fails. Homepage mobile hero uses the original photo, approximately 79% viewport width and the .com screenshot-inspired vertical spacing.
- Migration preview notice remains visible. No DNS, email, account roles, transactional systems or indexing changes. Remaining launch checklist: finish private membership dashboard; verify roster-based member and administrator permissions and unified sign-in; verify forms and payment handlers; check redirects and SEO and remove preview restrictions only when launch is authorized.
