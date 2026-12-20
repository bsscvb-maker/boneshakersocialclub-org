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
