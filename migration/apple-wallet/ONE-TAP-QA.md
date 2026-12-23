# One-tap renewal QA — private draft, 2026-12-23

No club launch, paid services, live configuration changes, roster writes, real pass creation, emails, or public endpoints. The review branch remains disabled.

## Verified
- Read-only live Google Sheets access: official annual roster has both 2026 and 2027 tabs. The approved tester's entry is active in both. No personal data, sheet ID, UID, or tokens are included in this report.
- Earlier real Firebase/Sheets/Spark session validation and private desktop/mobile browser QA are covered in CLOUD-SHELL-QA.md. A new live Firebase session was not acquired during this run: Cloud Shell presented an agreement screen. No credentials or consent were entered on the owner's behalf.
- 43 automated tests passed. The new end-to-end private loopback-only test used fictional accounts and a temporary non-Apple CA/leaf. The actual pass signing implementation produced two .pkpass archives; both manifests and detached signatures were verified by OpenSSL. The browser download client consumed the proper MIME type from the private HTTP adapter. The renewed card kept its exact serial/type and QR after 2026-to-2027 rollover, and omitted the push service URL.
- Old QR verified against the current roster: active after renewal, rejected when inactive, unavailable on roster outage. Unauthorized scanner, revoked sign-in, forbidden origin and disabled issuance were rejected.
- Browser control test verified the optional Add or refresh Apple Wallet card label, explanatory instruction, and exactly one download invocation after a deliberate click. No automatic background refresh is advertised.
- All temporary certificates, private test files and loopback test listener were removed or closed by the test.

## Still required before pilot
- Apple nonprofit enrollment and the real Apple Pass Type ID certificate and WWDR chain.
- Implement/privately verify Google-compatible authenticated delivery (for example private Drive storage and the existing Apps Script grant logic; not a public link), whose design is described in NO-ADDITIONAL-COST.md. The Node HTTP test adapter is a test fixture, not deployed Google infrastructure.
- Fresh end-to-end real Firebase identity and approved roster authorization on the actual private delivery path, including a non-officer denial. Current live roster read is independent of the simulated Firebase tests.
- Verify actual download and replacement in iPhone Safari/Apple Wallet and repeat desktop/mobile visual QA for the new control. A non-Apple certificate cannot validate installation in Wallet.
- Use stable production serial and QR derivation secret; store privately, maintain backup, never expose in browser or repository. Confirm a membership expiration policy before adding any expiration date to pass; annual roster year is not itself an expiration date.
- Only enable issuance or show the club feature after explicit approval. No Firebase billing change.

