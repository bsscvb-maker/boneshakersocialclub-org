# BSSC Wallet membership card — development only

This branch contains a generic Wallet pass projection and detached PKCS#7 signing/ZIP packaging foundation for the roster-backed Members Only card. **Not deployed; no pass has been issued.** The public Git repository must contain no real member data, signing certificates/private keys, issued passes, or live verification tokens.

## Design
Reuse the existing club crest from `docs/apple-touch-icon.png` as source artwork, prepare Wallet-size icon/logo/thumbnail PNGs before signing, and preserve the existing dark/silver/red palette. Wallet controls the final native layout. Use the verified profile fields (firstName, lastName, roadName, currentOffice, membershipType, memberSince, memberNumber if present, year, status). No invented IDs, expiration dates, or dues rules. The preview is a synthetic illustration only.

## Activation checklist
1. Nonprofit Apple enrollment and fee waiver approval; register proposed identifier `pass.org.boneshakerssocialclub.membership` (subject to availability); obtain team ID, Pass Type ID signing certificate, corresponding private key, and applicable Apple WWDR intermediate.
2. Render the approved crest at Apple's specified pixel dimensions. Review the design in an actual iPhone Wallet, including long names and Apple Watch layout.
3. Provision a private HTTPS signer, with OpenSSL and zip, restrictive key access and certificate rotation, no key material in static site, public repo, logs, Apps Script responses, or browser. Keep the activation flag off until acceptance tests pass.
4. Connect a protected issuance route to the current Firebase authenticated Member Only session and authoritative Apps Script roster/grant checks. Reverify UID/email, eligible roster year, active status every request; reject test/suspended/unauthorized accounts; derive the profile server-side. Persist a stable random serial per verified member, not their actual member number or email. Rate limit and audit issuance without PII in logs. Return `application/vnd.apple.pkpass` with private/no-store caching and safe attachment filename.
5. Add the official Apple Add to Wallet badge on the existing Membership Card screen, only for authorized users after signer readiness. No duplicate credential in dashboard.
6. QR is optional and disabled until a privacy-preserving, authenticated verifier exists: generate an opaque revocable token, require authorized scanner login, never return contact details, and check current roster status. Printed/offline passes alone do not prove active status.
7. Renewal and cancellation: implement authenticated Apple Wallet update web service, device registrations, stable pass serials, per-pass authentication tokens, APNs updates and revocation/voiding before promising automatic renewal. Until then, require manual reissue; do not infer expiration from roster year.
8. Verify genuine Apple signature and installation on Todd's device, test inactive members and QR verification with synthetic fixtures, review privately, then seek approval before enabling member-wide issuance.

Apple reference: https://developer.apple.com/documentation/walletpasses/building-a-pass and https://developer.apple.com/help/account/capabilities/create-wallet-identifiers-and-certificates/

Run development tests: `node --test migration/apple-wallet/wallet-pass.test.mjs`.
