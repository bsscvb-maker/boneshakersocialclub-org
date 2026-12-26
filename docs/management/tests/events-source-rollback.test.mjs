import {test} from 'node:test';import assert from 'node:assert/strict';
import {EVENT_TABS,normalizeEventTabs} from '../oneroad-cutover-rehearsal.mjs';
import {planEventsSourceRollback,verifyEventsSourceRollback} from '../events-source-rollback.mjs';
const old=['event-001','Synthetic event','2026-12-31','Venue','','Planning','','2026-12-25'];
const archive={events:[EVENT_TABS.events,old],assignments:[EVENT_TABS.assignments],checklist:[EVENT_TABS.checklist]};
const latest={events:[EVENT_TABS.events,[...old.slice(0,5),'Scheduled','New note','2026-12-26T01:24:00Z']],assignments:[EVENT_TABS.assignments,['assignment-001','event-001','Synthetic member','Helper','2026-12-31T11:00','2026-12-31T12:15','Confirmed','1.25','','2026-12-26T01:24:00Z']],checklist:[EVENT_TABS.checklist,['check-001','event-001','Synthetic task','','2026-12-30','Open','','2026-12-26T01:24:00Z']]};
test('source rollback preserves post-cutover event edits and children, not historical snapshot',()=>{
 const p=planEventsSourceRollback({frozenArchive:archive,currentArchive:archive,currentFirestore:normalizeEventTabs(latest)});
 assert.deepEqual(p.replacement,latest);assert.deepEqual(p.counts,{events:1,assignments:1,checklist:1});assert.equal(verifyEventsSourceRollback(p,latest).verified,true);
});
test('diverged protected archive or partial restore prevents source reversal',()=>{
 assert.throws(()=>planEventsSourceRollback({frozenArchive:archive,currentArchive:latest,currentFirestore:normalizeEventTabs(latest)}),/archive diverged/);
 const p=planEventsSourceRollback({frozenArchive:archive,currentArchive:archive,currentFirestore:normalizeEventTabs(latest)});
 assert.throws(()=>verifyEventsSourceRollback(p,archive),/readback differs/);
});
test('orphan child in rollback export rejected',()=>{
 const broken=normalizeEventTabs(latest);broken.assignments[0].eventId='missing';
 assert.throws(()=>planEventsSourceRollback({frozenArchive:archive,currentArchive:archive,currentFirestore:broken}),/Orphan/);
});
