/* Shared Membership navigation. Sources, permissions and record-writing workflows are retained. */
(function(){
 const areas=['Overview','Members','Renewals & dues','Attendance','Training','Reports'];
 const recognition={Lifer:'Lifers',Charter:'Charter members',Veterans:'Veterans',Honorary:'Honorary members','Sister Patches':'Sister Patches','Membership Anniversaries':'Service anniversaries'};
 const raw=['Vetting_Raw','Vetting_Raw_2027','Waiver Audit','Waiver_Phone_Keys_2026','Waiver_Phone_Keys_2027','Anniversaries_2026','Anniversaries_2027'];
 const rawNames=['Vetting submissions','Vetting submissions — 2027','Waiver compliance audit','Waiver matching — 2026','Waiver matching — 2027','Anniversary delivery log — 2026','Anniversary delivery log — 2027'];
 function classify(name){if(raw.includes(name))return 'Administration';if(name==='BSSC LMS')return 'Training';if(['Year Count','Election Participation Report'].includes(name))return 'Reports';if(/Dashboard/.test(name)&&!/Attendance/.test(name))return 'Overview';if(name==='2025-A'||/Attendance/.test(name))return 'Attendance';if(/Non Renewal/.test(name)||name==='Dues Payments')return 'Renewals & dues';if(['BOD Nominations 2027','BOD Election History','Officer List','Past Presidents'].includes(name))return 'Leadership';return 'Members';}
 if(typeof module==='object'&&module.exports){module.exports={classify,areas,raw,recognition};return;}
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const defaults={Reports:'Year Count','Overview':'Membership Dashboard','Members':'Membership Roster','Renewals & dues':'2026 - Non Renewal','Attendance':'Membership Attendance','Training':'BSSC LMS','Leadership':'BOD Nominations 2027'};
 membershipSheetConfig['Back Patch Transition']={group:'Current',custom:true};membershipSheetConfig['Membership Onboarding']={group:'Current',custom:true};membershipSheetConfig['Membership Anniversaries']={group:'Current',custom:true};
 const originalLoad=loadMembershipSheet,originalShow=showModule;let busyAdmin=0,customSeq=0;
 function subFor(n){if(n==='Back Patch Transition')return 'Back Patch Transition';if(n==='Election Participation Report')return 'Election report';if(n==='Year Count')return 'Membership growth';if(classify(n)==='Overview')return 'Summary';if(n==='Membership Onboarding')return 'Onboarding & waivers';if(n==='Future Shakers')return 'Future Shakers';if(recognition[n])return 'Recognition';if(classify(n)==='Members')return 'Directory';if(n==='Dues Payments')return 'Payments';if(classify(n)==='Renewals & dues')return 'Renewals';if(n==='2025-A')return 'Legacy 2025';if(classify(n)==='Attendance')return membershipAttendanceView==='summary'?'Summary':membershipAttendanceView==='records'?'Records':'Dashboard';if(n==='Officer List')return 'Officer history';if(n==='Past Presidents')return 'Past Presidents';return 'Elections';}
 function render(){const workspace=document.getElementById('membershipWorkspace'),bar=workspace?.querySelector('.membership-tabs');if(!bar)return;const name=currentMembershipSheet,area=classify(name),sub=subFor(name);
  let quick=workspace.querySelector('.membership-quick-actions');if(!quick){quick=document.createElement('div');quick.className='membership-quick-actions';quick.style.cssText='display:flex;justify-content:flex-end;margin:0 0 14px';quick.innerHTML='<button type="button" class="attendance-entry-open" data-membership-take-attendance>Take attendance</button>';bar.before(quick);}
  const primary=area==='Leadership'?'Reports':area;
  const key=area+'|'+sub+'|'+name+'|'+membershipYear;if(bar.dataset.sharedLayout===key&&workspace.querySelector('.membership-subnav'))return;
  bar.dataset.sharedLayout=key;bar.setAttribute('aria-label','Membership work areas');bar.innerHTML=areas.map(a=>'<button type="button" class="membership-tab '+(a===primary?'active':'')+'" data-membership-area="'+esc(a)+'">'+esc(a==='Members'?'Roster':a==='Renewals & dues'?'Renewals':a)+'</button>').join('');
  workspace.querySelector('.finance-tab-manager')?.remove();let local=workspace.querySelector('.membership-subnav');if(!local){local=document.createElement('div');local.className='membership-subnav';bar.after(local);}
  const choices=primary==='Overview'?['Summary','Training','Leadership']:area==='Members'?['Directory','Onboarding & waivers','Recognition','Future Shakers','Back Patch Transition']:area==='Renewals & dues'?['Renewals','Payments']:area==='Attendance'?['Records','Summary','Dashboard','Legacy 2025']:primary==='Reports'?['Membership growth','Election report','Training','Leadership']:[];
  local.innerHTML=choices.map(s=>'<button type="button" class="membership-subtab '+(s===(['Training','Leadership'].includes(area)?area:sub)?'active':'')+'" data-membership-sub="'+esc(s)+'">'+esc(s==='Directory'?'Member Records':s)+'</button>').join('');local.hidden=!choices.length;
  if(area==='Leadership')local.insertAdjacentHTML('beforeend','<div style="flex-basis:100%;display:flex;flex-wrap:wrap;gap:12px">'+['Elections','Officer history','Past Presidents'].map(s=>'<button type="button" class="membership-subtab '+(s===sub?'active':'')+'" data-membership-sub="'+esc(s)+'">'+esc(s)+'</button>').join('')+'</div>');
  if(area==='Members'&&sub==='Recognition')local.insertAdjacentHTML('beforeend','<label class="membership-category">Recognition<select data-membership-recognition>'+Object.entries(recognition).map(([value,label])=>'<option value="'+esc(value)+'"'+(value===name?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>');
  if(area==='Renewals & dues'&&sub==='Renewals')local.insertAdjacentHTML('beforeend','<label class="membership-category">Renewal year<select data-membership-renewal-year><option value="2027"'+(name!=='2025 - Non Renewal'?' selected':'')+'>2027</option><option value="2026"'+(name==='2025 - Non Renewal'?' selected':'')+'>2026</option></select></label>');
  if(area==='Attendance'){const view=workspace.querySelector('[data-membership-attendance-view]');view?.closest('label')?.remove();}
  document.getElementById('membershipAdminToggle')?.setAttribute('aria-hidden','true');
  const growth=document.querySelector('#membershipContent h2,#membershipContent h3');if(name==='Year Count'&&growth&&growth.textContent.trim()==='Year Count')growth.textContent='Membership growth';
 }
 async function takeAttendance(button){if(button.disabled)return;button.disabled=true;button.textContent='Opening attendance…';const returnSheet=currentMembershipSheet;try{if(!accessToken)throw Error('Sign in with your authorized club Google account.');const rows=await getSheetValues(membershipSheetConfig['2026-Attendance'].range,MEMBERSHIP_SPREADSHEET_ID);await openAttendanceEntry(rows,null,returnSheet);}catch(error){alert('Attendance could not be opened. '+error.message);}finally{button.disabled=false;button.textContent='Take attendance';}}
 async function openArea(area){if(area==='Attendance')membershipAttendanceView='records';await loadMembershipSheet(defaults[area]||area);}
 async function openLeadership(){currentMembershipSheet=defaults.Leadership;await showModule('membership');}
 async function openSub(sub){
  if((['Overview','Leadership','Training'].includes(classify(currentMembershipSheet))&&sub==='Summary')||(['Overview','Reports','Training','Leadership'].includes(classify(currentMembershipSheet))&&['Training','Leadership'].includes(sub)))return openArea(sub==='Summary'?'Overview':sub);
  const area=classify(currentMembershipSheet);let name;if(area==='Overview')name=sub==='Reports'?'Year Count':'Membership Dashboard';else if(area==='Members')name={'Directory':'Membership Roster','Onboarding & waivers':'Membership Onboarding','Recognition':'Lifer','Future Shakers':'Future Shakers','Back Patch Transition':'Back Patch Transition'}[sub];else if(area==='Renewals & dues')name=sub==='Payments'?'Dues Payments':'2026 - Non Renewal';else if(area==='Attendance'){if(sub==='Legacy 2025')name='2025-A';else{membershipAttendanceView={Records:'records',Summary:'summary',Dashboard:'dashboard'}[sub];name='Membership Attendance';}}else if(['Reports','Training','Leadership'].includes(area)&&['Membership growth','Election report'].includes(sub))name={'Membership growth':'Year Count','Election report':'Election Participation Report'}[sub];else if(area==='Leadership')name={'Elections':'BOD Nominations 2027','Election report':'Election Participation Report','Officer history':'Officer List','Past Presidents':'Past Presidents'}[sub];if(name)await loadMembershipSheet(name);}
 function yearControls(){return '<label class="membership-category">Membership year<select data-membership-custom-year><option'+(membershipYear==='2026'?' selected':'')+'>2026</option><option'+(membershipYear==='2027'?' selected':'')+'>2027</option></select></label>';}
 async function reconcileElectionReport(members,ballots){
  if(ballots[0]?.[0]!=='Candidate IDs')throw Error('Official ballot totals are unavailable.');
  const sizes=ballots.slice(1).filter(row=>row[0]).map(row=>{
   try{const ids=JSON.parse(row[0]);return Array.isArray(ids)?ids.length:0;}catch{return 0;}
  });
  const one=sizes.filter(n=>n===1).length,two=sizes.filter(n=>n===2).length;
  const recorded=members.filter(row=>row[1]==='Voted');
  const totals=[members.length,sizes.length,Math.max(0,members.length-sizes.length),one,two,sizes.length-one-two];
  if(recorded.length===sizes.length&&recorded.filter(row=>Number(row[2])===1).length===one&&recorded.filter(row=>Number(row[2])===2).length===two)return {members,totals,message:''};
  try{
   const response=await fetch('https://script.google.com/macros/s/AKfycbxJ9maST99ECrcV01L9jO3jPb0qlCDj17TGud09lgYN1a5zrkHQYc4RiuH42yLJlQ10/exec',{
    method:'POST',cache:'no-store',body:new URLSearchParams({action:'electionPresidentReport',accessToken}),signal:AbortSignal.timeout(15000)
   });
   const report=await response.json();
   if(!response.ok||!report.ok||!report.byCandidate)throw Error('Signed report unavailable.');
   const key=name=>String(name).trim().toLowerCase().replace(/[^a-z0-9 ]/g,'').replace(/\s+/g,' ');
   const roster=new Map(members.map(row=>[key(row[0]),row]));
   if(roster.size!==members.length)throw Error('Ambiguous roster names.');
   const selections=new Map();
   for(const [candidate,names] of Object.entries(report.byCandidate)){
    for(const name of names){
     const row=roster.get(key(name));
     if(!row)throw Error('Signed voter is missing from the roster.');
     const choices=selections.get(row)||[];
     if(choices.includes(candidate))throw Error('Duplicate signed vote.');
     choices.push(candidate);
     selections.set(row,choices);
    }
   }
   const signed=[...selections.values()];
   if(signed.length!==sizes.length||signed.filter(a=>a.length===1).length!==one||signed.filter(a=>a.length===2).length!==two)throw Error('Signed report differs from ballot totals.');
   for(const row of recorded){
    if(!selections.has(row))throw Error('A recorded voter is missing from the signed report.');
   }
   return {totals,members:members.map(row=>{
    const choices=selections.get(row);
    const receiptTime={'George Bruch':'Nov 25, 2026, 8:27 PM ET','Jeff Powell':'Nov 25, 2026, 9:27 PM ET'}[row[0]];
    return choices?[row[0],'Voted',choices.length,choices[0],choices[1]||'',row[5]||(receiptTime?'Receipt sent':''),row[6]||receiptTime||'']:row;
   }),message:'Voter rows reconciled with signed ballots.'};
  }catch{
   return {totals,members:members.map(row=>row[1]==='Not voted'?[row[0],'Unverified',...row.slice(2)]:row),message:'Official totals are current. The named report is behind and signed voter details could not be reconciled for this session.'};
  }
 }

 async function renderBackPatchTransition(target,status,seq){
  const tab='2027 Back Patch Transition', book=MEMBERSHIP_SPREADSHEET_ID;
  const options=['Unconfirmed','Not issued','Issued','Installed','Exempt'];
  const expected=['First name','Last name','December 1 attendance','Briefed date','Issued date','Installed date','Status','Notes','Updated date'];
  const permitted=async(write=false)=>{
   if(!accessToken)throw Error('Sign in with an authorized club Google account.');
   if(typeof window.bsscEmbeddedPortalAccess==='function')await window.bsscEmbeddedPortalAccess('membership',write);
   const actor=String(await getPortalAuditActor()).trim().toLowerCase();
   if(!['bsscvb@boneshakerssocialclub.com','president@boneshakerssocialclub.com'].includes(actor))throw Error('Back Patch Transition is restricted to the president and club administrator.');
  };
  await permitted();
  const current=()=>seq===customSeq&&currentMembershipSheet==='Back Patch Transition';
  const read=range=>getSheetValues("'"+tab+"'!"+range,book,'FORMATTED_VALUE',false);
  const get=async()=>{const raw=await read('A1:I200');if(!expected.every((h,i)=>raw[0]?.[i]===h))throw Error('The transition register headings need review.');return raw.slice(1).map((r,i)=>({row:i+2,values:expected.map((_,j)=>String(r[j]??''))})).filter(x=>x.values[0]&&x.values[1]);};
  let records=await get();if(!current())return;
  const label=o=>o==='Exempt'?'Not issuing':o;
  const name=x=>x.values[0]+' '+x.values[1], attendanceOptions=['Attended','Missed','No record'];
  const fields=[{i:2,label:'Dec. 1 meeting',choices:attendanceOptions},{i:6,label:'Patch status',choices:options},{i:3,label:'Briefed',type:'date'},{i:4,label:'Issued',type:'date'},{i:5,label:'Installed',type:'date'},{i:7,label:'Notes',type:'text'}];
  const tone={Installed:'#176437',Issued:'#175d95','Not issued':'#9b4f13',Unconfirmed:'#5c626b',Exempt:'#62646b'};
  let selected=new Set(),drafts=new Map(),visible=[],sortKey='name',ascending=true,editMode=false,saving=false,anchor=null,editing=[],saveTimer=null,saveError='',inflight=new Map(),recoveredBase=new Map();
  const value=x=>drafts.get(x.row)||x.values;
  const opt=(choices,v,blank=false)=>(blank?'<option value="">Select…</option>':'')+choices.map(o=>'<option value="'+esc(o)+'"'+(o===v?' selected':'')+'>'+esc(label(o))+'</option>').join('');
  const input=(f,v,attrs='')=>f.choices?'<select '+attrs+'>'+opt(f.choices,v,true)+'</select>':'<input type="'+f.type+'" value="'+esc(v||'')+'" '+attrs+' >';
  const headers=[['name','Member'],...fields.map(f=>[String(f.i),f.label]),['8','Updated']];
  const memberChoices=records.slice().sort((a,b)=>(a.values[1]+' '+a.values[0]).localeCompare(b.values[1]+' '+b.values[0])).map(x=>({key:String(x.row),label:name(x)}));
  const filterChoices={member:memberChoices,status:options.map(o=>({key:o,label:label(o)})),attendance:attendanceOptions.map(o=>({key:o,label:o}))};
  const filterTitles={member:'Members',status:'Patch status',attendance:'Meeting attendance'};
  const filterSets=Object.fromEntries(Object.entries(filterChoices).map(([k,list])=>[k,new Set(list.map(x=>x.key))]));
  const filterPref='bssc.patchTransition.filters.v1';
  try{const stored=JSON.parse(localStorage.getItem(filterPref)||'{}');for(const k of ['status','attendance'])if(Array.isArray(stored[k]))filterSets[k]=new Set(stored[k].filter(v=>filterChoices[k].some(x=>x.key===v)));}catch{}
  function rememberFilters(){try{localStorage.setItem(filterPref,JSON.stringify({status:[...filterSets.status],attendance:[...filterSets.attendance]}));}catch{}}
  function filterMenu(k){return '<details class="bp-filterbox" data-bp-menu="'+k+'"><summary><span data-bp-filter-label="'+k+'">'+esc(filterTitles[k])+': All</span><span aria-hidden="true">▾</span></summary><div class="bp-filterpanel"><label class="bp-filterall"><input type="checkbox" data-bp-filter-all="'+k+'" aria-label="Select all '+esc(filterTitles[k])+'"> Select all</label>'+(k==='member'?'<input type="search" data-bp-name-search aria-label="Find name in filter" placeholder="Find a name…">':'')+'<div class="bp-filterchoices">'+filterChoices[k].map(x=>'<label data-bp-choice-label><input type="checkbox" data-bp-choice="'+k+'" value="'+esc(x.key)+'"> <span>'+esc(x.label)+'</span></label>').join('')+'</div><button type="button" data-bp-filter-done="'+k+'">Done</button></div></details>';}
  
  target.innerHTML='<style>.bp-shell{color:#18202a;background:#fff;border-radius:10px;padding:18px}.bp-top,.bp-tools,.bp-bulk,.bp-bottom{display:flex;gap:9px;align-items:center;flex-wrap:wrap}.bp-top{justify-content:space-between}.bp-autosave{font-size:13px;font-weight:650;padding:8px 10px;border-radius:6px;margin:10px 0;background:#edf7ef;color:#176437}.bp-autosave[data-state=pending]{background:#fff3d8;color:#805419}.bp-autosave[data-state=error]{background:#fff0f0;color:#ad1632;white-space:pre-wrap}.bp-top h2{margin:0;color:#18202a}.bp-counts{display:flex;gap:9px;flex-wrap:wrap;margin:16px 0}.bp-shell .bp-count{border:1px solid #d6dce3;border-radius:7px;padding:8px 13px;background:#f6f8fa;font-size:13px;font-weight:400;display:inline-flex;align-items:center;white-space:nowrap;text-align:left}.bp-shell .bp-count:hover{border-color:#7b8da3;background:#edf3f9}.bp-shell .bp-count[aria-pressed=true]{background:#e6effe;border-color:#6285b3;color:#17477e;box-shadow:inset 0 -2px #6285b3}.bp-shell .bp-count:focus-visible{outline:2px solid #1b70b3;outline-offset:2px}.bp-count b{font-size:18px;margin-right:6px}.bp-count .bp-percent{display:inline-block;margin-left:7px;color:#475569;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}.bp-tools{padding:10px 0}.bp-shell button,.bp-dialog button{cursor:pointer;font:inherit;font-weight:650;border:1px solid #bbc3cc;border-radius:6px;padding:8px 12px;background:#fff;color:#202630;min-height:38px}.bp-shell button:disabled,.bp-dialog button:disabled{opacity:.45;cursor:default}.bp-shell button.bp-primary,.bp-dialog button.bp-primary{background:#bf0a30;color:#fff;border-color:#bf0a30}.bp-shell button.active{background:#20252c;color:#fff;border-color:#20252c}.bp-shell input:not([type=checkbox]),.bp-shell select,.bp-dialog input:not([type=checkbox]),.bp-dialog select{font:inherit;color:#202630;background:#fff;border:1px solid #bfc7d0;border-radius:5px;padding:7px;min-height:36px;box-sizing:border-box;max-width:100%}.bp-tools input[type=search]{flex:1;min-width:180px}.bp-filterbox{position:relative;min-width:140px}.bp-filterbox summary{list-style:none;display:flex;gap:12px;align-items:center;justify-content:space-between;cursor:pointer;border:1px solid #bbc3cc;background:#fff;color:#202630;border-radius:6px;padding:8px 12px;min-height:38px;box-sizing:border-box;font-size:13px;font-weight:650}.bp-filterbox summary::-webkit-details-marker{display:none}.bp-filterbox[data-active=true] summary{background:#e6effe;border-color:#6285b3;color:#17477e}.bp-filterpanel{position:absolute;top:calc(100% + 4px);left:0;z-index:12;background:#fff;color:#18202a;padding:10px;border:1px solid #bcc6d0;border-radius:8px;box-shadow:0 6px 24px #0002;width:240px;max-width:calc(100vw - 54px);box-sizing:border-box}.bp-filterpanel input[type=checkbox]{width:17px;height:17px;accent-color:#bf0a30;flex:none;margin:0}.bp-filterpanel label{display:flex;align-items:center;gap:8px;cursor:pointer;padding:7px 4px;font-size:13px}.bp-filterpanel label:hover{background:#f2f5f8}.bp-filterpanel label[hidden]{display:none}.bp-filterall{font-weight:700;border-bottom:1px solid #d6dce3;margin-bottom:4px}.bp-filterchoices{max-height:240px;overflow:auto}.bp-filterpanel input[type=search]{width:100%;min-width:0;margin:5px 0}.bp-filterpanel button{width:100%;margin-top:6px}.bp-filterbox:last-of-type .bp-filterpanel{left:auto;right:0}@media(max-width:700px){.bp-filterbox{flex:1 1 140px}.bp-filterbox[open]{flex-basis:100%}.bp-filterpanel,.bp-filterbox:last-of-type .bp-filterpanel{position:static;width:100%;max-width:none;box-shadow:none;margin-top:4px}}.bp-bulk{padding:10px;background:#edf1f5;border-radius:7px;margin:8px 0}.bp-bulk strong{margin-right:auto}.bp-grid{overflow:auto;max-height:65vh;border:1px solid #d6dce3;border-radius:7px}.bp-grid table{border-collapse:separate;border-spacing:0;width:100%;min-width:1110px;text-align:left;font-size:13px;color:#18202a;background:#fff}.bp-grid th{position:sticky;top:0;z-index:2;background:#e8edf2;padding:0;white-space:nowrap;border-bottom:1px solid #bdc5d0}.bp-grid th button{border:0;border-radius:0;background:transparent;padding:9px 8px;min-height:38px;text-align:left;width:100%;font-size:13px}.bp-grid td{padding:7px 8px;border-bottom:1px solid #e5e8ed;vertical-align:middle}.bp-grid tr:nth-child(even) td{background:#f7f8fa}.bp-grid tr.bp-selected td{background:#e6effe}.bp-grid tr.bp-dirty td{box-shadow:inset 0 -2px #d4a53b}.bp-grid td:nth-child(2){font-weight:700;min-width:145px;white-space:nowrap}.bp-grid td:nth-child(8){min-width:150px;max-width:360px;overflow-wrap:anywhere}.bp-grid input:not([type=checkbox]),.bp-grid select{width:100%;min-width:110px;font-size:13px}.bp-grid input[type=checkbox],.bp-dialog input[type=checkbox]{width:17px;height:17px;accent-color:#bf0a30;vertical-align:middle}.bp-badge{display:inline-block;border-radius:5px;color:#fff;padding:4px 7px;white-space:nowrap}.bp-grid select.bp-quick-status{color:#fff;font-weight:650;border:1px solid transparent;border-radius:5px;padding:5px 7px;min-height:32px;min-width:120px;cursor:pointer}.bp-grid select.bp-quick-status option{color:#18202a;background:#fff;font-weight:normal}.bp-grid select.bp-quick-status:focus-visible{outline:2px solid #1b70b3;outline-offset:2px}.bp-bottom{justify-content:space-between;margin:12px 0 0}.bp-muted{font-size:13px;color:#59616d}.bp-dialog{width:min(570px,calc(100% - 24px));max-height:90vh;overflow:auto;border:1px solid #aeb6c2;border-radius:12px;padding:20px;color:#18202a;background:white}.bp-dialog::backdrop{background:#0009}.bp-dialog h3{margin-top:0;color:#18202a}.bp-field{display:grid;grid-template-columns:145px 1fr;align-items:center;gap:10px;margin:10px 0}.bp-field label{display:flex;align-items:center;gap:6px}.bp-dialog input:not([type=checkbox]),.bp-dialog select{width:100%}.bp-dialog .bp-bottom{justify-content:flex-end}.bp-error{color:#ad1632;white-space:pre-wrap}@media(max-width:700px){.bp-shell{padding:10px}.bp-grid{max-height:70vh}.bp-field{grid-template-columns:1fr}.bp-tools select{flex:1}.bp-bulk strong{flex:1 0 100%}}</style><section class="workspace-card bp-shell"><div class="bp-top"><h2>2027 Back Patch Transition</h2><button type="button" data-bp-refresh>Refresh</button></div><div class="bp-autosave" role="status" aria-live="polite" data-bp-autosave>All changes saved · Autosave on</div><div class="bp-counts" data-bp-summary></div><div class="bp-tools" role="group" aria-label="Member visibility"><button type="button" data-bp-view="active" class="active" aria-pressed="true">Working list</button><button type="button" data-bp-view="hidden" aria-pressed="false">Not issuing</button><button type="button" data-bp-view="all" aria-pressed="false">All members</button><input type="search" data-bp-query aria-label="Find member" placeholder="Search member or notes">'+filterMenu('member')+filterMenu('status')+filterMenu('attendance')+'<button type="button" data-bp-clear-filters>Clear filters</button></div><div class="bp-bulk"><strong data-bp-selection>0 selected</strong><button type="button" data-bp-edit-selected>Edit selected</button><button type="button" data-bp-hide>Do not issue / hide</button><button type="button" data-bp-restore>Restore to working list</button><button type="button" data-bp-clear>Clear selection</button><button type="button" data-bp-inline>Edit table</button></div><div class="bp-grid"><table><thead><tr><th style="padding:8px"><input type="checkbox" data-bp-all aria-label="Select all visible members"></th>'+headers.map(([k,l])=>'<th><button type="button" data-bp-sort="'+k+'">'+esc(l)+' <span></span></button></th>').join('')+'<th style="padding:8px">Action</th></tr></thead><tbody data-bp-rows></tbody></table></div><div class="bp-bottom"><span class="bp-muted" data-bp-visible></span><div class="bp-tools"><span data-bp-dirty></span><button type="button" data-bp-discard>Discard changes</button><button type="button" class="bp-primary" data-bp-save>Retry save</button></div></div><p role="status" data-bp-message></p><dialog class="bp-dialog" data-bp-dialog><form><h3 data-bp-title></h3><p class="bp-muted" data-bp-hint></p><div data-bp-fields></div><p role="status" class="bp-error" data-bp-form-msg></p><div class="bp-bottom"><button type="button" data-bp-cancel>Cancel</button><button class="bp-primary" type="submit">Apply changes</button></div></form></dialog></section>';
  const q=s=>target.querySelector(s), qa=s=>Array.from(target.querySelectorAll(s)), msg=q('[data-bp-message]'), dialog=q('[data-bp-dialog]'), form=dialog.querySelector('form');
  let view='active';
  const backupKey='bssc.patchTransition.pending.v1';
  const equal=(a,b)=>a&&b&&a.slice(0,8).every((v,i)=>v===b[i]);
  function backup(){try{if(!drafts.size){sessionStorage.removeItem(backupKey);return;}sessionStorage.setItem(backupKey,JSON.stringify([...drafts].map(([row,next])=>({row,base:recoveredBase.get(row)||records.find(x=>x.row===row)?.values,next}))));}catch{}}
  try{const pending=JSON.parse(sessionStorage.getItem(backupKey)||'[]');for(const p of pending){const x=records.find(r=>r.row===p.row&&r.values[0]===p.base?.[0]&&r.values[1]===p.base?.[1]);if(!x||!Array.isArray(p.next)||p.next.length!==9)continue;if(equal(x.values,p.next))continue;if(equal(x.values,p.base)){drafts.set(x.row,p.next);continue;}saveError='A pending change conflicts with a newer saved record. Review the affected member before retrying.';recoveredBase.set(x.row,p.base);drafts.set(x.row,p.next);}}catch{}
  function stage(x,v){recoveredBase.delete(x.row);if(!inflight.has(x.row)&&equal(v,x.values))drafts.delete(x.row);else drafts.set(x.row,v);backup();}
  function scheduleAutosave(){if(saving)return;clearTimeout(saveTimer);if(!drafts.size){saveError='';state();return;}saveError='';state();saveTimer=setTimeout(()=>savePending(),120);}
  function pendingWarning(e){if(drafts.size||saving){e.preventDefault();e.returnValue='';}}
  window.addEventListener('beforeunload',pendingWarning);
  
  function state(){
   const n=selected.size, eligible=records.filter(x=>selected.has(x.row));
   q('[data-bp-selection]').textContent=n+' selected';
   q('[data-bp-edit-selected]').disabled=saving||!n;
   q('[data-bp-hide]').disabled=saving||!eligible.some(x=>value(x)[6]!=='Exempt');
   q('[data-bp-restore]').disabled=saving||!eligible.some(x=>value(x)[6]==='Exempt');
   q('[data-bp-clear]').disabled=saving||!n;
   q('[data-bp-save]').disabled=saving||!drafts.size;q('[data-bp-save]').hidden=!saveError;
   q('[data-bp-discard]').disabled=saving||!drafts.size;
   q('[data-bp-refresh]').disabled=saving;
   q('[data-bp-inline]').disabled=saving;
   q('[data-bp-inline]').textContent=editMode?'Done editing':'Edit table';
   q('[data-bp-dirty]').textContent=drafts.size?drafts.size+' pending member'+(drafts.size===1?'':'s'):'All changes saved';
   const auto=q('[data-bp-autosave]');auto.dataset.state=saveError?'error':(saving||drafts.size?'pending':'saved');auto.textContent=saveError?'Autosave failed — '+saveError+' Your changes are still pending. Use Retry save.':saving?'Saving automatically… '+drafts.size+' pending':drafts.size?'Saving automatically…':'All changes saved · Autosave on';
   if(!drafts.size&&!saving)window.removeEventListener('beforeunload',pendingWarning);else window.addEventListener('beforeunload',pendingWarning);
   const all=q('[data-bp-all]');all.checked=visible.length>0&&visible.every(x=>selected.has(x.row));all.indeterminate=!all.checked&&visible.some(x=>selected.has(x.row));all.disabled=saving||!visible.length;
   qa('[data-bp-row]').forEach(tr=>{const id=Number(tr.dataset.bpRow);tr.classList.toggle('bp-selected',selected.has(id));tr.classList.toggle('bp-dirty',drafts.has(id));const cb=tr.querySelector('[data-bp-select]');cb.checked=selected.has(id);cb.disabled=saving;});
  }
  function paint(){
   const c=Object.fromEntries(options.map(o=>[o,records.filter(x=>x.values[6]===o).length]));
   const summaries=[['all','Members',records.length,options],['Installed','Installed',c.Installed,['Installed']],['Issued','Issued',c.Issued,['Issued']],['open','Outstanding',c.Unconfirmed+c['Not issued'],['Unconfirmed','Not issued']],['Exempt','Not issuing',c.Exempt,['Exempt']]];
   const noOtherFilters=!q('[data-bp-query]').value.trim()&&filterSets.member.size===filterChoices.member.length&&filterSets.attendance.size===filterChoices.attendance.length;
   q('[data-bp-summary]').innerHTML=summaries.map(([k,l,n,ss])=>{const active=noOtherFilters&&filterSets.status.size===ss.length&&ss.every(v=>filterSets.status.has(v))&&(k==='all'?view==='all':k==='Exempt'?view!=='active':view!=='hidden');return '<button type="button" class="bp-count" data-bp-summary-filter="'+k+'" aria-pressed="'+active+'" aria-label="Show '+n+' '+esc(l)+'"><b>'+n+'</b>'+l+'<span class="bp-percent">('+(records.length?Number((n/records.length*100).toFixed(1)):0)+'%)</span></button>';}).join('');
   const term=q('[data-bp-query]').value.trim().toLowerCase();
   visible=records.filter(x=>{const v=value(x),saved=x.values[6];return (view==='all'||(view==='hidden'?saved==='Exempt':saved!=='Exempt'))&&(!term||(name(x)+' '+v[7]).toLowerCase().includes(term))&&filterSets.member.has(String(x.row))&&filterSets.attendance.has(x.values[2])&&filterSets.status.has(saved);});
   syncFilterMenus();
   const key=x=>sortKey==='name'?x.values[1]+' '+x.values[0]:value(x)[Number(sortKey)];
   visible.sort((a,b)=>(ascending?1:-1)*key(a).localeCompare(key(b),undefined,{numeric:true,sensitivity:'base'})||a.row-b.row);
   const ids=new Set(visible.map(x=>x.row));selected=new Set([...selected].filter(id=>ids.has(id)));
   qa('[data-bp-sort]').forEach(b=>{const active=b.dataset.bpSort===sortKey;b.querySelector('span').textContent=active?(ascending?'▲':'▼'):'↕';b.parentElement.setAttribute('aria-sort',active?(ascending?'ascending':'descending'):'none');});
   qa('[data-bp-view]').forEach(b=>{b.classList.toggle('active',b.dataset.bpView===view);b.setAttribute('aria-pressed',String(b.dataset.bpView===view));});
   q('[data-bp-rows]').innerHTML=visible.map(x=>{const v=value(x);return '<tr data-bp-row="'+x.row+'"><td><input type="checkbox" data-bp-select="'+x.row+'" aria-label="Select '+esc(name(x))+'"></td><td>'+esc(name(x))+'</td>'+fields.map(f=>'<td>'+ (f.i===6?'<select class="bp-quick-status" data-bp-cell="6" aria-label="'+esc(name(x)+' Patch status')+'" style="background:'+(tone[v[6]]||tone.Unconfirmed)+'">'+opt(options,v[6])+'</select>':editMode?input(f,v[f.i],'data-bp-cell="'+f.i+'" aria-label="'+esc(name(x)+' '+f.label)+'"'):esc(v[f.i]||'—'))+'</td>').join('')+'<td>'+esc(v[8]||'—')+'</td><td><button type="button" data-bp-edit="'+x.row+'" aria-label="Edit '+esc(name(x))+'">Edit</button></td></tr>';}).join('')||'<tr><td colspan="10">No matching members.</td></tr>';
   q('[data-bp-visible]').textContent='Showing '+visible.length+' of '+records.length+' members · Click a column heading to sort';
   status.textContent='2027 roster snapshot · '+records.length+' active members';state();
  }
  function resetSelection(){selected.clear();anchor=null;paint();}
  function syncFilterMenus(){for(const [k,list] of Object.entries(filterChoices)){const set=filterSets[k],menu=q('[data-bp-menu="'+k+'"]'),all=q('[data-bp-filter-all="'+k+'"]'),n=set.size;all.checked=n===list.length;all.indeterminate=n>0&&n<list.length;menu.dataset.active=String(n!==list.length);q('[data-bp-filter-label="'+k+'"]').textContent=filterTitles[k]+': '+(n===list.length?'All':n===0?'None':n+' of '+list.length);qa('[data-bp-choice="'+k+'"]').forEach(cb=>cb.checked=set.has(cb.value));}}
  function clearFilters(){q('[data-bp-query]').value='';for(const [k,list] of Object.entries(filterChoices))filterSets[k]=new Set(list.map(x=>x.key));q('[data-bp-name-search]').value='';qa('[data-bp-menu="member"] [data-bp-choice-label]').forEach(l=>l.hidden=false);rememberFilters();}
  q('[data-bp-summary]').onclick=e=>{const b=e.target.closest('[data-bp-summary-filter]');if(!b)return;const k=b.dataset.bpSummaryFilter;clearFilters();view=k==='Exempt'?'hidden':k==='all'?'all':'active';filterSets.status=new Set(k==='all'?options:k==='open'?['Unconfirmed','Not issued']:[k]);rememberFilters();qa('[data-bp-menu]').forEach(d=>d.open=false);resetSelection();q('.bp-grid').scrollTop=0;q('[data-bp-summary-filter="'+k+'"]')?.focus({preventScroll:true});};
  qa('[data-bp-view]').forEach(b=>b.onclick=()=>{view=b.dataset.bpView;resetSelection();});
  q('[data-bp-query]').oninput=()=>resetSelection();
  qa('[data-bp-menu]').forEach(menu=>{menu.querySelector('summary').onclick=()=>{qa('[data-bp-menu]').filter(d=>d!==menu).forEach(d=>d.open=false);};});
  qa('[data-bp-filter-done]').forEach(b=>b.onclick=()=>b.closest('details').open=false);
  qa('[data-bp-choice]').forEach(cb=>cb.onchange=()=>{const set=filterSets[cb.dataset.bpChoice];if(cb.checked)set.add(cb.value);else set.delete(cb.value);rememberFilters();resetSelection();});
  qa('[data-bp-filter-all]').forEach(cb=>cb.onchange=()=>{const k=cb.dataset.bpFilterAll;filterSets[k]=new Set(cb.checked?filterChoices[k].map(x=>x.key):[]);rememberFilters();resetSelection();});
  q('[data-bp-name-search]').oninput=e=>{const term=e.target.value.trim().toLowerCase();qa('[data-bp-menu="member"] [data-bp-choice-label]').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(term));};
  q('[data-bp-clear-filters]').onclick=()=>{clearFilters();resetSelection();};
  qa('[data-bp-sort]').forEach(b=>b.onclick=()=>{if(sortKey===b.dataset.bpSort)ascending=!ascending;else{sortKey=b.dataset.bpSort;ascending=true;}anchor=null;paint();});
  q('[data-bp-all]').onchange=e=>{visible.forEach(x=>e.target.checked?selected.add(x.row):selected.delete(x.row));state();};
  q('[data-bp-clear]').onclick=()=>{selected.clear();anchor=null;state();};
  q('[data-bp-inline]').onclick=()=>{editMode=!editMode;paint();};
  q('[data-bp-rows]').onclick=e=>{
   const b=e.target.closest('[data-bp-edit]');if(b){openEdit(records.filter(x=>x.row===Number(b.dataset.bpEdit)));return;}
   const cb=e.target.closest('[data-bp-select]');if(!cb)return;const id=Number(cb.dataset.bpSelect);
   const start=visible.findIndex(x=>x.row===anchor),end=visible.findIndex(x=>x.row===id);
   if(e.shiftKey&&start>=0&&end>=0){visible.slice(Math.min(start,end),Math.max(start,end)+1).forEach(x=>cb.checked?selected.add(x.row):selected.delete(x.row));}else if(cb.checked)selected.add(id);else selected.delete(id);
   anchor=id;state();
  };
  q('[data-bp-rows]').oninput=e=>{const cell=e.target.closest('[data-bp-cell]');if(!cell)return;const x=records.find(x=>x.row===Number(cell.closest('tr').dataset.bpRow));if(!x)return;const v=value(x).slice(),i=Number(cell.dataset.bpCell);if(i===6){if(!options.includes(cell.value))return;if(!editMode&&cell.value!=='Installed'&&v[5]){cell.value=v[6];msg.textContent='This member already has an installation date. Use Edit to correct the date and status together.';return;}if(v[6]==='Exempt'&&cell.value!=='Exempt'&&!x.values[7]&&v[7]==='Not issuing replacement patch.')v[7]='';if(cell.value==='Exempt'&&!v[7].trim())v[7]='Not issuing replacement patch.';cell.style.background=tone[cell.value]||tone.Unconfirmed;msg.textContent='';}v[i]=cell.value;stage(x,v);if(i===6){const notes=cell.closest('tr').children[7];if(notes){const noteInput=notes.querySelector('[data-bp-cell="7"]');if(noteInput)noteInput.value=v[7];else notes.textContent=v[7]||'—';}}state();if(i===6)scheduleAutosave();};
  q('[data-bp-rows]').onchange=e=>{const cell=e.target.closest('[data-bp-cell]');if(cell&&Number(cell.dataset.bpCell)!==6)scheduleAutosave();};
  function openEdit(rows){
   if(!rows.length||saving)return;editing=rows;const single=rows.length===1;
   q('[data-bp-title]').textContent=single?'Edit '+name(rows[0]):'Edit '+rows.length+' selected members';
   q('[data-bp-hint]').textContent=single?'Edit any field, then apply and save.':'Check only the fields you want to change. Unchecked fields stay as they are. Blank dates clear those dates.';
   q('[data-bp-fields]').innerHTML=fields.map(f=>'<div class="bp-field"><label><input type="checkbox" data-bp-apply="'+f.i+'" '+(single?'checked':'')+'>'+esc(f.label)+'</label>'+input(f,single?value(rows[0])[f.i]:'','data-bp-form-field="'+f.i+'" aria-label="'+esc(f.label)+'"'+(single?'':' disabled'))+'</div>').join('');
   qa('[data-bp-apply]').forEach(cb=>cb.onchange=()=>q('[data-bp-form-field="'+cb.dataset.bpApply+'"]').disabled=!cb.checked);
   q('[data-bp-form-msg]').textContent='';dialog.showModal();
  }
  q('[data-bp-edit-selected]').onclick=()=>openEdit(records.filter(x=>selected.has(x.row)));
  q('[data-bp-cancel]').onclick=()=>dialog.close();
  function validate(v){if(!attendanceOptions.includes(v[2]))throw Error('Choose a meeting attendance value.');if(!options.includes(v[6]))throw Error('Choose a patch status.');if(v[4]&&v[5]&&v[5]<v[4])throw Error('Installation date cannot precede issue date.');if(v[5]&&v[6]!=='Installed')throw Error('Select Installed or clear the installation date.');if(v[6]==='Exempt'&&!v[7].trim())throw Error('Add a reason in Notes for not issuing.');for(const i of [3,4,5])if(v[i]&&!/^\d{4}-\d{2}-\d{2}$/.test(v[i]))throw Error('Use YYYY-MM-DD dates.');}
  form.onsubmit=e=>{e.preventDefault();try{const changes=qa('[data-bp-apply]').filter(cb=>cb.checked).map(cb=>[Number(cb.dataset.bpApply),q('[data-bp-form-field="'+cb.dataset.bpApply+'"]').value]);if(!changes.length)throw Error('Select at least one field to update.');const next=editing.map(x=>{const v=value(x).slice();changes.forEach(([i,z])=>v[i]=z);try{validate(v);}catch(err){throw Error(name(x)+': '+err.message);}return [x,v];});next.forEach(([x,v])=>stage(x,v));dialog.close();paint();scheduleAutosave();}catch(err){q('[data-bp-form-msg]').textContent=err.message;}};
  q('[data-bp-hide]').onclick=()=>{const rows=records.filter(x=>selected.has(x.row)&&value(x)[6]!=='Exempt');if(!rows.length)return;if(rows.some(x=>value(x)[5]||value(x)[6]==='Installed')){msg.textContent='Installed patches cannot be hidden by this shortcut. Edit their records individually if corrections are needed.';return;}if(!window.confirm('Mark '+rows.length+' selected member(s) as Not issuing? Their records will remain available in the Not issuing view.'))return;rows.forEach(x=>{const v=value(x).slice();v[6]='Exempt';v[7]=(v[7]?v[7]+' | ':'')+'Not issuing replacement patch.';stage(x,v);});paint();scheduleAutosave();};
  q('[data-bp-restore]').onclick=()=>{const rows=records.filter(x=>selected.has(x.row)&&value(x)[6]==='Exempt');rows.forEach(x=>{const v=value(x).slice();v[6]='Unconfirmed';v[7]=(v[7]?v[7]+' | ':'')+'Restored to working list.';stage(x,v);});paint();scheduleAutosave();};
  q('[data-bp-discard]').onclick=()=>{if(drafts.size&&!window.confirm('Discard all unsaved changes?'))return;clearTimeout(saveTimer);drafts.clear();recoveredBase.clear();saveError='';backup();paint();msg.textContent='Unsaved changes discarded.';};
  q('[data-bp-refresh]').onclick=()=>{if(!drafts.size||window.confirm('Refresh? Pending changes will be recovered when the tracker reopens.'))customView('Back Patch Transition');};
  async function savePending(){
   clearTimeout(saveTimer);if(!drafts.size||saving)return;
   if(!current())return;saving=true;saveError='';inflight=new Map([...drafts].map(([row,v])=>[row,v.slice()]));state();
   let completed=false;
   try{
    await permitted(true);if(!current())throw Error('Reopen the transition tracker to finish autosaving.');
    const fresh=await get(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const updates=[],already=[];
    for(const [row,next] of inflight){const x=records.find(r=>r.row===row),f=fresh.find(r=>r.row===row);if(!x||!f||x.values[0]!==f.values[0]||x.values[1]!==f.values[1])throw Error('A member record moved; reopen the tracker and review.');if(equal(f.values,next)){already.push({row,values:f.values});continue;}if(!equal(f.values,recoveredBase.get(row)||x.values))throw Error(name(x)+' changed elsewhere. Review that record before retrying.');const v=next.slice();v[8]=today;try{validate(v);}catch(err){throw Error(name(x)+': '+err.message);}updates.push({row,values:v});}
    if(updates.length){
     const data=updates.map(x=>({range:"'"+tab+"'!A"+x.row+':I'+x.row,values:[x.values]}));
     await writePortalSheetRequest('https://sheets.googleapis.com/v4/spreadsheets/'+book+'/values:batchUpdate',{method:'POST',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({valueInputOption:'RAW',data}),signal:AbortSignal.timeout(20000)},'Updated back patch transition',tab,updates.length);
    }
    const checked=updates.length?await get():fresh;if(!updates.every(x=>equal(x.values,checked.find(y=>y.row===x.row)?.values)))throw Error('Google Sheets did not verify the update. Retry to check the saved values.');
    records=checked;
    for(const [row] of inflight){const latest=drafts.get(row),saved=records.find(x=>x.row===row)?.values;if(equal(latest,saved)){drafts.delete(row);recoveredBase.delete(row);}}
    backup();completed=true;if(current()){paint();msg.textContent='Saved and verified '+(updates.length+already.length)+' member record'+(updates.length+already.length===1?'':'s')+'.';}
   }catch(err){saveError=err.message;backup();if(current())msg.textContent='Autosave failed. Your pending changes have been retained.';}
   finally{inflight.clear();saving=false;if(current()){state();if(completed&&drafts.size)scheduleAutosave();}else if(!drafts.size)window.removeEventListener('beforeunload',pendingWarning);}
  }
  q('[data-bp-save]').onclick=()=>scheduleAutosave();
  paint();if(drafts.size&&!saveError)scheduleAutosave();
 }

 async function customView(name){const seq=++customSeq,target=document.getElementById('membershipContent'),status=document.getElementById('membershipStatus');document.getElementById('membershipAnnualControls')?.remove();currentMembershipSheet=name;status.textContent='Loading membership records…';target.innerHTML='<p role="status">Loading…</p>';render();
  try{if(!accessToken)throw Error('Sign in with your authorized club Google account.');
   if(name==='Back Patch Transition'){await renderBackPatchTransition(target,status,seq);return;}
   if(name==='Election Participation Report'){
    const [corrections,receipts,rows,ballots]=await Promise.all([getSheetValues("'Election 2027 Participation Report'!N1:U1000",MEMBERSHIP_SPREADSHEET_ID,'FORMATTED_VALUE',false).catch(()=>[]),getSheetValues("'Election 2027 Participation Report'!I1:L1000",MEMBERSHIP_SPREADSHEET_ID,'FORMATTED_VALUE',false).catch(()=>[]),getSheetValues("'Election 2027 Participation Report'!A1:G1000",MEMBERSHIP_SPREADSHEET_ID,'FORMATTED_VALUE',false),getSheetValues("'Election 2027 Ballots'!A:A",MEMBERSHIP_SPREADSHEET_ID,'FORMATTED_VALUE',false)]);
    if(seq!==customSeq||currentMembershipSheet!==name)return;
    if(!rows[6]||rows[6][0]!=='Member')throw Error('Election report is unavailable.');
    const {totals,members,message}=await reconcileElectionReport(rows.slice(7).filter(row=>row[0]),ballots);
    if(seq!==customSeq||currentMembershipSheet!==name)return;
    const submittedAtColumn=rows[6].findIndex(heading=>/^(date\s*(?:&|and)\s*time|timestamp|submitted at|voted at)$/i.test(String(heading).trim()));
    const receiptTimes = new Map(receipts.slice(1).filter(row=>row[0]&&row[3]).map(row=>[row[3],row[0]+' ET']));
    const reportTime = row => receiptTimes.get(row[0]) ||
     (row[1]==='Voted' ? String(row[submittedAtColumn] ?? '').trim() : '');
    const timestamp = row => {
     const value = reportTime(row);
     // The report stores local Eastern times. Compare the displayed wall-clock values.
     const parsed = Date.parse(value.replace(/\s+(?:ET|EST|EDT)$/i,' UTC'));
     return Number.isFinite(parsed) ? parsed : -1;
    };
    const appliedCorrections = new Set();
    for (const [id,member,,keep,remove,add,approval] of corrections.slice(1)) {
      if (!id || appliedCorrections.has(id) || !approval?.startsWith('Todd Humphrey approved in chat') ||
          !keep || !remove || !add || new Set([keep,remove,add]).size!==3) continue;
      const matching=members.filter(row=>row[0]===member && row[1]==='Voted' &&
        row.slice(3,5).includes(keep) && row.slice(3,5).includes(remove));
      if(matching.length!==1) continue;
      const row=matching[0];
      row[row[3]===remove?3:4]=add;
      appliedCorrections.add(id);
    }
    members.sort((a,b)=>timestamp(b)-timestamp(a)||String(a[0]).localeCompare(String(b[0])));
    const voted = row => row[1] === 'Voted';
    const receiptRecorded = row => receiptTimes.has(row[0]);
    const completed = row => voted(row) || receiptRecorded(row);
    const notVoted = row => row[1] === 'Not voted' && !receiptRecorded(row);
    const hasSelections = count => row => voted(row) && Number(row[2]) === count;
    const eligibleCount = Number(totals[0] ?? members.length);
    const votedCount = Number(totals[1] ?? members.filter(voted).length);
    const turnoutRate = eligibleCount > 0 ? votedCount / eligibleCount : null;
    const turnout = turnoutRate === null ? '—' : (100 * turnoutRate).toFixed(1) + '%';
    const turnoutColor = turnoutRate === null ? 'blue' : turnoutRate >= 1 ? 'forest'
     : turnoutRate >= 0.85 ? 'green' : turnoutRate >= 0.65 ? 'gold'
     : turnoutRate >= 0.35 ? 'yellow' : 'red';
    const summaries = [
     ['Eligible members', totals[0], 'blue', () => true],
     ['Voted', totals[1], 'green', completed, 'Voted · includes named receipt entries awaiting a signed match'],
     ['Not voted', totals[2], 'red', notVoted],
     ['One selection', totals[3], 'purple', hasSelections(1)],
     ['Two selections', totals[4], 'teal', hasSelections(2)],
     ['Needs review', totals[5], 'red', row => voted(row) && !hasSelections(1)(row) && !hasSelections(2)(row)],
     ['Turnout', turnout, turnoutColor, voted, votedCount + ' of ' + eligibleCount + ' eligible members voted']
    ];
    const summaryStyles = '<style>#membershipStatus:empty{display:none!important}.election-summary-card{position:relative;flex:1;min-width:125px}.election-summary-card button{width:100%;height:100%;padding:16px;border:1px solid var(--summary-border);border-radius:12px;background:var(--summary-bg);color:var(--summary-text);text-align:left;cursor:pointer}.election-summary-blue{--summary-bg:#dbeafe;--summary-border:#93b9eb;--summary-text:#153a70}.election-summary-green{--summary-bg:#d8f3df;--summary-border:#8bc79a;--summary-text:#154e27}.election-summary-red{--summary-bg:#f7cccc;--summary-border:#dc8f8f;--summary-text:#6f1919}.election-summary-purple{--summary-bg:#eadcf8;--summary-border:#bd9bdf;--summary-text:#4d2770}.election-summary-teal{--summary-bg:#d2efed;--summary-border:#88c5c1;--summary-text:#164d4b}.election-summary-yellow{--summary-bg:#fff5cc;--summary-border:#ddc680;--summary-text:#604600}.election-summary-gold{--summary-bg:#f2cf5b;--summary-border:#b98c14;--summary-text:#453300}.election-summary-forest{--summary-bg:#17613a;--summary-border:#104529;--summary-text:#fff}.election-summary-card strong{display:block;font-size:2rem}.election-summary-card .election-summary-list{display:none;position:absolute;z-index:5;top:100%;left:0;width:max-content;min-width:min(365px,85vw);max-width:85vw;max-height:280px;overflow:auto;padding:12px;background:#fff;color:#17171b;border:1px solid #b8bec6;border-radius:8px;box-shadow:0 6px 20px #0002}.election-summary-card:nth-last-child(-n+2) .election-summary-list{left:auto;right:0}.election-summary-card:hover .election-summary-list,.election-summary-card:focus-within .election-summary-list{display:block}.election-summary-list ul{list-style:none;margin:8px 0 0;padding:0}.election-summary-list li{display:flex;justify-content:space-between;gap:18px;padding:5px 0;border-top:1px solid #eee;white-space:nowrap}.election-summary-list small{text-align:right;flex-shrink:0}</style>';
    const summaryCards = summaries.map(([label,value,color,includes,caption],i)=>{
     const entries = members.filter(includes).sort((a,b)=>{
      const alphabetical=String(a[0]).localeCompare(String(b[0]),'en',{sensitivity:'base'});
      return label==='Voted'||label==='Not voted'?alphabetical:timestamp(b)-timestamp(a)||alphabetical;
     }).map(row=>{
      const time = completed(row) ? (reportTime(row) || 'Time unavailable') : '';
      const detail = !voted(row) && receiptRecorded(row) ? time + ' · Receipt recorded' : time;
      return '<li><span>'+esc(row[0])+'</span><small>'+esc(detail)+'</small></li>';
     }).join('');
     const id = 'election-summary-' + i;
     return '<div class="election-summary-card election-summary-'+color+'"><button type="button" aria-describedby="'+id+'">'+esc(label)+'<strong>'+esc(value??'—')+'</strong></button><div class="election-summary-list" id="'+id+'" tabindex="0">'+esc(caption||label)+(entries?'<ul>'+entries+'</ul>':'<p>No matching members</p>')+'</div></div>';
    }).join('');
    target.innerHTML='<section class="workspace-card"><h2>2027 Election report</h2><p>'+esc(message||'Totals checked against the official ballot log.')+'</p><div style="display:flex;flex-wrap:wrap;gap:16px;margin:20px 0">'+summaryStyles+summaryCards+'</div>'+'<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;margin-bottom:16px"><label>Show <select data-election-report-filter><option value="all">All eligible members</option><option value="voted">Voted or receipt recorded</option><option value="not-voted">Not voted</option><option value="one">One selection</option><option value="two">Two selections</option></select></label><button type="button" class="membership-subtab" data-membership-sub="Election report">Refresh report</button><input type="search" data-election-report-search aria-label="Search member name" placeholder="Search member name" style="width:180px;max-width:100%;padding:7px 9px;border:1px solid #aaa;border-radius:5px"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Date &amp; Time</th><th>Member</th><th>Voting status</th><th>Selections</th><th>Candidate Choice 1</th><th>Candidate Choice 2</th></tr></thead><tbody>'+members.map(row=>'<tr data-election-report-row data-voted="'+(row[1]==='Voted'?'true':receiptRecorded(row)?'receipt':notVoted(row)?'false':'unverified')+'" data-count="'+esc(row[2])+'">'+'<td>'+esc(reportTime(row)||'—')+'</td>'+Array.from({length:5},(_,i)=>'<td>'+esc(receiptTimes.has(row[0])&&row[1]!=='Voted'&&i===1?'Receipt recorded':receiptTimes.has(row[0])&&row[1]!=='Voted'&&i===2?'—':row[i]||(i===2?'0':'—'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div></section>';
    status.textContent='';
   }else if(name==='Membership Anniversaries'){const rows=await getSheetValues("'Anniversaries_"+membershipYear+"'!A1:N2000",MEMBERSHIP_SPREADSHEET_ID);if(seq!==customSeq||currentMembershipSheet!==name)return;const heads=rows[0]||[],c=h=>heads.indexOf(h);if(['First Name','Last Name','Anniversary Month','Anniversary Day','Years of Service'].some(h=>c(h)<0))throw Error('Anniversary headings need review.');const members=rows.slice(1).filter(r=>String(r[c('Status')]).toLowerCase()==='active');target.innerHTML='<section class="workspace-card"><h2>Service anniversaries</h2>'+yearControls()+'<div class="table-wrap"><table class="data-table"><thead><tr><th>Member</th><th>Start date</th><th>Anniversary</th><th>Years of service</th></tr></thead><tbody>'+members.map(r=>'<tr><td>'+esc(r[c('First Name')]+' '+r[c('Last Name')])+'</td><td>'+esc(r[c('Start Date')])+'</td><td>'+esc(r[c('Anniversary Month')]+'/'+r[c('Anniversary Day')])+'</td><td>'+esc(r[c('Years of Service')])+'</td></tr>').join('')+'</tbody></table></div></section>';status.textContent=membershipYear+' · '+members.length+' active-member anniversaries';
   }else{const rawName=membershipYear==='2027'?'Vetting_Raw_2027':'Vetting_Raw',result=await getSheetRanges(["'"+membershipYear+"'!A1:AK2000","'"+rawName+"'!A1:BD2000"],MEMBERSHIP_SPREADSHEET_ID);if(seq!==customSeq||currentMembershipSheet!==name)return;const roster=result[0],submissions=result[1],h=roster[0]||[],col=n=>h.indexOf(n),vh=submissions[0]||[],ve=vh.findIndex(v=>String(v).trim().toLowerCase()==='email');if(['Status','First Name','Last Name','Email','Waiver'].some(n=>col(n)<0)||ve<0)throw Error('Onboarding source headings need review.');const emails=new Set(submissions.slice(1).map(r=>String(r[ve]||'').trim().toLowerCase())),members=roster.slice(1).filter(r=>['active','prospect','pending'].includes(String(r[col('Status')]).toLowerCase()));target.innerHTML='<section class="workspace-card"><h2>Onboarding & waivers</h2><p>Waiver status comes from the selected roster. A vetting submission is evidence of receipt, not a decision or approval. Matching exceptions remain available in Administration.</p>'+yearControls()+'<label class="membership-category">Find member<input data-membership-onboarding-search type="search" placeholder="Name or email"></label><div class="table-wrap"><table class="data-table"><thead><tr><th>Member</th><th>Membership status</th><th>Roster waiver status</th><th>Vetting submission</th></tr></thead><tbody>'+members.map(r=>{const name=r[col('First Name')]+' '+r[col('Last Name')],email=String(r[col('Email')]||'').trim().toLowerCase();return '<tr data-onboarding-search="'+esc((name+' '+email).toLowerCase())+'"><td>'+esc(name)+'<small>'+esc(email)+'</small></td><td>'+esc(r[col('Status')])+'</td><td>'+esc(r[col('Waiver')]||'Not recorded')+'</td><td>'+(emails.has(email)?'Received':'Not found for this email')+'</td></tr>';}).join('')+'</tbody></table></div><button type="button" class="membership-tab" data-membership-area="Training">View training progress</button></section>';status.textContent=membershipYear+' · '+members.length+' active, prospect and pending members';}
  }catch(error){if(seq===customSeq){target.innerHTML='<p role="alert">'+esc(error.message)+'</p>';status.textContent='Membership records could not be loaded.';}}
 }
 function mountAdmin(){const grid=document.querySelector('#adminWorkspace .admin-grid');if(!grid||document.getElementById('membershipDataTools'))return;const panel=document.createElement('section');panel.id='membershipDataTools';panel.className='admin-card membership-admin-tools';panel.innerHTML='<h2>Membership data & access tools</h2><div class="admin-card-body"><p>Membership uses one shared navigation layout across devices. Personal filters and selected years remain local. Source records and access permissions are unchanged.</p><label class="membership-category">Source log<select data-membership-raw>'+raw.map((n,i)=>'<option value="'+esc(n)+'">'+esc(rawNames[i])+'</option>').join('')+'</select></label><button type="button" class="membership-tab" data-membership-open-raw>Open read-only source</button><button type="button" class="membership-tab" data-membership-accounts>Club account register</button><details><summary>Membership layout and source map</summary><p>Overview: dashboard and shortcuts to Training and Leadership. Members: roster, onboarding, recognition, Future Shakers. Renewals & dues: renewal outcomes and payment records. Attendance: year-based records, summary, dashboard and legacy 2025. Training: progress, invitations, and history. Reports: membership growth, election report, and shortcuts to Training and Leadership. Club Records: Leadership & Elections (existing protected leadership records).</p><p>Raw vetting, waiver matching and anniversary delivery logs stay here. Prior roster years stay in the existing year selectors. The previous per-browser pinned/hidden tab settings are no longer used.</p></details><p id="membershipAdminStatus" role="status"></p><div id="membershipAdminData"></div></div>';grid.prepend(panel);}
 async function openRaw(){const seq=++busyAdmin,select=document.querySelector('[data-membership-raw]'),name=select.value,config=membershipSheetConfig[name],target=document.getElementById('membershipAdminData'),status=document.getElementById('membershipAdminStatus');if(!raw.includes(name)||!config||!accessToken)return;status.textContent='Loading protected source…';try{const rows=await getSheetValues(config.range,MEMBERSHIP_SPREADSHEET_ID);if(seq!==busyAdmin)return;renderDataTable('membershipAdminData','membershipAdminStatus',rows,0,config.columns,null);target.insertAdjacentHTML('afterbegin','<h3>'+esc(rawNames[raw.indexOf(name)])+'</h3><p>Read-only system source · '+esc(name)+'</p>');}catch(e){status.textContent=e.message;}}
 loadMembershipSheet=async function(name,force=false){if(raw.includes(name)){showModule('admin');mountAdmin();document.querySelector('[data-membership-raw]').value=name;return openRaw();}if(name==='Membership Onboarding'||name==='Membership Anniversaries'||name==='Election Participation Report'||name==='Back Patch Transition')return customView(name);customSeq++;const result=await originalLoad(name,force);render();return result;};
 applyMembershipPreferences=render;
 showModule=function(key){const result=originalShow(key);if(key==='admin')mountAdmin();if(key==='membership')render();return result;};
 document.addEventListener('click',event=>{const quick=event.target.closest('[data-membership-take-attendance]');if(quick){event.preventDefault();takeAttendance(quick);return;}const a=event.target.closest('[data-membership-area]'),s=event.target.closest('[data-membership-sub]');if(a){event.preventDefault();openArea(a.dataset.membershipArea);}else if(s){event.preventDefault();openSub(s.dataset.membershipSub);}else if(event.target.closest('[data-membership-open-raw]'))openRaw();else if(event.target.closest('[data-membership-accounts]')){if(window.renderClubAccountRegister)window.renderClubAccountRegister({host:document.getElementById('membershipAdminData'),onBack:()=>{document.getElementById('membershipAdminData').replaceChildren();}});}});
 function filterElectionReport(control){
  const report=control.closest('.workspace-card');
  const filter=report.querySelector('[data-election-report-filter]').value;
  const terms=report.querySelector('[data-election-report-search]').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  report.querySelectorAll('[data-election-report-row]').forEach(row=>{
   const matchesStatus=filter==='all'||filter==='voted'&&['true','receipt'].includes(row.dataset.voted)||filter==='not-voted'&&row.dataset.voted==='false'||filter==='one'&&row.dataset.count==='1'||filter==='two'&&row.dataset.count==='2';
   const name=row.cells[1].textContent.toLowerCase();
   row.hidden=!(matchesStatus&&terms.every(term=>name.includes(term)));
  });
 }
 document.addEventListener('input',event=>{if(event.target.matches('[data-election-report-search]'))filterElectionReport(event.target);});
 document.addEventListener('change',event=>{if(event.target.matches('[data-election-report-filter]')){filterElectionReport(event.target);return;}if(event.target.matches('[data-membership-recognition]'))loadMembershipSheet(event.target.value);else if(event.target.matches('[data-membership-renewal-year]'))loadMembershipSheet(event.target.value==='2027'?'2026 - Non Renewal':'2025 - Non Renewal');else if(event.target.matches('[data-membership-custom-year]')){membershipYear=event.target.value;customView(currentMembershipSheet);}});
 document.addEventListener('input',event=>{if(event.target.matches('[data-membership-onboarding-search]'))document.querySelectorAll('[data-onboarding-search]').forEach(r=>r.hidden=!r.dataset.onboardingSearch.includes(event.target.value.toLowerCase()));});
 let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const bar=document.querySelector('#membershipWorkspace .membership-tabs');if(bar&&!bar.dataset.sharedLayout)render();if(document.getElementById('adminWorkspace')?.classList.contains('active'))mountAdmin();});}).observe(document.getElementById('detail'),{childList:true,subtree:true});
 // Refresh the open report when returning to the portal. Other membership views retain their state.
 document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='visible' && currentMembershipSheet==='Election Participation Report' &&
     document.querySelector('#membershipWorkspace.active [data-election-report-filter]')) customView(currentMembershipSheet);
 });
 render();mountAdmin();window.BSSCMembershipNavigation={classify,areas,raw,openArea,openLeadership,reconcileElectionReport};
})();

/* Administration uses the existing owner and Google session, not a second portal. */
import('./admin-workspace.mjs?v=20261225-admin1').then(m=>m.installAdminWorkspace({
 isOwner:()=>window.BSSCOneRoadAllowed===true&&document.getElementById('authGate')?.classList.contains('hidden'),
 getToken:()=>accessToken,
 getCurrentModule:()=>moduleLoadingKey,
 openModule:key=>showModule(key)
})).catch(e=>console.warn('Administration workspace failed to initialize:',e?.message));
