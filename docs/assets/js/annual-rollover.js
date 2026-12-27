/* Annual public-site rollover: club time is Eastern; financial periods never relabel stale totals. */
(function(root){
"use strict";
const fmt=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"});
function dateISO(now=new Date()){const p=Object.fromEntries(fmt.formatToParts(now).map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;}
function year(now=new Date()){return Number(dateISO(now).slice(0,4));}
function givingForYear(data,current=year()){
  if(!data||!Number.isFinite(data.lifetime)||data.lifetime<0)return null;
  // Legacy unlabelled snapshots belong to 2026. Require an explicit year for future reports.
  const reportingYear=Number.isInteger(data.year)?data.year:2026;
  const ytd=reportingYear===current&&Number.isFinite(data.ytd)&&data.ytd>=0&&data.ytd<=data.lifetime?data.ytd:null;
  return {lifetime:data.lifetime,ytd,year:current};
}
const api={dateISO,year,givingForYear};
if(typeof module==="object"&&module.exports){module.exports=api;return;}
root.BSSCAnnual=api;
const style=document.createElement("style");style.textContent="[data-bssc-show-from-year][hidden]{display:none!important}";document.head.appendChild(style);
function render(){
  const y=year();
  document.querySelectorAll("[data-bssc-current-year]").forEach(el=>{el.textContent=String(y);});
  document.querySelectorAll("[data-bssc-anniversary]").forEach(el=>{const start=Number(el.dataset.bsscAnniversary);if(Number.isInteger(start)&&start<=y)el.textContent=String(y-start+(el.dataset.bsscInclusive==="true"?1:0))+(el.dataset.bsscSuffix||"");});
  document.querySelectorAll("[data-bssc-show-from-year]").forEach(el=>{el.hidden=y<Number(el.dataset.bsscShowFromYear);});
  document.querySelectorAll("[data-bssc-giving-year]").forEach(el=>{if(Number(el.dataset.bsscGivingYear)!==y)el.textContent="Not yet reported";});
  document.querySelectorAll("[data-bssc-copyright]").forEach(el=>{el.textContent="© 2005–"+y+" BoneShakers Social Club · Virginia Beach, VA";});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render,{once:true});else render();
setInterval(render,60000);
})(typeof window==="undefined"?globalThis:window);
