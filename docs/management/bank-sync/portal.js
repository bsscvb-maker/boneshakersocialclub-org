/* BSSC bank sync UI. Only a short-lived signed-in Google token goes to the backend. */
(() => {
  const endpoint = 'https://script.google.com/macros/s/AKfycbx5xu4u1PfQnB_wtMFyh1Cu0HHgueUZRaVtBFR5m7fYmbo7NqLN8gZ_FIBuis0eY5j9/exec';
  const bar = document.createElement('div');
  bar.id = 'bankSyncActions';
  bar.innerHTML = '<div class="bank-sync-buttons"><button type="button" id="bankSyncNow">Sync</button><button type="button" id="bankFeedOpen">Chase activity</button></div><small id="bankSyncLast" role="status" aria-live="polite">Last sync: checking…</small>';
  const admin = document.getElementById('financeAdminToggle');
  admin.before(bar);
  bar.querySelector('.bank-sync-buttons').prepend(admin);
  const button = document.getElementById('bankSyncNow');
  const label = document.getElementById('bankSyncLast');
  let busy = false, lastSuccess = '';
  const style=document.createElement('style');
  style.textContent=`#bankSyncActions{display:none;margin-left:auto;text-align:right;max-width:440px}#bankSyncActions.visible{display:block}.bank-sync-buttons{display:flex;justify-content:flex-end;gap:8px}#bankSyncActions button{padding:11px 18px;border:2px solid #cf1235;background:#cf1235;color:white;border-radius:9px;font-weight:800;cursor:pointer}#bankSyncActions #bankFeedOpen{background:#181818;border-color:#555}#bankSyncActions button:disabled{opacity:.65;cursor:wait}#bankSyncLast{display:block;margin-top:7px;color:#ccc;font-size:.76rem;line-height:1.4}#bankSyncLast.error{color:#ff8e9d}.detail-head:has(#bankSyncActions.visible){flex-wrap:wrap;gap:12px}#bankSyncActions.visible~#financeAdminToggle{margin-left:0}@media(max-width:900px){body.portal-authenticated #bankSyncActions.visible~#financeAdminToggle{position:static!important}#bankSyncActions{max-width:100%;margin-left:0;text-align:left}.bank-sync-buttons{justify-content:flex-start}}`;
  document.head.append(style);
  style.textContent += '#bankSyncActions #bankSyncNow.success{background:#16783b;border-color:#219b50}#bankSyncLast.success{color:#7ee5a1}';
  style.textContent += '#bankSyncActions #financeAdminToggle{margin:0!important;position:static!important;min-height:0!important;padding:11px 18px!important;box-shadow:none}.bank-sync-buttons{flex-wrap:wrap}';
  function showTimestamp() {
    if (!lastSuccess || Number.isNaN(new Date(lastSuccess).getTime())) {button.classList.remove('success');label.classList.remove('success');label.textContent='No successful bank sync recorded';return;}
    const date=new Date(lastSuccess);
    label.textContent='LAST SYNC · '+date.toLocaleDateString('en-US',{timeZone:'America/New_York',weekday:'short',month:'long',day:'numeric',year:'numeric'})+' at '+date.toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'});
    label.classList.remove('error');
    button.classList.add('success');label.classList.add('success');
  }
  async function bankRead74(action) {
    const token=accessToken;
    if(!token||!admin.classList.contains('visible')||!['status74','feed74'].includes(action))throw Error('Bank view unavailable.');
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action,token}),redirect:'follow',cache:'no-store',signal:AbortSignal.timeout(30000)});
    if(!response.ok)throw Error('Bank service unavailable.');
    const data=await response.json();
    if(!data.ok||data.action!==action||token!==accessToken||!admin.classList.contains('visible'))throw Error('Bank session changed.');
    if(action==='status74'&&data.lastSuccess&&!Number.isFinite(Date.parse(data.lastSuccess)))throw Error('Invalid bank timestamp.');
    if(action==='feed74'&&(!Array.isArray(data.rows)||!data.rows.every(r=>Array.isArray(r)&&r.length===6&&typeof r[0]==='string'&&Number.isFinite(Date.parse(r[0]))&&typeof r[1]==='string'&&/^\d{4}$/.test(r[1])&&typeof r[2]==='string'&&Number.isFinite(r[3])&&['Posted','Pending'].includes(r[4])&&/^[A-Z]{3}$/.test(r[5]))))throw Error('Invalid bank feed.');
    return data;
  }
  async function readStatus() {
    if(!accessToken)return;
    const session=accessToken;
    try{const data=await bankRead74('status74');if(!busy){lastSuccess=data.lastSuccess||'';showTimestamp();}}
    catch(error){if(!busy&&session===accessToken){button.classList.remove('success');label.classList.remove('success');label.textContent='Last sync unavailable';label.classList.add('error');}}
  }
  function visibility(){const visible=admin.classList.contains('visible');bar.classList.toggle('visible',visible);if(visible)readStatus();}
  new MutationObserver(visibility).observe(admin,{attributes:true,attributeFilter:['class']});
  visibility();
  button.addEventListener('click',async()=>{
    if(busy)return;
    if(!accessToken){label.textContent='Sign in to the portal first.';return;}
    busy=true;button.disabled=true;button.textContent='Syncing…';button.classList.remove('success');label.classList.remove('error','success');label.textContent='Updating Chase balances and bank activity…';
    try {
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({action:'sync',token:accessToken}),redirect:'follow',signal:AbortSignal.timeout(120000)});
      if(!response.ok)throw new Error('Bank sync service could not be reached.');
      const result=await response.json();
      if(!result.ok)throw new Error(result.error||'Bank sync did not complete.');
      lastSuccess=result.lastSuccess;
      label.textContent='Chase import complete. Refreshing Finance…';
      loadedFinanceTabs.clear();
      const active=document.querySelector('[data-finance-tab].active')?.dataset.financeTab;
      if(active)await loadFinanceTab(active,true);
      showTimestamp();
      const details=document.createElement('span');details.style.display='block';details.textContent='Chase import complete. '+(result.ledgerAdded||0)+' new ledger entries; '+(result.ledgerMatched||0)+' linked. Posted entries await reconciliation review. '+(result.refreshStatus||'');label.append(details);
    }catch(error){button.classList.remove('success');label.classList.remove('success');label.textContent='Sync incomplete: '+error.message+(lastSuccess?' Last success: '+new Date(lastSuccess).toLocaleString('en-US',{timeZone:'America/New_York'}):'');label.classList.add('error');}
    finally{busy=false;button.disabled=false;button.textContent='Sync';}
  });
  document.getElementById('bankFeedOpen').addEventListener('click',async()=>{
    const dialog=document.createElement('dialog');dialog.className='bank-feed-dialog';dialog.style.cssText='width:min(1150px,94vw);max-height:88vh;background:#111;color:#fff;border:1px solid #555;border-radius:14px;padding:22px;';
    dialog.innerHTML='<div style="display:flex;justify-content:space-between;gap:20px"><h2>Chase activity</h2><button type="button" style="padding:8px 14px">Close</button></div><p>Imported bank activity. Pending items remain pending. Ledger categories and cleared flags are reviewed separately.</p><div class="bank-feed-content">Loading…</div>';
    document.body.append(dialog);dialog.querySelector('button').onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    const body=dialog.querySelector('.bank-feed-content');
    try{
      const {rows}=await bankRead74('feed74');
      const active=rows.slice().sort((a,b)=>Date.parse(b[0])-Date.parse(a[0]));
      body.innerHTML='<div style="overflow:auto;max-height:60vh"><table style="width:100%;border-collapse:collapse"><thead><tr>'+['Date','Account','Description','Amount','Status'].map(x=>'<th style="padding:10px;text-align:left;border-bottom:1px solid #555">'+x+'</th>').join('')+'</tr></thead><tbody>'+active.map(row=>'<tr>'+[row[0],'…'+row[1],row[2],row[3].toLocaleString('en-US',{style:'currency',currency:row[5]}),row[4]].map(x=>'<td style="padding:10px;border-bottom:1px solid #333">'+esc(String(x||''))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    }catch(error){body.textContent='Chase activity could not load. Try refreshing the portal.';}
  });
})();

/* Show incoming Bikes for Tykes gifts from the Finance ledger. */
(() => {
  const render = renderFinanceBft;
  renderFinanceBft = function(budget, formulas, control, transactions) {
    render(budget, formulas, control, transactions);
    const donations = transactions.slice(1).filter(row =>
      !financeIsVoided(row) && /^bikes for tykes$/i.test(String(row[6]).trim()) &&
      /^donations$/i.test(String(row[4]).trim()) && /^income$/i.test(String(row[12]).trim())
    ).sort((a,b) => (Date.parse(b[0]) || 0) - (Date.parse(a[0]) || 0));

    const section = document.createElement('section');
    section.className = 'bft-finance-section';
    section.innerHTML = '<h3>Donations Received</h3><div class="data-status" id="financeBftDonationsStatus"></div><div id="financeBftDonationsTable"></div>';
    const target = document.getElementById('financeBftTable');
    target.querySelector('#financeBftTransactionsTable').closest('section').before(section);
    const table = document.createElement('table');
    table.className = 'data-table';
    const header = table.createTHead().insertRow();
    for (const label of ['Date','Donor','Description','Amount','Bank status','Supporting document']) {
      const cell = document.createElement('th');
      cell.scope = 'col';
      cell.textContent = label;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const donation of donations) {
      const row = body.insertRow();
      const status = {yes:'Cleared','pending at chase':'Pending at Chase'}[String(donation[14]).trim().toLowerCase()] || 'Not cleared';
      for (const value of [donation[0],donation[8],donation[3],donation[9],status]) row.insertCell().textContent = value || '—';
      const evidence = row.insertCell();
      const link = String(donation[16] || '').match(/https:\/\/drive\.google\.com\/file\/d\/[\w-]+\/view\b/);
      if (link) {
        const anchor = document.createElement('a');
        anchor.href = link[0];
        anchor.target = '_blank';
        anchor.rel = 'noopener';
        anchor.textContent = 'View document';
        evidence.append(anchor);
      } else {
        evidence.textContent = '—';
      }
    }
    const container = section.querySelector('#financeBftDonationsTable');
    container.style.overflowX = 'auto';
    container.append(table);
    if (!donations.length) section.querySelector('#financeBftDonationsStatus').textContent = 'No donations recorded.';
  };
})();
