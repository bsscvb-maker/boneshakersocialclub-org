import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveBikeNightViews,dateForWorkbook} from '../bike-night-views.mjs';
const record=(club,date,visited=null,planToAttend=null,location='Place, City',timeText='7 PM')=>({club,dateLocal:date,dateSerial:Math.round(Date.parse(date+'T00:00:00Z')/86400000)+25569,timeText,location,visited,planToAttend,schemaVersion:1});
const seed=[
 record('Boneshakers S.C. Virginia Beach','2026-12-01',true),
 record('Boneshakers S.C. Virginia Beach','2026-12-29',false,true),
 record('Beach Side 81','2026-12-27',null,true),
 record('Beach Side 81 - Ride Night','2026-12-27',false,false),
 record('Another Club','2026-11-15',true),
 record('Another Club','2026-12-25',true,null,'First place, City','Noon'),
 record('Another Club','2026-12-25',false,null,'Second place, City','1 PM'),
 record('New Club','2026-12-26',null,false),
 record('Other new club','2026-12-28'),
 record('Other new club','2027-01-05'),
];
test('dashboard recomputes goals, planned, next suggestions and priority rows from current records',()=>{
 const {dashboard}=deriveBikeNightViews(seed,{today:'2026-12-25',formatted:true});
 assert.deepEqual(dashboard[4],['2 / 2','','0','','2','','','BSSC Bike Night — 12/29 (always attend)']);
 assert.match(dashboard[6][0],/^GOAL MET/); assert.equal(dashboard[6][7],'Beach Side 81 Bike Night — 12/27 (always a pick)');
 assert.equal(dashboard[9][7],'New Club — 12/26');assert.equal(dashboard[12][7],'Other new club — 12/28');
 assert.deepEqual(dashboard[10].slice(0,6),['12/25/2026','Another Club','Noon','First place','2','VISITED']);
 assert.equal(dashboard[11][2],'1 PM');
});
test('scorecard respects history, monthly plan, source tie order and future date across year',()=>{
 const {scorecard}=deriveBikeNightViews(seed,{today:'2026-12-25'});
 assert.equal(scorecard[5][0],6);assert.equal(scorecard[5][2],4);assert.equal(scorecard[5][4],3);
 const row=scorecard.find(r=>r[0]==='Another Club');assert.equal(row[1],2);assert.equal(row[6],'Noon');assert.equal(row[7],'First place, City');
 const next=deriveBikeNightViews(seed,{today:'2026-12-30',formatted:true}).scorecard.find(r=>r[0]==='Other new club');assert.equal(next[5],'1/5/2027');
});
test('raw formulas derive correct month/day; null, false and true stay distinct',()=>{
 const {raw}=deriveBikeNightViews(seed,{today:'2026-12-25',formatted:true});
 assert.deepEqual(raw[1],['Boneshakers S.C. Virginia Beach','12/1/2026','7 PM','December','Tuesday','Place, City','TRUE']);
 assert.deepEqual(raw[3].slice(6),['','TRUE']);assert.deepEqual(raw[4].slice(6),['FALSE','FALSE']);
});
test('empty upcoming filters preserve existing dashboard rows and messages',()=>{
 const {dashboard}=deriveBikeNightViews(seed,{today:'2027-02-01'});
 assert.equal(dashboard[4][0],'0 / 2');assert.equal(dashboard[10][0],'No upcoming bike nights this month');assert.match(dashboard[9][7],/^No additional/);
});
test('reject invalid date, invalid type, schema change and overlarge list',()=>{
 for(const records of [[{...seed[0],dateLocal:'2026-12-02'}],[{...seed[0],visited:'TRUE'}],[{...seed[0],extra:true}],Array(220).fill(seed[0])])assert.throws(()=>deriveBikeNightViews(records,{today:'2026-12-25'}));
 assert.throws(()=>deriveBikeNightViews(seed,{today:'2026-02-30'}));
});
test('uses workbook local day, not UTC midnight',()=>{
 assert.equal(dateForWorkbook(Date.parse('2026-12-26T02:00:00Z')),'2026-12-25');
 assert.equal(dateForWorkbook(Date.parse('2026-12-26T07:59:59Z')),'2026-12-25');
 assert.equal(dateForWorkbook(Date.parse('2026-12-26T08:00:00Z')),'2026-12-26');
});
