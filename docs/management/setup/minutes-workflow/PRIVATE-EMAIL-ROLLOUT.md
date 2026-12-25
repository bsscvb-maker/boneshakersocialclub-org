# Private notification rollout

The matched backend patch was applied privately to the club-owned Apps Script editor and passed the isolated Apps Script runtime self-test. The active version at verification was 34. The temporary test function was removed after verification, leaving the exact tested production changes. Tests used synthetic recipients and in-memory records, sent no email, and did not modify historical storage. The private backend patch is retained separately; the public repository contains the frontend only.

The frontend passed syntax, historical calculations and a simulated reader activation/retry/session test. New messages contain a notification and private link, and require deliberate activation to access content. Legacy statistics remain intact. Viewing time and scroll are estimates; PDF requests do not prove the browser saved a file. A bearer link can be forwarded and does not independently authenticate a person. Automated previews are filtered by requiring deliberate activation; sophisticated automation cannot be categorically excluded.

Deploy the compatible reader frontend before upgrading the existing backend version; verify the endpoint and reader afterward. Keep the existing deployment URL, access settings, authorization and storage intact. Never send test emails to the club roster. Roll back to the prior deployment if verification fails.
