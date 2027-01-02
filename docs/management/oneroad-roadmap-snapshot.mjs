// Planning-only snapshot of the Google-backed Working Roadmap. No member or financial records.
// Edit the Google source of truth; deliberately regenerate this snapshot when releasing a reviewed workspace update.
export const roadmap = {
  "asOf": "2027-01-01",
  "work": [
    [
      "FND-01",
      "Foundation",
      "Preserve current One Road as Version 1.0 archive",
      "Original gauges, tracker and history accessible under Administration; no data loss",
      "Implemented",
      "PR 189 preserved the tracker. Live archive opened with migration progress and reservations. Historical data reconciliation remains a release check."
    ],
    [
      "FND-02",
      "Foundation",
      "Create separate BSSC One Road 2.0 workspace under Administration",
      "Visible Administration entry, isolated from live modules",
      "Implemented",
      "Live Administration opened the separate 2.0 planning dashboard. Isolated visual run 366 passed."
    ],
    [
      "FND-03",
      "Foundation",
      "Move 1.0 into Administration archive section",
      "Link opens preserved 1.0",
      "Implemented",
      "Opened Administration → View the 1.0 archive → Open Version 1.0 and confirmed the original tracker."
    ],
    [
      "FND-04",
      "Foundation",
      "Use Google-backed roadmap during design",
      "Roadmap edits use Google; no Firestore reads",
      "Implemented",
      "Google Work Plan is editable. The roadmap renderer consumes a reviewed static snapshot. Run 366 confirmed no external requests in isolation."
    ],
    [
      "FND-05",
      "Foundation",
      "Define Firebase cutover and Google retirement",
      "Production source verified; no unintended Sheets/Apps Script dependency",
      "In progress",
      "PR #221 / Pages #697: fresh 2027 Membership default is fixed and live, but Dashboard 2027 still loads Google Sheets and the Sponsorship dashboard uses a full workbook plus BFT Sheets. Native source reconciliation and rollback remain open. Archive estimates 34,950 reads for remaining work; do not exceed the 10,000-read reserve."
    ],
    [
      "FND-06",
      "Foundation",
      "Build shared load-once/cache/on-demand pattern",
      "Reusable pattern; no background polling; targeted invalidation",
      "Implemented",
      "Production createPortalDemand passed isolated concurrent load, return, detail, manual refresh, targeted invalidation, stale response and sign-out tests. Live read counts remain under MOD and FND-07."
    ],
    [
      "FND-07",
      "Foundation",
      "Add read-count instrumentation/regression tests",
      "Measure module open, return, detail click, edit and manual refresh",
      "In progress",
      "PR #219 owner test: directory paused at 55 s, one directory request and zero session requests before lock. Owner probe: 54 documents cold, one revision and zero repeat roster queries. PR #221 Storage returns to a cached search in ~529 ms. UI timing is not billed-read evidence; verify per-action counts and 1–2 s sign-in."
    ],
    [
      "FND-08",
      "Foundation",
      "Build fixtures/mock-data development workflow",
      "Design/test without production reads",
      "Implemented",
      "Run 366 used isolated desktop and phone fixtures with no external requests. Run 302 exercised offline adapters."
    ],
    [
      "FND-09",
      "Foundation",
      "Security/permissions regression",
      "Member and financial access rules unchanged",
      "In progress",
      "Run 302 passed isolated membership guards. Recheck active-session revocation, backend denials and financial access. Browser regression results are separate from permission acceptance."
    ],
    [
      "FND-10",
      "Foundation",
      "Desktop/mobile verification",
      "All module views usable on desktop and phone",
      "In progress",
      "Run 366 covers the roadmap and selected layouts. Complete the device matrix for every module."
    ],
    [
      "MOD-01",
      "Bike Nights",
      "Implement load-once behavior",
      "One initial load; zero repeat reads on return; no polling",
      "In progress",
      "Run 302 passed planning/rollback checks. Jan 1 live test: 2027 Firestore dashboard opened and returned in ~889 ms. Repeat and idle billed-read measurement still open."
    ],
    [
      "MOD-02",
      "Events and Volunteers",
      "Match Bike Nights loading behavior",
      "Same load-once/cache; no unapproved redesign",
      "In progress",
      "Run 302 passed event creation/revision guards. Jan 1 live test: selected 2027, two events, Ready Firestore; return to year selector ~703 ms. Exact return/idle reads still open."
    ],
    [
      "MOD-03",
      "Bikes for Tykes",
      "Audit fetch paths and remove unnecessary reloads",
      "Document all triggers; targeted updates; reads measured",
      "In progress",
      "Live dashboard and financial display exist. Trace loads and verify financial refresh after edits."
    ],
    [
      "MOD-04",
      "Club Records",
      "Separate visual dashboard from record loading",
      "Cards render immediately; records load on collection click",
      "In progress",
      "Jan 1 live test: Club Records navigation and collection cards visible; minute collections load on selection. Verify actual reads before selection and across return/idle."
    ],
    [
      "MOD-05",
      "Club Records",
      "Zero-read minutes/year navigation",
      "Create Agenda, Board, General, JR, BFT and year picker are zero-read",
      "In progress",
      "Jan 1 live test: Board, General, BFT and JR minute selectors rendered; year selectors available. Measure Create Agenda and all six navigation actions independently; confirm no billed reads."
    ],
    [
      "MOD-06",
      "Finance",
      "Load current-year dashboard once",
      "Current-year summary once; return navigation adds zero reads",
      "In progress",
      "Run 302 balance tests passed. Live Finance shows Firebase summary but 2026 title/control and 2027 draft budget. Verify authorized current-year financial source without relabeling historical records; measure repeat visits."
    ],
    [
      "MOD-07",
      "Finance",
      "Load historical years on demand",
      "Prior-year data absent until selected; targeted query; cached after load",
      "In progress",
      "Finance adapters tested. Trace 2025–2027 queries and confirm cache reuse."
    ],
    [
      "MOD-08",
      "Commerce",
      "Target queries for product/order/shipment/person/year",
      "Specific selection loads only matching data",
      "In progress",
      "Run 366 verified storefront filters. Verify management queries for product, order, shipment, member and year."
    ],
    [
      "MOD-09",
      "Membership",
      "Build 2027 summary dashboard",
      "Summary only; no full roster scan on entry",
      "In progress",
      "PR #221 / Pages #697 deployed. Fresh authenticated tab opened Dashboard 2027 and rendered 2027 Membership Growth; regression assertion added. Source still Google Sheets and dashboard reads roster data, so summary-only Firebase acceptance remains open."
    ],
    [
      "MOD-10",
      "Sponsorships",
      "Apply dashboard-first behavior",
      "Summary once; sponsor detail on demand; no polling",
      "In progress",
      "Run 302 exercised sponsor intake and reads. Live dashboard loaded donor records (60 donors, 79 gifts). Source inspection confirmed full workbook and BFT reads on entry; a verified summary endpoint and on-demand detail are still required."
    ],
    [
      "MOD-11",
      "Storage",
      "Build static category collages",
      "Optimized images; no inventory document reads on dashboard",
      "Planned",
      "PR #221 / Pages #697 now opens the existing category dashboard with Source not checked and no item results before selection. Static category imagery and correct seed category counts are not verified; no redesign authorized. Do not mark complete."
    ],
    [
      "MOD-12",
      "Storage",
      "Load inventory only on category/search action",
      "Selected category or submitted search only; cache results",
      "In progress",
      "PR #221 / Pages #697: removed automatic all-supply load; typing ticket remained Source not checked, Enter returned 7 matching item types via Firestore. Cached return ~529 ms. Initial category dashboard verified; backend still fetches full inventory on explicit load, so category/search query scoping and billed reads remain open."
    ],
    [
      "MOD-13",
      "Command Center",
      "Keep tiles/gauges; eliminate repeat checks",
      "Dynamic summary once; historical static values; data only on click",
      "In progress",
      "Administration and Command Center are live. Trace every tile and gauge, including background refresh."
    ],
    [
      "REL-01",
      "Release",
      "Run regression/read-count acceptance suite",
      "Every module passes functional, security, mobile and read checks",
      "In progress",
      "PR #221 passed all five applicable checks (two skipped) and post-merge OneRoad #319 / preview #924; Pages #697 succeeded. Live Storage and Membership verified. Security, exact per-action reads, real-device and full module acceptance still open; keep 1.0 live."
    ],
    [
      "REL-02",
      "Release",
      "Deploy 2.0 and monitor launch",
      "Production launch verified; rollback ready; planning Google source can be retired",
      "Planned",
      "PR #221 published targeted fixes only; not a 2.0 cutover. Version 1.0 archive opened after deployment (43/44 migration, 7/15 operational). Source reconciliation, verified rollback and launch approval remain open."
    ],
    [
      "FND-11",
      "Foundation",
      "Administration Command Center cards and refresh persistence",
      "16 direct tool cards; preserve current view on in-portal refresh; restore bookmark; owner-only access",
      "Implemented",
      "PR 191 tested the command center. Owner/session guard present. Verified live archive, 2.0 entry and bookmarked refresh on Jan 1."
    ],
    [
      "FND-12",
      "Foundation",
      "Emergency read containment and baseline",
      "Inventory high-read triggers, measure actual daily usage and set baseline versus target below 5,000 reads/day",
      "In progress",
      "Jan 1 refreshed Firebase console: Spark $0, 22K/50K reads (44.1%), ~28K left (~18K usable after reserve); reporting may lag. 1.0 archive estimate 34,950 remaining migration reads exceeds today's discretionary reads. No bulk migration, no billing upgrade; daily <5K sustained proof remains open."
    ],
    [
      "FND-13",
      "Foundation",
      "Cross-device working checkpoint",
      "Roadmap and decisions saved in Google Drive; code and fixtures saved to a separate GitHub working branch; resume from another PC",
      "Implemented",
      "Checkpoint cab3856b on checkpoint/oneroad-2027-01-01. Restored both roadmap modules and both test fixtures from GitHub into a clean workspace. Node tests passed without credentials. The Google plan contains 34 tasks and 22 decisions."
    ],
    [
      "FND-14",
      "Foundation",
      "Validate iPhone and Android compatibility",
      "Verify iPhone Safari and Android Chrome: responsive layouts, readable cards/gauges, tap navigation, same-section refresh and no duplicate data loads",
      "In progress",
      "Run 366 passed phone emulation. Test real iPhone Safari and Android Chrome with refresh and read measurements."
    ],
    [
      "ADM-01",
      "Administration",
      "Build six Administration drawer cards and compact gauge/alert dashboard",
      "Exactly six top-level drawers: System Health; User Access & Security; Integrations; Analytics & Reporting; Configuration; Maintenance & Administration. Open drawer to reveal individual tools; no unnecessary fetch for unopened drawers; responsive and preserve refresh state",
      "In progress",
      "Jan 1 live Administration showed six groups (Users, Diagnostics, Club Administration, OneRoad, Integrations, Analytics). No redesign requested. Exact originally planned drawer map/deferred-load acceptance remains open."
    ],
    [
      "ADM-02",
      "Administration",
      "Inventory and audit all existing Administration tools",
      "Locate each card and existing permissions console; record keep/improve/consolidate/remove decision, function, source, usage, read cost and test status",
      "In progress",
      "17 inventory entries recorded. Complete decisions, usage, source, measured cost and test sign-off for each."
    ],
    [
      "ADM-03",
      "Administration",
      "Direct Access & Permissions console",
      "BSSC Administrator has full access; assign President, VP, Treasurer, Secretary and other roles individual module/card capabilities; preview role view; record changes",
      "In progress",
      "Access & Security exists. Verify capability assignment, role preview and audit trail using isolated accounts."
    ],
    [
      "ADM-04",
      "Administration",
      "Enforce and test role permissions",
      "Deny by default for unassigned capabilities; enforce read/write permissions in backend/rules as well as UI; verify direct URL/API access, revocation and owner recovery",
      "In progress",
      "Owner guard and membership restrictions found. Test direct routes, backend denials, revocation and recovery."
    ],
    [
      "ADM-05",
      "Administration",
      "Reduce redundant Administration sign-in navigation",
      "Review account-to-portal route and remove unnecessary landing step without weakening authentication; mobile and desktop testing",
      "In progress",
      "Jan 1 authenticated Web Administrator reached management and archive; fresh tab reused existing session without additional sign-in. Run 366 protected redirect passed. Confirm actual phone route and full login time before acceptance."
    ]
  ],
  "decisions": [
    [
      "Versioning",
      "Current One Road becomes Version 1.0; preserve under Administration.",
      "Do not delete or overwrite."
    ],
    [
      "New workspace",
      "Create BSSC One Road 2.0 under Administration.",
      "Keep gauges; remove old three-bar progress/status and accomplishments content."
    ],
    [
      "Temporary planning source",
      "Use Google Sheets for roadmap/design work.",
      "No sensitive member or finance production records in Sheets."
    ],
    [
      "Universal loading",
      "Load dashboard once; cache; no background polling; details on demand.",
      "Update only affected data after action; explicit manual refresh."
    ],
    [
      "Development",
      "Use fixtures/mock data for redesign and tests.",
      "Production Firebase only for controlled verification/cutover."
    ],
    [
      "Bike Nights",
      "Preserve current page now; optimize load-once; redesign later."
    ],
    [
      "Events and Volunteers",
      "Do not change design/functionality; mirror Bike Nights data loading."
    ],
    [
      "Bikes for Tykes",
      "Audit every fetch, timer, listener and reload; preserve financial safeguards."
    ],
    [
      "Club Records",
      "Keep visuals; collection records on click; search only on submit.",
      "Minutes category/year navigation zero-read."
    ],
    [
      "Finance",
      "Current-year summary by default; prior years only on selection."
    ],
    [
      "Commerce",
      "Load specific products/orders/shipments/person/year only when requested."
    ],
    [
      "Membership",
      "2027 dashboard summary first; no full roster load by default.",
      "Dashboard may be enhanced."
    ],
    [
      "Sponsorships",
      "Dashboard-first, on-demand details."
    ],
    [
      "Storage Inventory",
      "Static category collages; load records only after click/search.",
      "Awards & Keepsakes 4–6 photos; Event Supplies tent, megaphone, raffle tickets, clamps and key items."
    ],
    [
      "Command Center",
      "Keep tiles/gauges/widgets; load once; no 30-second checks; data on click.",
      "2026 fundraising goal static."
    ],
    [
      "Launch definition",
      "100% means measured read savings and verified functionality.",
      "Not merely code changed."
    ],
    [
      "Administration command center",
      "Publish individual cards for Administration tools and retain the exact view when refreshing.",
      "PR #191 approved for UI release; no module feature cutover."
    ],
    [
      "Cross-device development",
      "Google Drive holds the planning roadmap; GitHub working branch stores code and isolated fixtures.",
      "No production functionality change until tested and explicitly approved."
    ],
    [
      "Mobile phone compatibility",
      "Support iPhone and Android. Review Safari on iPhone and Chrome on Android, touch controls, layout, same-section refresh and read behavior.",
      "Actual-device verification required; no carrier integration."
    ],
    [
      "Administration layout",
      "Exactly six top-level drawer cards: System Health; User Access & Security; Integrations; Analytics & Reporting; Configuration; Maintenance & Administration. Compact gauges and critical alerts above; individual tools inside drawers.",
      "Approved Dec 31. No unnecessary read/fetch from unopened drawers. Inventory each existing tool and confirm mapping, gauges and alerts before live release."
    ],
    [
      "Access & Permissions console",
      "Direct Administration card for role-based access. BSSC Administrator sees everything and hand-picks what President, Vice President, Treasurer, Secretary and other roles may see/do.",
      "Reuse existing permission mechanism where practical. Role grants to be approved individually. UI visibility is not authorization; enforce backend rules and audit changes."
    ],
    [
      "Administration audit",
      "Review each existing feature for function, adequacy and keep/improve/consolidate/remove disposition.",
      "Use Google roadmap for decisions and mock fixtures for design and test. Production remains unchanged until explicit release approval."
    ]
  ],
  "timeline": [
    [
      "01 · Immediate protection",
      "Dec 30, 2026",
      "Emergency read containment and targeted cache changes",
      "FND-12",
      "In progress",
      "Read baseline and savings remain unverified; prioritise heavy read paths."
    ],
    [
      "02 · Foundation",
      "Dec 30, 2026",
      "Preserve One Road 1.0 and open separate 2.0 workspace",
      "FND-01–03",
      "Implemented",
      "PR #189; original tracker and gauges preserved. Authenticated archive runtime verification still needed."
    ],
    [
      "02 · Foundation",
      "Dec 30, 2026",
      "Administration organized into 16 direct cards; retain current view",
      "FND-11",
      "Implemented",
      "PR #191; GitHub Pages #613 succeeded, six repository checks passed."
    ],
    [
      "02 · Foundation",
      "Current",
      "Cross-device Google roadmap and branch workflow",
      "FND-04, FND-13",
      "In progress",
      "Google for planning; isolated GitHub branch and fixtures for build."
    ],
    [
      "03 · Architecture",
      "Next",
      "Shared cache/load-once pattern, fixtures and measured read instrumentation",
      "FND-06–08",
      "Planned",
      "Implement test harness; baseline first; no background polling."
    ],
    [
      "04 · Module work",
      "01",
      "Bike Nights",
      "MOD-01",
      "Planned",
      "Keep appearance and functionality; one initial load, cache on return."
    ],
    [
      "04 · Module work",
      "02",
      "Events and Volunteers",
      "MOD-02",
      "Planned",
      "Preserve design; mirror Bike Nights pattern."
    ],
    [
      "04 · Module work",
      "03",
      "Bikes for Tykes",
      "MOD-03",
      "Planned",
      "Audit five-source load and all fetches; protect financial synchronization."
    ],
    [
      "04 · Module work",
      "04",
      "Club Records",
      "MOD-04–05",
      "Planned",
      "Keep cards/photos; zero-read minutes categories and year selection."
    ],
    [
      "04 · Module work",
      "05",
      "Finance",
      "MOD-06–07",
      "Planned",
      "Default to current-year summary; prior years and transactions only on demand."
    ],
    [
      "04 · Module work",
      "06",
      "Marketplace, Merchandise Catalog, Shipments",
      "MOD-08",
      "Planned",
      "Target selected product, order, shipment, member or year."
    ],
    [
      "04 · Module work",
      "07",
      "Membership",
      "MOD-09",
      "Planned",
      "Default 2027; summary only, no full-roster retrieval."
    ],
    [
      "04 · Module work",
      "08",
      "Sponsorships",
      "MOD-10",
      "Planned",
      "Dashboard summary once; sponsor details on demand."
    ],
    [
      "04 · Module work",
      "09",
      "Storage Inventory",
      "MOD-11–12",
      "Planned",
      "Static category photo collages; inventory by requested category/search."
    ],
    [
      "04 · Module work",
      "10",
      "Club Command Center",
      "MOD-13",
      "Planned",
      "Keep visuals and static 2026 goal; verify existing cache-first change."
    ],
    [
      "05 · Acceptance",
      "After module work",
      "Permissions, desktop, iPhone and Android, and measured read regression",
      "FND-07, FND-09–10, FND-14, REL-01",
      "Planned",
      "Test Safari on iPhone and Chrome on Android; verify touch, layout, navigation, refresh and read behavior. Actual device testing before launch."
    ],
    [
      "06 · Cutover",
      "After explicit approval",
      "Firebase production cutover; retire temporary Google dependency",
      "FND-05, REL-02",
      "Planned",
      "Rollback path, regression and measured read-savings sign-off required."
    ]
  ],
  "requirements": [
    [
      "1",
      "Bike Nights",
      "Keep current appearance/functionality",
      "One initial Firebase load when opened",
      "No fetch just to browse; redesign later",
      "No background checks; no reload on return",
      "Preserve now; redesign later with fixtures/mock data",
      "Captured"
    ],
    [
      "2",
      "Events and Volunteers",
      "Do not change design/functionality",
      "Mirror Bike Nights",
      "Only data required for selected view",
      "No polling; cache on return",
      "No unapproved redesign",
      "Captured"
    ],
    [
      "3",
      "Bikes for Tykes",
      "Preserve display and financial safeguards",
      "Audit current five-source dashboard load",
      "Year/results, donations, tickets, budgets and details only when needed",
      "No repeated section reloads; update affected data only",
      "Inventory all fetches/timers/listeners/reloads; verify finance sync and measure reads",
      "Audit required"
    ],
    [
      "4",
      "Club Records",
      "Keep photos, logos, cards and visual design",
      "Render dashboard/cards without loading all records",
      "Load records only after a collection is opened; search only on submit",
      "Cache opened collections; no periodic pulls",
      "Minutes categories and year navigation must be zero-read until actual records are opened",
      "Captured"
    ],
    [
      "5",
      "Finance",
      "Preserve workflows and safeguards",
      "Current-year summary/dashboard only",
      "Transactions, reports and prior years on demand",
      "Cache on return; targeted updates after transaction",
      "Current year by default; history accessible but unloaded until selected; measure reads",
      "Captured"
    ],
    [
      "6",
      "Commerce: Marketplace, Merchandise Catalog, Shipments",
      "Keep existing presentation/workflows",
      "Tiles/dashboard only",
      "Load selected product/order/shipment/person/year data only",
      "Cache; no preload/polling",
      "A selected member’s 2026 purchases query only that person/year slice, not all sales history",
      "Captured"
    ],
    [
      "7",
      "Membership",
      "Dashboard may be enhanced; default year 2027",
      "Compact 2027 summary only",
      "Roster, renewals, applications and prior years only on request",
      "Cache; no repeated roster pull",
      "Investigate slow load caused by full roster retrieval",
      "Captured"
    ],
    [
      "8",
      "Sponsorships",
      "Keep existing design unless approved",
      "Dashboard summary only",
      "Sponsor details/history on demand",
      "Cache; no polling",
      "Same rule as Finance and Membership",
      "Captured"
    ],
    [
      "9",
      "Storage Inventory",
      "Enhance with static photo collages",
      "Show category collages without inventory reads",
      "Open category or submit search to load records",
      "Collages are static optimized assets; cache records",
      "Awards & Keepsakes: 4–6 real images. Event Supplies: tent, megaphone, raffle tickets, clamps, representative items—not every wristband/color",
      "Captured"
    ],
    [
      "Global",
      "BoneShaker Social Club Command Center",
      "Keep all current tiles, gauges, widgets, pictures and layout",
      "Load necessary dynamic summary once",
      "Tile data only on click",
      "Return uses cached values; no 30-second refresh; update affected widget only",
      "2026 fundraising goal stays static",
      "Captured"
    ]
  ]
};
