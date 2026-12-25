/* Descriptions are keyed by the destination, so custom tab labels and reordering keep their help. */
(() => {
  const modules = {
    home: 'Return to the portal dashboard and open a club workspace.',
    admin: 'Check module access and manage portal settings.',
    bikenights: 'Review Bike Night results, club standings, and event records.',
    bft: 'Manage Bikes for Tykes fundraising, tickets, donations, budgets, and results.',
    records: 'Find meeting minutes, club policies, official documents, decisions, and follow-up actions.',
    volunteers: 'Open the event calendar, review event plans, and coordinate volunteers.',
    finance: 'Review club balances, budgets, ledger transactions, and bank reconciliation.',
    marketplace: 'Manage merchandise orders, fulfillment, vendor purchases, and sales.',
    membership: 'Manage club rosters, renewals, dues, attendance, training, and leadership records.',
    shipments: 'Track active shipments and look up past deliveries.',
    sponsors: 'Review donors, contributions, and upcoming sponsor follow-ups.',
    storage: 'Find club supplies, check quantities, and see where items are stored.',
    tracker: 'Review, prioritize, and complete club tasks, including items received by email.',
    websiteAnalytics: 'Review website traffic, popular pages, measured clicks, and visitor sources.',
    more: 'Open the remaining portal modules.'
  };
  modules.sponsorsnew = modules.sponsors;

  const descriptions = {
    'data-module': modules,
    'data-mobile-module': modules,
    'data-open': modules,
    'data-market-tab': {
      dashboard: 'See the Marketplace overview, including recent sales and order activity.',
      fulfillment: 'Track fulfillment progress and see which orders still need action.',
      manufacturer: 'Review unsent vendor items, when customers ordered them, and how close the order is to the vendor minimum.',
      financials: 'Review the financial details for each order.',
      orders: 'Look up individual customer orders and the items they purchased.',
      pricing: 'Review Marketplace prices and fees used in order calculations.',
      history: 'Look up past Marketplace sales.',
      reference: 'Look up merchandise prices by item.',
      'vendor-payments': 'View payments already recorded for vendor orders, including the amount, date, and payment status.'
    },
    'data-finance-tab': {
      dashboard: 'See club balances, recent financial activity, and year-to-date totals.',
      budget2027: 'Review the proposed 2027 budget and planned allocations.',
      control: 'Review the 2026 control snapshot, including bank balances, fund balances, and reconciliation totals.',
      activity: 'Choose a club activity and review the expenses recorded against it.',
      operating: 'Review the club’s annual operating budget and spending against it.',
      bft: 'Review Bikes for Tykes income, purchases, and available program funds.',
      lineitem: 'See the operating budget broken down by individual line item.',
      baseline: 'See the baseline operating budget used for comparison.',
      transactions2026: 'View and manage 2026 ledger entries, including income, expenses, fees, and transfers.',
      reconciliation: 'Review uncleared ledger entries and match them against bank activity.',
      transactions2025: 'Look up historical ledger entries from 2025.',
      tally: 'Review the 2026 Tally card transfer log, including fees and net payouts.',
      transactionlist: 'Open the reference list used to organize transaction categories and types.',
      expenses: 'Review club expense records and how they are categorized.',
      events: 'Review financial records for club events and fundraisers.',
      charities: 'Review the club’s charity disbursements and giving records.',
      eventbudgets: 'Review the budgets set for individual club events.'
    },
    'data-membership-area': {
      Overview: 'See membership totals, club participation, and growth reports.',
      Members: 'Find members and review onboarding, waivers, recognition, and Future Shakers.',
      'Renewals & dues': 'Review membership renewal status and recorded dues payments.',
      Attendance: 'Open attendance records, summaries, and participation dashboards.',
      Training: 'Manage Foundations Training progress, attestation reminders, and training history.',
      Leadership: 'Find Board election information, officer history, and past presidents.'
    },
    'data-membership-sub': {
      Summary: 'See the key totals and status for this membership area.',
      Reports: 'Review membership counts and growth over time.',
      Directory: 'Look up members in the roster for the selected year.',
      'Onboarding & waivers': 'Review onboarding progress and waiver compliance.',
      Recognition: 'Browse member recognition categories and service anniversaries.',
      'Future Shakers': 'Review the Future Shakers roster.',
      Renewals: 'See which members have renewed or still need a follow-up.',
      Payments: 'Look up recorded membership dues payments.',
      Records: 'Browse individual events and their recorded attendees.',
      Dashboard: 'See attendance trends, rankings, and participation totals.',
      'Legacy 2025': 'Look up archived attendance from 2025.',
      Elections: 'Open Board nominations, voting information, and election results.',
      'Election report': 'Review eligible voters, turnout, and recorded participation.',
      'Officer history': 'Look up officers and Board appointments by year.',
      'Past Presidents': 'See who served as club president in previous years.'
    },
    'data-membership-sheet': {
      'Membership Dashboard': 'See membership totals, compliance, and participation for the selected year.',
      'Membership Roster': 'Look up members and their roster information for the selected year.',
      'Membership Attendance': 'Review attendance for the selected year.',
      'Dashboard 2027': 'See membership, leadership, and compliance totals for 2027.',
      'Dashboard 2026': 'See membership, leadership, and compliance totals for 2026.',
      2027: 'Look up members on the 2027 roster.',
      2026: 'Look up members on the 2026 roster.',
      '2027-Attendance': 'Review recorded attendance for 2027 events.',
      '2026-Attendance': 'Review recorded attendance for 2026 events.',
      'Dues Payments': 'Look up membership dues payments.',
      'Officer List': 'Review officer and Board service history.',
      Lifer: 'See members recognized with lifetime membership.'
    },
    'data-lms-view': {
      learners: 'Review enrollments, lesson progress, and Foundations Training completions.',
      attestations: 'Select members and send Foundations Training attestation reminders.',
      history: 'Look up recorded training activity and prior completions.'
    },
    'data-bod-section': {
      nominations: 'Review Board nominations and candidate records.',
      election: 'Open the Board election workspace, including ballot activity and results.'
    },
    'data-bft-tab': {
      dashboard: 'See the Bikes for Tykes fundraiser at a glance, including progress and key totals.',
      tickets: 'Review ticket inventory, assignments, sales, and returns.',
      donations: 'Track donations and sponsorships, including acknowledgment requests.',
      finance: 'Review fundraiser transactions synchronized from the finance workbook.',
      budget: 'Plan purchases and review program orders against the available budget.',
      auction: 'Review the auction and raffle plan, prizes, and proceeds.',
      results: 'See completed fundraiser totals and drill into sales, auctions, and raffles by year.'
    },
    'data-bike-tab': {
      dashboard: 'See Bike Night participation, standings, and event trends.',
      scorecard: 'Compare results across participating clubs.',
      raw: 'Inspect the underlying Bike Night event and scoring records.'
    },
    'data-sponsor-tab': {
      dashboard: 'See sponsorship totals and recent activity.',
      relationships: 'Review sponsors, contacts, and the support each relationship has provided.',
      current: 'Look up historical records in the legacy sponsor register.',
      prospective: 'Review potential sponsors and planned outreach.',
      history: 'Look up previous sponsor contact and follow-up notes.',
      documents: 'Track requested sponsor paperwork, logos, and acknowledgments.',
      renewals: 'Review sponsor renewals and upcoming follow-ups.'
    },
    'data-sn-view': {
      dashboard: 'See donor activity, contributions by type, and upcoming follow-ups.',
      donors: 'Search the donor directory and review each donor’s cash and in-kind gifts.',
      ask: 'See who is due for another sponsorship or donation request.'
    },
    'data-club-tab': {
      'Club Records': 'Search the club’s official document library.',
      'Club Decisions': 'Review recorded decisions and motions.',
      'Club Actions': 'Review assigned follow-up actions and their status.',
      'Club Events': 'Browse club event records.',
      'Volunteer Assignments': 'See who is assigned to volunteer roles.',
      'Event Checklist': 'Review event preparation tasks and completion status.'
    },
    'data-hq-tab': {
      Overview: 'See the concert’s current staffing, check-ins, and prize status.',
      Stations: 'Review event stations and identify staffing gaps.',
      Volunteers: 'Find crew assignments and record volunteer check-ins.',
      Prizes: 'Track prize winners and whether their items have been handed out.',
      Donors: 'Look up fundraiser donors and contributions.',
      Sponsors: 'Review club sponsor records and related contact history.',
      Documents: 'Find supporting documents for the concert.',
      Review: 'Review the event’s records and outstanding follow-up items.'
    },
    'data-hq-sponsor-tab': {
      'Sponsors - Current': 'Review current sponsors and their contact information.',
      'Sponsors - Prospective': 'See potential sponsors and their outreach status.',
      'Sponsor Contributions': 'Review sponsor contributions and recorded amounts.',
      'Sponsor Contact Log': 'Read previous sponsor contact and follow-up notes.'
    },
    'data-purchase-view': {
      all: 'Review the giveaway budget, inventory, and delivery plans across all recipient partners.',
      ymca: 'Review the YMCA allocation, inventory, and delivery plans.',
      horizons: 'Review the Courthouse Horizons allocation, inventory, and delivery plans.',
      foster: 'Review the allocation, inventory, and delivery plans for foster recipients.'
    },
    'data-ec-scroll': {
      overview: 'See the event attendance totals and how attendees arrived.',
      guests: 'Review guest attendance and check-in details.',
      vehicles: 'Review the event’s motorcycle and other vehicle counts.',
      roster: 'See whose attendance was recorded and how attendees were grouped.',
      activity: 'See when attendance was logged or updated.',
      metadata: 'Review all recorded event metrics and supporting details.'
    },
    'data-ec-filter': {
      all: 'Show past and upcoming events together.',
      past: 'Show events that have already taken place.',
      upcoming: 'Show events that are still ahead.'
    },
    'data-bank-group': {
      ready: 'Review bank transactions with a suggested ledger match ready to confirm.',
      decision: 'Choose a match or another action for bank transactions that need review.',
      pending: 'Review transactions that are still pending at the bank.'
    },
    'data-gc-section': {
      'Member Cases': 'Review individual member case files, outcomes, and supporting records.',
      'Club Incidents': 'Review club incidents and their reports, correspondence, and statements.',
      'Club Communications': 'Find retained club announcements, policy explanations, and public discussions.',
      'Board Decisions & Governance': 'Review Board decisions, governance records, and nomination planning.'
    },
    'data-record-collection': {
      'Forms and Tools': 'Open club forms, templates, and tools for routine club work.',
      minutes: 'Find meeting summaries and original minutes.',
      Bylaws: 'Read the club’s current governing document.',
      Archive: 'Look up historical bylaws, appendices, and governance material.',
      'Policies & appendices': 'Read the operating procedures and policies that support the bylaws.',
      'Code of conduct': 'Read the standards of conduct and disciplinary provisions.'
    },
    'data-minutes-type': {
      board: 'Find Board meeting summaries and original minutes.',
      general: 'Find general membership meeting summaries and original minutes.',
      bft: 'Find Bikes for Tykes planning meeting summaries and original minutes.',
      jr: 'Find Honoring J.R. meeting summaries and original minutes.'
    },
    'data-view': {
      Dashboard: 'See fundraiser totals and results across all activity types for the selected year.',
      Sales: 'Review fundraiser sales and the underlying transaction records.',
      'Live Auction': 'Review live auction lots, winning bids, and results.',
      'Silent Auction': 'Review silent auction results and related sales.',
      Raffles: 'Review raffle items, winners, and ticket results.',
      list: 'Browse tasks in a list.',
      board: 'Browse tasks grouped by status on a board.',
      calendar: 'View tasks by due date on a calendar.'
    },
    'data-work-scope': {
      active: 'Show tasks that are still open.',
      review: 'Show new or flagged tasks that need review before you act on them.',
      overdue: 'Show open tasks whose due dates have passed.',
      complete: 'Show tasks that have been marked complete.'
    },
    id: {
      'current-tab': 'See active shipments and open carrier tracking for the latest status.',
      'history-tab': 'Look up delivered shipments and other past tracking records.'
    }
  };

  const individual = {
    '[data-portal-home]': modules.home,
    '[data-record-dashboard]': modules.records,
    '[data-record-library]': descriptions['data-club-tab']['Club Records'],
    '[data-record-decisions]': descriptions['data-club-tab']['Club Decisions'],
    '[data-record-actions]': descriptions['data-club-tab']['Club Actions'],
    '[data-open-minutes]': descriptions['data-record-collection'].minutes,
    '[data-storage-all]': 'Browse all stored supplies and equipment across every storage section.'
  };

  const controls = 'button,a,[role="tab"]';
  const attributeSelector = Object.keys(descriptions).filter(name => name !== 'id').map(name => '[' + name + ']');
  const selector = ':is(' + controls + '):is(' + [
    ...attributeSelector, ...Object.keys(individual), '#current-tab', '#history-tab', '[data-storage-section]'
  ].join(',') + ')';
  const label = control => control.querySelector('h2,h3,strong')?.textContent.trim() ||
    control.textContent.trim() || control.getAttribute('aria-label');
  function description(control) {
    for (const [attribute, entries] of Object.entries(descriptions)) {
      const value = control.getAttribute(attribute);
      if (Object.hasOwn(entries, value)) {
        if (attribute === 'data-membership-sub' && value === 'Summary') {
          return control.parentElement.previousElementSibling?.querySelector('.active')?.dataset.membershipArea === 'Attendance'
            ? 'Compare attendance totals by member and event for the selected year.'
            : 'See the selected year’s membership, compliance, and participation totals.';
        }
        return entries[value];
      }
    }
    for (const [rule, text] of Object.entries(individual)) {
      if (control.matches(rule)) return text;
    }
    if (control.hasAttribute('data-storage-section')) return 'Browse supplies and equipment in ' + label(control) + '.';
    if (control.hasAttribute('data-record-collection')) return 'Browse club documents filed under ' + label(control) + '.';
  }

  const help = document.createElement('div');
  help.role = 'tooltip';
  help.hidden = true;
  Object.assign(help.style, {
    position: 'fixed', zIndex: '10000', boxSizing: 'border-box',
    width: 'min(320px, calc(100vw - 24px))', padding: '14px 16px',
    border: '1px solid #4b5563', borderRadius: '6px', background: '#111827',
    color: '#fff', boxShadow: '0 8px 24px #0005', font: '14px/1.5 Arial, sans-serif',
    textAlign: 'left', pointerEvents: 'none'
  });
  const title = document.createElement('strong');
  title.style.cssText = 'display:block;margin-bottom:4px;color:inherit';
  const body = document.createElement('div');
  help.append(title, body);
  document.body.append(help);

  let active;
  let hovered;
  let focused;
  const hoverDelayMs = 2000;
  let hoverTimer;
  function hide() {
    clearTimeout(hoverTimer);
    help.hidden = true;
    active = null;
  }
  function show(control) {
    const text = control && description(control);
    if (!text || !control.isConnected) return hide();
    active = control;
    const dialog = control.closest('dialog[open]') || document.body;
    if (dialog !== help.parentElement) dialog.append(help);
    title.textContent = control.matches('[data-open]')
      ? control.closest('[data-module-card]')?.querySelector('h2')?.textContent || label(control)
      : label(control);
    body.textContent = text;
    help.hidden = false;
    const bounds = control.getBoundingClientRect();
    const root = document.documentElement;
    help.style.left = Math.max(12, Math.min(bounds.left, root.clientWidth - help.offsetWidth - 12)) + 'px';
    help.style.top = (bounds.bottom + help.offsetHeight + 16 <= root.clientHeight
      ? bounds.bottom + 8 : Math.max(8, bounds.top - help.offsetHeight - 8)) + 'px';
  }

  function prepare(control) {
    const text = description(control);
    if (!text) return;
    const nativeTitle = control.getAttribute('title');
    if (nativeTitle && nativeTitle !== text && control.hasAttribute('data-storage-section')) {
      control.dataset.tabHelpStatus = nativeTitle;
    }
    control.removeAttribute('title');
    control.setAttribute('aria-description', [text, control.dataset.tabHelpStatus].filter(Boolean).join(' '));
  }
  document.querySelectorAll(selector).forEach(prepare);
  // Module renderers rebuild their tabs when changing views and restoring history.
  new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE || help.contains(node)) continue;
        if (node.matches(selector)) prepare(node);
        node.querySelectorAll(selector).forEach(prepare);
      }
    }
    if (active && (!active.isConnected || !active.getClientRects().length)) hide();
  }).observe(document.body, {childList: true, subtree: true});

  const findControl = node => node instanceof Element ? node.closest(selector) : null;
  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const control = findControl(event.target);
    if (!control || control.contains(event.relatedTarget)) return;
    clearTimeout(hoverTimer);
    hovered = control;
    if (active !== control) {
      hoverTimer = setTimeout(() => {
        if (hovered === control && control.isConnected && control.matches(':hover')) show(control);
      }, hoverDelayMs);
    }
  });
  document.addEventListener('pointerout', event => {
    if (!hovered || !hovered.contains(event.target) || hovered.contains(event.relatedTarget)) return;
    const wasActive = active === hovered;
    clearTimeout(hoverTimer);
    hovered = null;
    if (wasActive) show(focused);
  });
  document.addEventListener('focusin', event => {
    focused = findControl(event.target);
    if (focused?.matches(':focus-visible')) show(focused);
    else focused = null;
  });
  document.addEventListener('focusout', event => {
    if (focused !== findControl(event.target)) return;
    const wasActive = active === focused;
    focused = null;
    if (wasActive) {
      if (hovered === active) return;
      help.hidden = true;
      active = null;
    }
  });
  document.addEventListener('click', hide, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
})();
