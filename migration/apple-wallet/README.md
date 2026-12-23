# BSSC Wallet membership card — development only

Draft only. Nothing here is deployed, registered with Apple, or issued to members. The repository is public: never commit real member records, credentials, signing keys, certificate material, live QR tokens, or a SQLite database.

## Built and tested

- Generic Wallet pass generator with dark/silver/red club branding, stable opaque serial, optional official roster ID, Apple update URL/auth token, and native QR barcode. No fabricated expiration date.
- Private SQLite ledger for pass identity, device registrations, monotonic update cursor, and durable notification outbox. SQLite is intended for a single private service instance; use encrypted storage and migrate to a transactional shared store for multiple instances.
- PassKit web service endpoints for register/unregister, changed serial numbers, updated signed pass and device log intake. Pass-specific ApplePass authentication is checked using constant-time comparison. Device list requests are scoped to the secret device library ID as specified by Apple.
- Member-only issuance and officer-only QR verification endpoints, behind injected trusted authorization adapters. QR contains an opaque random value in URL fragment; the scanner posts it in an authenticated request body, and retrieves only the current member name and status. A copied QR is not proof of identity. Confirm the person against the record, and do not make any attendance/payment writes from scans.
- Automatic roster renewal/revocation worker: the pass keeps its serial and auth token across changes, updates existing Wallet copies after authoritative roster updates, and queues APNs notifications. Explicit inactive status voids the card and stops QR validation; a temporary roster outage denies verification without revoking valid members. No payment collection or automatic dues charge is implemented.
- Optional APNs production transport, disabled by default; empty push body, retry and invalid device removal. Live APNs behavior remains to be tested against Apple's actual service.
- Browser helpers for authenticated pass download and QR verification. QR parser only accepts the exact club verification origin/path; no token leakage in query strings. The browser preview uses fictional data and is not a native Wallet or live scanner.
- 17 local Node tests passing; earlier detached signature smoke test used temporary non-Apple credentials. The service tests use a fake signer, fake roster/identity, and fake APNs responses. They do not prove Apple acceptance.

## Activation and remaining integration

1. Receive the D-U-N-S number, obtain Apple nonprofit enrollment and waiver approval, register proposed identifier `pass.org.boneshakerssocialclub.membership` (subject to availability), and obtain team ID, Pass Type ID signing certificate, corresponding private key, and applicable Apple WWDR intermediate.
2. Prepare Wallet-size icon, logo and optional thumbnail PNGs using the approved club crest at `docs/apple-touch-icon.png`. Check layout, QR appearance, and long names on real iPhone/Watch; Wallet controls native layout.
3. Provision a private HTTPS signer. Use Node 24+, OpenSSL and zip. Use encrypted private persistent storage, restrictive permissions, managed secret rotation, TLS and authenticated trusted service adapters. Keep certificate/key, pass ledger and all member data out of public GitHub, static pages, application logs, and browser storage. Configure reverse proxy body/time limits, request rate limits, CORS restricted to the existing portal, and redact authorization headers and sensitive paths/IDs from logs. Use a private stable endpoint (not Apps Script itself for PKCS#7 signing).
4. Wire `authorizeMember(request)` to existing Firebase ID token verification and server-side UID/email/roster-grant checks; return only a stable internal member key and testAccount flag. Wire `authorizeScanner(request)` to an explicit authorized officer role. `lookup(memberKey)` must read authoritative current eligible roster year, including dues/renewal policy, and return confirmed active profile, explicit confirmed inactive, or unavailable. Never interpret an incomplete roster or sync error as revocation. These production adapters are NOT connected yet.
5. Wire the private signer into `createWalletService` with `signPass`, approved image bytes, certificate paths, and trusted config. Mount its Request/Response interface at the configured base URL. Wire `createAPNsSender` with certificate/key bytes. Keep both disabled and explicitly enable only after private acceptance testing. Run `createRenewalWorker` on the private service at the agreed interval (default 5 minutes), and monitor counts without PII. Ensure the source adapter handles year transitions correctly.
6. Place an official Add to Apple Wallet badge on the existing authenticated Membership Card page, only after service readiness. Use `requestMembershipPass` with a fresh Firebase ID token and server-approved service base URL; browser download/handoff must be tested on iPhone. Add `/verify-member/` scanner destination with authenticated officer page, parse incoming fragment before removing it from browser history, and use `verifyMembershipQR`; display valid/inactive/unverified with no contact details. Do not use the QR alone as authentication or award attendance.
7. Test with Todd only: real Apple signed package, enrollment, registration, renewal notification, voiding and reactivation, QR scanner, invalid credentials, device and browser compatibility, backup/restore of private ledger and certificate rotation. Obtain explicit approval before any member-wide availability.

Apple references:
- https://developer.apple.com/documentation/walletpasses/building-a-pass
- https://developer.apple.com/documentation/walletpasses/adding-a-web-service-to-update-passes
- https://developer.apple.com/documentation/walletpasses/register-a-pass-for-update-notifications
- https://developer.apple.com/documentation/walletpasses/get-the-list-of-updatable-passes
- https://developer.apple.com/documentation/walletpasses/send-an-updated-pass

Run: `node --test migration/apple-wallet/*.test.mjs`.
