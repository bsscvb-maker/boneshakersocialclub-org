const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const source=fs.readFileSync('docs/management/sponsorships-new.js','utf8');
const entry=source.slice(source.indexOf('let generation12='),source.indexOf('async function load(force'));
const controls=['donors','ask',null].map(snView=>({dataset:{snView}})),screen={},calls=[];
const ctx={accessToken:'test',esc:String,money:String,AbortSignal,version:0,
 host:{hidden:false,dataset:{},replaceChildren(){screen.innerHTML=''},querySelector:()=>screen,querySelectorAll:()=>controls},
 load:()=>calls.push('details'),fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body).action);return {ok:true,json:async()=>({ok:true,summary12:{donors:60,gifts:79,cash:30,noncash:22,at:Date.now()}})}}};
vm.runInNewContext(entry,ctx);
(async()=>{
 await ctx.overview12();assert.match(screen.innerHTML,/>60</);assert.match(screen.innerHTML,/>79</);assert.deepEqual(calls,['portalSponsorSummary12']);
 controls[0].onclick();assert.equal(calls[1],'details');assert.equal(ctx.view,'donors');
 await ctx.overview12();controls[2].onclick();assert.equal(ctx.view,'dashboard');assert.equal(calls.length,4);
 const p=ctx.overview12();ctx.accessToken='other';await p;assert.equal(screen.innerHTML,'');
 ctx.fetch=async()=>({ok:false,json:async()=>({ok:false})});await ctx.overview12();assert.equal(screen.innerHTML,'');assert.match(ctx.host.textContent,/unavailable/);
 assert(!entry.includes('setInterval'));assert(!entry.includes('getSheetValues'));
 console.log('PASS summary only, explicit donor and report, session change, revoked access, no polling');
})().catch(e=>{console.error(e);process.exitCode=1})