# Private Members Only pilot — implementation checkpoint

December 21, 2026. This is a development record, not a production launch authorization. Review URL: https://boneshakerssocialclub.org/member-firebase-pilot/ .

## Deployment and boundaries

- Existing Firebase Spark authentication and role/grant checks retained.
- Existing Apps Script staging deployment updated in place (version 8); same endpoint; public website and regular Members Only entry unchanged.
- Official roster, attendance, reconciled dues and LMS records are read-only. Profile review and communication drafts use bounded, private Apps Script properties; no incoming profile request changes any roster cell.
- No invitations, messages, email notifications, or real synthetic test records were sent or saved. No billing, Firebase plan, or production activation changes.
- Never treat missing or ambiguous records as zero, unpaid, completed, or verified reading. Do not publish private records in GitHub.

## Batch status

| Batch | State | Notes |
|---|---|---|
| 1 Attendance, dues, training | Pilot implementation deployed | Existing attendance and dues connections verified in authenticated pilot. Revision 8 adds eligibility-aware recorded rates, counts, coverage, club mean and annual history; cloud and fixture tests passed; signed-in visual and ordinary member E2E verification pending. LMS enrollment, progress and verified completion projected only for authenticated matching official enrollment. No match is not unpaid; no historical coverage assumption. Ordinary member isolation tested synthetically; real ordinary-member E2E still required. |
| 2 Card and profile changes | Partial | Roster-backed digital card; optional ID only if present; request/review workflow and history, synthetic approval/denial tests and live empty queue. Approval records decision only, source update remains pending. Apple Wallet requires proper pass signing assets and device tests. |
| 3 Communications | Partial | Private drafts, recipient-restricted reads, explicit acknowledgments, opening counts, unread notifications and admin engagement tested with synthetic fixtures. Publication and outbound notifications intentionally disabled; no real communications or attachment access tests. |
| 4 Member features | Partial | Published references/forms/standards exist; calendar regular meeting/date links verified; recognition uses official membership milestones; sponsor page links actual published ride partners. No approved private document/attachment, award, private discount, voting, or gallery source yet. |
| 5 Administration and analytics | Partial | Existing read-only grant and roster directory; profile decisions and drafts; administrator-only aggregate roster/attendance reports added, including annual source snapshots and aggregate CSV. Revocation, corrections, full history before available years, and advanced communication analytics remain open. |
| 6 Final verification | In progress | All 24 live navigation destinations (23 member + admin), signed-in refresh, Back/Forward and signed-out gate passed. Phone/tablet live widths were not verified (browser continued reporting desktop width); actual logout and ordinary member E2E remain pending. No launch or switch of the regular Members Only button until Todd explicitly approves. |

## Original 27 requirements reconciliation

| # | Requirement | State |
|---|---|---|
| 1 | Authentication | Existing verified pilot; password recovery and ordinary member E2E pending |
| 2 | Domain / integration | Private pilot on official domain; regular /members handoff unchanged pending approval |
| 3 | Dashboard | Existing; LMS status added |
| 4 | Member profile | Existing official account-scoped data |
| 5 | Change requests | Private request/review/history workflow added; source updates separate |
| 6 | Protected information | Backend rejects protected-field edits; synthetic test passed |
| 7 | Attendance | Existing official history confirmed; corrections and earlier historical coverage pending |
| 8 | Attendance analytics | Revision 8 supplies personal recorded attendance percentage, verified eligible listed events, attended/missed/unrecorded counts and cohort mean. Local and Apps Script cloud tests passed; new UI deployed to GitHub; authenticated browser verification pending. Admin aggregates remain counts only. |
| 9 | Digital membership card | Existing branded card polished; official identification optional |
| 10 | Apple Wallet | Signing assets and device testing required |
| 11 | Dues | Existing roster status and reconciled payment match; no balance inferred |
| 12 | Announcements | Private recipient projection and draft management; no live publishing yet |
| 13 | Notifications | In-portal unread counts; email dispatch disabled |
| 14 | Communications | Authorized recipient read interface; attachment delivery and publication pending |
| 15 | Read tracking | Authenticated open count/first/last and explicit acknowledgment tested synthetically |
| 16 | Advanced communication analytics | Time, scroll depth, PDF/attachment activity and bot filtering not implemented |
| 17 | Protected documents | Published references only; approved private sources and secure attachment delivery pending |
| 18 | Administration | Directory, accounts, request review, draft and analytics controls; actual account revocation and official roster/attendance correction pending |
| 19 | Roster integration | Existing verified official roster |
| 20 | Backend infrastructure | Existing Spark + Apps Script retained; no paid Firebase change |
| 21 | Branding | Existing branding retained |
| 22 | Compatibility | Responsive design present; final browser/device matrix pending |
| 23 | Navigation | Current code has 23 member navigation items plus Administration for authorized administrators; original count was 21 |
| 24 | Real data | Read-only projections, explicit unavailable states and conservative matching |
| 25 | Security | Existing token/grant/role checks retained; new projection/approval/recipient tests passed in synthetic cloud runtime; real ordinary-member E2E pending |
| 26 | History/reporting | Available annual snapshots, reconciled payments, attendance, requests, engagement scaffolding; historical private documents and pre-2026 records pending |
| 27 | Private testing | Existing pilot only; production launch requires Todd's approval |

## Tests and change references

- LMS projection: 8 synthetic tests, live cloud schema/unknown enrollment smoke; authenticated training UI checked.
- Existing member/admin policy smoke: synthetic member/admin session, unverified identity, unknown grant, suspended member and admin denial.
- Profile changes: synthetic field validation, cross-member isolation, duplicate request denial, administrator decisions, no official update. Admin empty queue visible.
- Communications: synthetic draft isolation, recipient authorization, repeat opens, acknowledgment, and admin-only engagement. Live private draft form and no approved messages verified.
- Analytics: synthetic duplicate exclusion and aggregate-only projection checks passed.
- Frontend JavaScript syntax checked before each update. GitHub Pages and public preview checks passed for the LMS, profile, and communications commits; analytics and roster-count clarification commits also passed public preview checks and Pages deployment.

Source commits: fe7ffadf (LMS), a6f97bbb (card and profile), ef941ee7 (communications), 4a4ac257 (recognition and analytics), d2cfa520 (roster count clarification).

- Live aggregate reports verified: 2026 active roster count 55 and 2027 active roster count 48; unique-email match counts are reported separately because two roster entries are not uniquely attributable. Attendance totals conservatively exclude ambiguous email rows. Aggregate CSV control rendered; actual download was not exercised. No private member details recorded in this checkpoint.


## Dec 21 — attendance revision 8 checkpoint

- Apps Script version 8 deployed in place, same private pilot endpoint and unchanged Firebase identity/grant/active-roster checks. Version 7 is available for rollback; original source and deployment configuration backed up privately outside GitHub.
- Calculation: explicit Yes / (Yes + No), rounded to one decimal; blanks remain unrecorded, Hangaround excluded, future/pre-eligibility/unnamed events excluded, ambiguous duplicate event headers excluded. Unique annual email and consistent first/last name are required; missing/invalid annual start date leaves percentage N/A while preserving uniquely matched affirmative history. Club average is the mean of qualifying active members' recorded rates; cohorts below five are suppressed.
- Live official 2026 read-only test: 48 uniquely matched eligible active annual members with verified rates; no unrecorded eligible events among this matched cohort. Five uniquely identified active members lacked verified eligibility dates; two active roster records were not uniquely attributable. 2027 had no dated event headers at inspection (no rates). These are data-quality findings, not roster changes.
- Apps Script attendanceMetricsSmoke PASS; attendanceMetricsLiveProbe PASS; editorPolicyProbe PASS (synthetic member/admin access and denied unauthorized identities). Local frontend fixture tests passed for percentage bars, safe escaped event text, N/A, zero-event and old response compatibility. JavaScript syntax check passed. No member records or tokens logged or committed.
- Website commit d23a5537f73927644b7fa954928b1d4587d4e11c; public website preview checks passed. Signed-out live member login gate visible. Signed-in dashboard/attendance visual check and live ordinary-member cross-account isolation still pending; no club-wide launch or notification.
- Next: authenticated private visual verification, then Phase 4 operational calendar, announcements/publishing, reporting, approved protected documents and resources. Protected sources and publication controls must be verified before use. Apple Wallet remains deferred.
