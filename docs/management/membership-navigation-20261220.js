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
  const name=x=>x.values[0]+' '+x.values[1], counts=()=>Object.fromEntries(options.map(o=>[o,records.filter(x=>x.values[6]===o).length]));
  const tone={Installed:'#176437',Issued:'#175d95','Not issued':'#9b4f13',Unconfirmed:'#595d66',Exempt:'#62646b'};
  target.innerHTML='<style>.bp-layout{display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:15px 0}.bp-stat{border:1px solid #c8cdd3;border-radius:9px;padding:11px;background:#fff;color:#16191e}.bp-stat strong{display:block;font-size:25px}.bp-bar{height:9px;background:#e1e5e9;border-radius:8px;overflow:hidden}.bp-bar span{display:block;height:100%;background:#21844a}.bp-controls{display:flex;gap:12px;flex-wrap:wrap;margin:15px 0;align-items:end}.bp-controls label{display:grid;gap:5px;min-width:145px}.bp-controls input,.bp-controls select,.bp-form input,.bp-form select,.bp-form textarea{font:inherit;padding:9px;border:1px solid #aeb6c2;border-radius:6px;background:#fff;color:#15171b;width:100%;box-sizing:border-box;min-height:44px}.bp-badge{display:inline-block;padding:5px 8px;border-radius:5px;color:#fff;font-size:13px;white-space:nowrap}.bp-form{display:grid;gap:10px}.bp-form label{display:grid;gap:4px}.bp-dialog{width:min(500px,calc(100% - 24px));max-height:90vh;overflow:auto;border:1px solid #999;border-radius:12px;background:#fff;color:#15171b;padding:20px}.bp-dialog::backdrop{background:rgba(0,0,0,.6)}.bp-dialog h3{color:#15171b}.bp-actions{display:flex;gap:10px;flex-wrap:wrap}.bp-muted{font-size:13px;color:#5d626c}@media(max-width:700px){.bp-controls label{flex:1 1 100%}.bp-stat{padding:9px}.bp-layout{grid-template-columns:repeat(2,minmax(0,1fr))}}</style><section class="workspace-card"><div class="club-toolbar"><h2>2027 Back Patch Transition</h2><button class="membership-tab" type="button" data-bp-refresh>Refresh</button><a class="membership-tab" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/'+book+'/edit#gid=2077400001">Source register</a></div><div data-bp-summary></div><div class="bp-controls"><label>Find member<input type="search" data-bp-query placeholder="Member name"></label><label>Patch status<select data-bp-filter><option value="">All statuses</option><option value="open">Outstanding</option>'+options.map(o=>'<option>'+esc(o)+'</option>').join('')+'</select></label><label>Meeting attendance<select data-bp-attendance><option value="">All attendance</option><option>Attended</option><option>Missed</option><option>No record</option></select></label></div><div class="table-wrap"><table class="data-table"><thead><tr><th>Member</th><th>Dec. 1 meeting</th><th>Patch status</th><th>Issued</th><th>Installed</th><th>Notes</th><th>Action</th></tr></thead><tbody data-bp-rows></tbody></table></div><p role="status" data-bp-message></p><dialog class="bp-dialog" data-bp-dialog><form class="bp-form"><h3 data-bp-member></h3><label>Status<select name="status">'+options.map(o=>'<option>'+esc(o)+'</option>').join('')+'</select></label><label>Briefing date<input type="date" name="briefed"></label><label>Patch issued date<input type="date" name="issued"></label><label>Patch installed date<input type="date" name="installed"></label><label>Notes<textarea name="notes" rows="3"></textarea></label><p class="bp-muted">Leave unknown dates blank. Exempt means a patch will not be issued.</p><p role="status" data-bp-save-status></p><div class="bp-actions"><button type="submit" class="membership-tab">Save update</button><button type="button" class="membership-tab" data-bp-cancel>Cancel</button></div></form></dialog></section>';
  const q=s=>target.querySelector(s), msg=q('[data-bp-message]'), dialog=q('[data-bp-dialog]'), form=dialog.querySelector('form');
  function paint(){
   const c=counts(),total=records.length,done=c.Installed+c.Exempt,pct=total?Math.round(done/total*100):0;
   q('[data-bp-summary]').innerHTML='<div class="bp-layout"><div class="bp-stat"><strong>'+total+'</strong>Project roster</div><div class="bp-stat"><strong style="color:#176437">'+c.Installed+'</strong>Installed</div><div class="bp-stat"><strong>'+c.Issued+'</strong>Issued</div><div class="bp-stat"><strong>'+c['Not issued']+'</strong>Not issued</div><div class="bp-stat"><strong>'+c.Unconfirmed+'</strong>Unconfirmed</div><div class="bp-stat"><strong>'+c.Exempt+'</strong>Exempt</div></div><div class="bp-bar" role="progressbar" aria-label="Project completion" aria-valuenow="'+pct+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+pct+'%"></span></div><p><strong>'+done+' of '+total+' accounted for · '+pct+'%</strong>'+ (done===total&&total?' — Project completed; ready for archival.':'')+'</p>';
   const term=q('[data-bp-query]').value.trim().toLowerCase(),filter=q('[data-bp-filter]').value,attendance=q('[data-bp-attendance]').value;
   const filtered=records.filter(x=>name(x).toLowerCase().includes(term)&&(!attendance||x.values[2]===attendance)&&(!filter||(filter==='open'?!['Installed','Exempt'].includes(x.values[6]):x.values[6]===filter)));
   q('[data-bp-rows]').innerHTML=filtered.map(x=>{const v=x.values;return '<tr><td>'+esc(name(x))+'</td><td>'+esc(v[2])+'</td><td><span class="bp-badge" style="background:'+ (tone[v[6]]||tone.Unconfirmed)+'">'+esc(v[6])+'</span></td><td>'+esc(v[4]||'—')+'</td><td>'+esc(v[5]||'—')+'</td><td>'+esc(v[7]||'—')+'</td><td><button type="button" class="membership-tab" data-bp-edit="'+x.row+'">Update</button></td></tr>';}).join('')||'<tr><td colspan="7">No matching members.</td></tr>';
   status.textContent='2027 roster snapshot · '+total+' active members';
  }
  q('[data-bp-query]').oninput=paint;q('[data-bp-filter]').onchange=paint;q('[data-bp-attendance]').onchange=paint;
  q('[data-bp-refresh]').onclick=()=>customView('Back Patch Transition');
  let editing=null;const saveState=q('[data-bp-save-status]');
  q('[data-bp-cancel]').onclick=()=>dialog.close();
  q('[data-bp-rows]').onclick=e=>{const b=e.target.closest('[data-bp-edit]');if(!b)return;editing=records.find(x=>x.row===Number(b.dataset.bpEdit));if(!editing)return;const v=editing.values;q('[data-bp-member]').textContent=name(editing);form.elements.status.value=v[6];form.elements.briefed.value=v[3];form.elements.issued.value=v[4];form.elements.installed.value=v[5];form.elements.notes.value=v[7];saveState.textContent='';dialog.showModal();};
  form.onsubmit=async e=>{e.preventDefault();if(!editing)return;const submit=form.querySelector('[type=submit]');submit.disabled=true;saveState.textContent='Saving…';try{
   await permitted(true);if(!current())throw Error('Reopen the transition tracker.');
   const v=editing.values, row=editing.row, r='A'+row+':I'+row, fresh=(await read(r))[0]||[];
   if(!v.every((x,i)=>x===String(fresh[i]??'')))throw Error('This record changed. Close and refresh before saving.');
   const newStatus=form.elements.status.value;if(!options.includes(newStatus))throw Error('Select a valid status.');
   const issued=form.elements.issued.value,installed=form.elements.installed.value;
   if(issued&&installed&&installed<issued)throw Error('Installation date cannot precede issue date.');
   if(installed&&newStatus!=='Installed')throw Error('Select Installed or clear the installation date.');
   if(newStatus==='Exempt'&&!form.elements.notes.value.trim())throw Error('Record the exemption reason in Notes.');
   const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
   const next=[v[0],v[1],v[2],form.elements.briefed.value,issued,installed,newStatus,form.elements.notes.value.trim(),today];
   const url='https://sheets.googleapis.com/v4/spreadsheets/'+book+'/values/'+encodeURIComponent("'"+tab+"'!"+r)+'?valueInputOption=RAW';
   await writePortalSheetRequest(url,{method:'PUT',headers:{Authorization:'Bearer '+accessToken,'Content-Type':'application/json'},body:JSON.stringify({values:[next]}),signal:AbortSignal.timeout(20000)},'Updated back patch transition',tab,1);
   const checked=(await read(r))[0]||[];if(!next.every((x,i)=>x===String(checked[i]??'')))throw Error('The saved record could not be verified. Refresh before trying again.');
   editing.values=next;dialog.close();paint();msg.textContent='Saved '+name(editing)+'.';
  }catch(err){saveState.textContent=err.message;}finally{submit.disabled=false;}};
  paint();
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
 render();mountAdmin();window.BSSCMembershipNavigation={classify,areas,raw,openArea,openLeadership,reconcileElectionReport,version:'20261220-back-patch',openBackPatch:()=>loadMembershipSheet('Back Patch Transition')};
})();
