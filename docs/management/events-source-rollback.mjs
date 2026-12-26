// Offline source-reversal plan. This is NOT an execution API. Operator must
// first place the live server in hold mode under its exclusive lock, reconcile
// unresolved checkpoints, take the scoped Firestore export with reserved quota,
// and verify the protected Sheets archive has not diverged.
import {normalizeEventTabs,eventTabsFromRecords} from './oneroad-cutover-rehearsal.mjs';
const stable=records=>Object.fromEntries(Object.entries(records).map(([k,v])=>[k,v.slice().sort((a,b)=>String(Object.values(a)[0]).localeCompare(String(Object.values(b)[0])))]));
const equivalent=(a,b)=>JSON.stringify(stable(a))===JSON.stringify(stable(b));
export function planEventsSourceRollback({frozenArchive,currentArchive,currentFirestore}){
 const frozen=normalizeEventTabs(frozenArchive),archive=normalizeEventTabs(currentArchive);
 if(!equivalent(frozen,archive))throw Error('HOLD: protected Sheets archive diverged; reconcile manually.');
 // The authoritative Firestore snapshot includes every post-cutover change;
 // do not restore the original historical snapshot over newer changes.
 const replacement=eventTabsFromRecords(currentFirestore);
 const normalized=normalizeEventTabs(replacement);
 if(!equivalent(currentFirestore,normalized))throw Error('HOLD: rollback mapping differs from authoritative snapshot.');
 return {replacement,counts:Object.fromEntries(Object.entries(normalized).map(([k,v])=>[k,v.length]))};
}
export function verifyEventsSourceRollback(plan,readback){
 const actual=normalizeEventTabs(readback),expected=normalizeEventTabs(plan.replacement);
 if(!equivalent(actual,expected))throw Error('HOLD: restored source readback differs; do not reopen Sheets.');
 return {verified:true,counts:plan.counts};
}
