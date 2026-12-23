# BSSC Wallet — private host handoff (do not deploy)

The source is wired to the existing Firebase project, the existing Spark session endpoint and the official annual Google Sheets roster. The approved host must provide its own credentials; no credential, roster ID, personal UID/email mapping, or real pass is committed here.

## No Apple approval needed for read-only preflight

1. Choose a private BSSC-approved Node 24+ host. Do not change Firebase billing, launch a public endpoint, configure public access, or export credentials as part of preflight.
2. Use a keyless workload identity via Application Default Credentials. Grant only the permissions needed to read Firebase Authentication users and verify revoked tokens, and Viewer access to the one official roster workbook. Use Sheets API scope spreadsheets.readonly. Verify the identity has no access to unrelated files; sharing and IAM must be authorized before changes. Do not use an owner's broad personal OAuth session for the production service.
3. On that host, install the declared dependencies using a reviewed lockfile generated there, and audit the packages. No npm packages were installed in the development environment. Store the private JSON configuration outside the source checkout (owner-only mode 0600, regular file, no symlink). Set BSSC_WALLET_PRIVATE_CONFIG to its absolute path.
4. Private configuration keys: firebaseProjectId (existing BSSC Firebase project), spreadsheetId, sparkSessionURL, bindings (array of uid, rosterEmail, optional loginEmail, firstName, lastName, stable opaque memberKey of 24–128 URL-safe characters, walletScanner boolean, optional revoked boolean). Only explicitly approved testers are included. Keep mappings and actual values out of GitHub.
5. Run npm run preflight for read-only account/roster checks. It reports numerical counts and no personal data; exit 2 means not fully verified. For the actual authenticated Spark session check, pass a fresh token from the approved tester's normal sign-in directly to the process over trusted local stdin with node wallet-preflight.mjs --session-stdin. Never paste tokens into chat, tickets, shell history, or GitHub. A successful session checks the Firebase token including revocation, Spark authorization, current official roster match, and scanner role. Run it per approved tester. A complete pilot requires member and officer authorization tests plus unauthorized denial. No Apple certificate or internet-facing service is required for this preflight.

The actual preflight is not yet verified on a live private host. No assigned workload identity, private config or real logged-in token was available in development. It is intentionally impossible to start issuance without explicit approval.

## Private browser QA

From the draft checkout, run a temporary static server bound only to 127.0.0.1 on the same device as the browser. Open migration/apple-wallet/private-browser-preview.html from that local server. Check at 390px and 1280px: disabled, active member, active officer, synthetic account, inactive. Use fictional QR link only (e.g. a 32-character token in the expected club URL fragment). This fixture uses the actual draft UI modules with simulated responses, not real credentials. It never calls the club backend and its download is NOT Apple-trusted.

The attempted desktop/mobile browser QA could not connect to the isolated server from the connected browser. The offline data URL was not permitted, so no alternate public preview was created. Visual verification remains pending; do not describe it as passed.

## Test record

- 33 automated checks passed, including private config permissions, read-only Google auth scope, Firebase and Spark grant wiring, simulated user/session checks, and a real local HTTP request sequence with a temporary non-Apple certificate.
- OpenSSL produced and verified a detached PKCS7 signature against the temporary test CA for issuance, renewal, and voided pass. HTTP tested unauthorized denial, authorized QR access, device registration, unchanged serial on year rollover, unavailable roster behavior, and inactive membership voiding. No live APNs request occurred.
- Previous official 2026 and 2027 roster mapping verified read-only. The development tests use fictional Google/Firebase responses and do not establish actual private-host access.
- Production remains disabled. Real Apple certificate, Apple APNs, private authenticated host, desktop/mobile visual QA, and an actual iPhone installation must pass before release.
