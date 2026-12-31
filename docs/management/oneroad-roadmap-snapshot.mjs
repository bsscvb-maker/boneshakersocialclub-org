// Planning-only snapshot of the Google-backed Working Roadmap. No member or financial records.
// Edit the Google source of truth; deliberately regenerate this snapshot when releasing a reviewed workspace update.
export const roadmap = {
  "asOf": "2026-12-30",
  "work": [
    [
      "FND-01",
      "Foundation",
      "Preserve current One Road as Version 1.0 archive",
      "Original gauges, tracker and history accessible under Administration; no data loss",
      "Implemented",
      "PR #189 / Pages #611; code retained. Archive runtime read verification remains open."
    ],
    [
      "FND-02",
      "Foundation",
      "Create separate BSSC One Road 2.0 workspace under Administration",
      "Visible Administration entry, isolated from live modules",
      "Implemented",
      "PR #189 / Pages #611; gauge renderer retained; legacy three bars/accomplishments excluded."
    ],
    [
      "FND-03",
      "Foundation",
      "Move 1.0 into Administration archive section",
      "Link opens preserved 1.0",
      "Implemented",
      "PR #189 / Pages #611; archive navigation fixture passed in PR #191."
    ],
    [
      "FND-04",
      "Foundation",
      "Use Google-backed roadmap during design",
      "Roadmap edits use Google; no Firestore reads",
      "In progress",
      "This workbook is working source"
    ],
    [
      "FND-05",
      "Foundation",
      "Define Firebase cutover and Google retirement",
      "Production source verified; no unintended Sheets/Apps Script dependency",
      "Planned",
      "After module work"
    ],
    [
      "FND-06",
      "Foundation",
      "Build shared load-once/cache/on-demand pattern",
      "Reusable pattern; no background polling; targeted invalidation",
      "Planned",
      "Architecture"
    ],
    [
      "FND-07",
      "Foundation",
      "Add read-count instrumentation/regression tests",
      "Measure module open, return, detail click, edit and manual refresh",
      "Planned",
      "Report actual counts, not estimates"
    ],
    [
      "FND-08",
      "Foundation",
      "Build fixtures/mock-data development workflow",
      "Design/test without production reads",
      "Planned"
    ],
    [
      "FND-09",
      "Foundation",
      "Security/permissions regression",
      "Member and financial access rules unchanged",
      "Planned",
      "Launch gate"
    ],
    [
      "FND-10",
      "Foundation",
      "Desktop/mobile verification",
      "All module views usable on desktop and phone",
      "Planned",
      "Launch gate"
    ],
    [
      "MOD-01",
      "Bike Nights",
      "Implement load-once behavior",
      "One initial load; zero repeat reads on return; no polling",
      "Planned",
      "Preserve page"
    ],
    [
      "MOD-02",
      "Events and Volunteers",
      "Match Bike Nights loading behavior",
      "Same load-once/cache; no unapproved redesign",
      "Planned"
    ],
    [
      "MOD-03",
      "Bikes for Tykes",
      "Audit fetch paths and remove unnecessary reloads",
      "Document all triggers; targeted updates; reads measured",
      "Planned",
      "Protect financial sync"
    ],
    [
      "MOD-04",
      "Club Records",
      "Separate visual dashboard from record loading",
      "Cards render immediately; records load on collection click",
      "Planned",
      "Keep visuals"
    ],
    [
      "MOD-05",
      "Club Records",
      "Zero-read minutes/year navigation",
      "Create Agenda, Board, General, JR, BFT and year picker are zero-read",
      "Planned",
      "Fetch only actual records"
    ],
    [
      "MOD-06",
      "Finance",
      "Load current-year dashboard once",
      "Current-year summary once; return navigation adds zero reads",
      "Planned"
    ],
    [
      "MOD-07",
      "Finance",
      "Load historical years on demand",
      "Prior-year data absent until selected; targeted query; cached after load",
      "Planned",
      "Test 2025–2027"
    ],
    [
      "MOD-08",
      "Commerce",
      "Target queries for product/order/shipment/person/year",
      "Specific selection loads only matching data",
      "Planned",
      "Test member/year purchase lookup"
    ],
    [
      "MOD-09",
      "Membership",
      "Build 2027 summary dashboard",
      "Summary only; no full roster scan on entry",
      "Planned",
      "Dashboard may be enhanced"
    ],
    [
      "MOD-10",
      "Sponsorships",
      "Apply dashboard-first behavior",
      "Summary once; sponsor detail on demand; no polling",
      "Planned"
    ],
    [
      "MOD-11",
      "Storage",
      "Build static category collages",
      "Optimized images; no inventory document reads on dashboard",
      "Planned",
      "Awards & Keepsakes; Event Supplies"
    ],
    [
      "MOD-12",
      "Storage",
      "Load inventory only on category/search action",
      "Selected category or submitted search only; cache results",
      "Planned"
    ],
    [
      "MOD-13",
      "Command Center",
      "Keep tiles/gauges; eliminate repeat checks",
      "Dynamic summary once; historical static values; data only on click",
      "Planned",
      "Remove 30-second refresh"
    ],
    [
      "REL-01",
      "Release",
      "Run regression/read-count acceptance suite",
      "Every module passes functional, security, mobile and read checks",
      "Planned"
    ],
    [
      "REL-02",
      "Release",
      "Deploy 2.0 and monitor launch",
      "Production launch verified; rollback ready; planning Google source can be retired",
      "Planned"
    ],
    [
      "FND-11",
      "Foundation",
      "Administration Command Center cards and refresh persistence",
      "16 direct tool cards; preserve current view on in-portal refresh; restore bookmark; owner-only access",
      "Implemented",
      "PR #191 / Pages #613 deployed Dec 30; fixture + 6 CI checks passed; authenticated runtime verification still open"
    ],
    [
      "FND-12",
      "Foundation",
      "Emergency read containment and baseline",
      "Inventory high-read triggers, measure actual daily usage and set baseline versus target below 5,000 reads/day",
      "In progress",
      "Existing cache-first changes shipped; live usage improvement must be measured (no production polling added)"
    ],
    [
      "FND-13",
      "Foundation",
      "Cross-device working checkpoint",
      "Roadmap and decisions saved in Google Drive; code and fixtures saved to a separate GitHub working branch; resume from another PC",
      "In progress",
      "Planning only; no sensitive records in Sheets; explicit approval before feature release"
    ],
    [
      "FND-14",
      "Foundation",
      "Validate iPhone and Android compatibility",
      "Verify iPhone Safari and Android Chrome: responsive layouts, readable cards/gauges, tap navigation, same-section refresh and no duplicate data loads",
      "Planned",
      "Clarified Dec 30: phone compatibility, not telecom carriers; test actual phones before launch"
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
