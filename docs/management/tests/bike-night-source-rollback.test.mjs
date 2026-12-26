import test from 'node:test';
import assert from 'node:assert/strict';
import {deriveBikeNightViews} from '../bike-night-views.mjs';
import {planBikeSourceRollback,verifyBikeSourceRollback} from '../bike-night-source-rollback.mjs';
const date='2026-12-25',rev='2026-12-26T00:00:00Z',ids=Array.from({length:149},(_,i)=>'bn_'+i.toString(16).padStart(32,'0'));
const day=d=>Date.parse(d+'T00:00:00Z')/86400000+25569;
const records=ids.map((id,i)=>({club:`Synthetic ${i}`,dateLocal:date,dateSerial:day(date),timeText:'7 PM',location:'Venue',visited:null,planToAttend:false,schemaVersion:1}));
const pad=r=>Array.from({length:8},(_,i)=>r[i]??'');
function snap(records){const values=deriveBikeNightViews(records,{today:date,formatted:false}).raw.map(pad);while(values.length<220)values.push(Array(8).fill(''));const formulas=values.map((_,i)=>i?['','','',`=IF(B${i+1}="","",TEXT(B${i+1},"mmmm"))`,`=IF(B${i+1}="","",TEXT(B${i+1},"dddd"))`,'','','']:Array(8).fill(''));return {values,formulas};}
const original=snap(records),latest=structuredClone(records);latest[0].visited=true;latest[0].planToAttend=null;latest[148].dateLocal='2027-01-01';latest[148].dateSerial=day(latest[148].dateLocal);
const target=latest.map((record,i)=>({id:ids[i],revision:rev,record})).reverse();
const args={frozenArchive:original,currentArchive:original,currentFirestore:target,order:ids,today:date};
test('Bike rollback restores latest records in stable source order and preserves formula columns and blank/false flags',()=>{const p=planBikeSourceRollback(args);assert.equal(p.rowCount,149);assert.deepEqual(p.payload[0].right,['Venue',true,'']);assert.deepEqual(p.payload[148].left,['Synthetic 148',day('2027-01-01'),'7 PM']);assert.equal(p.formulaSnapshot.length,220);assert.deepEqual(verifyBikeSourceRollback(p,snap(latest)),{verified:true,rows:149});});
test('unexpected archived writer or formula change prevents rollback',()=>{for(const change of [s=>s.values[1][6]=true,s=>s.formulas[1][3]='=1',s=>s.formulas[10][0]='=2',s=>s.values[200][0]='Unexpected row']){const currentArchive=structuredClone(original);change(currentArchive);assert.throws(()=>planBikeSourceRollback({...args,currentArchive}),/HOLD/);}});
test('incomplete, stale or corrupted readback holds and never reopens source',()=>{const p=planBikeSourceRollback(args);for(const change of [s=>s.values[1][6]=false,s=>s.values[149][1]=day(date),s=>s.formulas[1][3]='=1',s=>s.values.pop(),s=>s.values[213][0]='Other writer']){const readback=snap(latest);change(readback);assert.throws(()=>verifyBikeSourceRollback(p,readback),/HOLD/);}});
test('missing or duplicate document/order cannot restore',()=>{assert.throws(()=>planBikeSourceRollback({...args,currentFirestore:target.slice(1)}));assert.throws(()=>planBikeSourceRollback({...args,order:[...ids.slice(0,-1),ids[0]]}));});

test('a noncontiguous archived raw data map is rejected rather than shifting later rows',()=>{const g=structuredClone(original);g.values[151]=g.values[50];g.values[50]=Array(8).fill('');assert.throws(()=>planBikeSourceRollback({...args,frozenArchive:g,currentArchive:g}),/contiguous order/);});
