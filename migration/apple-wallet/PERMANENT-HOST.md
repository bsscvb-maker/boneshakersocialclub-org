# Permanent host preparation — no activation

No additional hosting fee has been authorized. The existing domain registration, static GitHub Pages site, and Firebase Spark plan do not supply an always-on Node.js service with persistent storage. Cloud Shell is for temporary private QA only.

The candidate host must be separately approved: an existing organization-controlled Linux machine or equivalent hosting account, Node 24+, OpenSSL, durable private storage, outbound HTTPS and APNs HTTP/2 TLS, supported keyless workload identity, and ongoing security maintenance. Existing power and internet usage may still apply. Confirm availability, backups, resource limits and any marginal cost before installing.

## Prepared but not installed
- wallet-daemon.mjs: two independent explicit release gates; binds to loopback only; starts the renewal worker only after listener starts; closes connections and storage on shutdown.
- bssc-wallet.service: example dedicated unprivileged Linux service, owner-only default file permissions, writable service state directory; release disabled, no automatic restart or installation.
- wallet-daemon.test.mjs: four tests for disabled startup, independent private gate, path and HTTPS validation, and simulated local lifecycle. All 37 automated wallet tests passed.

## Host approval and private verification
1. Verify the server's ownership, Node/OpenSSL versions, security patching, available disk space, connectivity and cost. Do not alter the existing website.
2. Provision the least-privilege service identity described in PRIVATE-HOST-RUNBOOK.md; keep all live values in privately owned configuration and credentials outside the public source. Do not copy a personal Cloud Shell login to a permanent server.
3. Use a reviewed dependency lockfile and vulnerability review, dedicated user and owner-only configuration. Keep SQLite under the protected state directory; plan encrypted restricted backups using SQLite-consistent snapshots and test restore.
4. Run read-only preflight and test with fictional passes on the approved host, then shut down test listeners. See CLOUD-SHELL-QA.md for completed temporary verification; no Apple-trusted pass or production APNs has been tested.
5. Do not install or enable the example service with production signing credentials, public proxy, DNS or production release flags without explicit authorization. Before eventual release, validate real Apple signing certificate and key, TLS proxy, authenticated device/pass endpoints, APNs updates, renewal, revocation, iPhone installation, monitoring, rollback and backups. The example unit is intentionally disabled and is not a complete production configuration.

No production changes are required until an eligible host and Apple enrollment are confirmed.
