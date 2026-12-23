# Strict no-additional-cost alternative (draft; not activated)

Keep Google Sheets as the authoritative roster and Firebase Spark as sign-in. Continue the existing Members Only access controls. Do not enable billing or release anything.

Apple's pass format allows re-distribution of a signed pass with the same serial/type; an installed card can be replaced when its owner downloads that updated version. A true background update instead requires the Apple pass web service, HTTP authorization header and signed binary response, plus certificate-authenticated production APNs. Google's Apps Script web apps support only GET/POST and HTML/text responses; their documented URL Fetch API does not offer a client-certificate option. Firebase Functions requires the Blaze plan, even when usage fits free quotas. Thus Apps Script alone is not a compatible Apple push-update server.

Official references:
- https://developer.apple.com/documentation/WalletPasses/distributing-and-updating-a-pass
- https://developer.apple.com/documentation/WalletPasses/adding-a-web-service-to-update-passes
- https://developer.apple.com/documentation/walletpasses/send-an-updated-pass
- https://developers.google.com/apps-script/guides/web
- https://firebase.google.com/docs/functions/faq-and-troubleshooting

## Optional one-tap refresh prototype
The new download-only module and tests preserve a stable pass identifier and QR across roster years, use existing verified account/roster adapter interfaces, reject test or unauthorized accounts, and require an officer to check QR against current authoritative status. No push endpoint is embedded. The installed card will not change automatically: new download after renewal is required, and an old card's printed status is not proof of active membership.

This prototype is not an Apps Script deployment. To make this option operational, choose and privately test secure signing/delivery: e.g. an authorized admin signing batch using the existing temporary Cloud Shell, with signed passes kept in private Drive and an authenticated Apps Script delivery adapter. A real Apple certificate is required. Keep secrets and ledger outside public source, restrict Drive access to the authorized user only, confirm mobile download on a real iPhone, and do not send member mail or create live data before approval. No publicly shared pass files or signing keys. No assumption of automatic annual signing or APNs on that path.

Both the full update service and optional download-only prototype remain disabled. Do not substitute the one-tap approach for automatic updates without the club owner's explicit agreement. 41 automated tests pass including fictional roster rollover and old-QR revocation; real Apple pass signing, production hosting and installation are still pending.
