// Server-side projection. Call only after the existing UID/email/roster authorization succeeds.
function memberHistoryProject_(profile, currentRoster, annualRosters, ledgers, orders, orderFinancials, itemHistory) {
  const key = v => String(v ?? '').trim().toLowerCase().replace(/\s+/g,' ');
  const text = v => String(v ?? '').trim();
  const cents = v => { const s=text(v).replace(/[$,]/g,''); return /^\d+(\.\d{1,2})?$/.test(s) ? Math.round(Number(s)*100) : null; };
  const date = v => {const m=text(v).match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s|$)/); if(!m)return null;const d= new Date(Date.UTC(+m[3],+m[1]-1,+m[2]));return d.getUTCFullYear()===+m[3]&&d.getUTCMonth()===+m[1]-1&&d.getUTCDate()===+m[2]?d.toISOString().slice(0,10):null;};
  const table = (rows, fields) => { if(!Array.isArray(rows)||!Array.isArray(rows[0])||fields.some(f=>rows[0].filter(c=>c===f).length!==1))throw Error('History schema unavailable');const h=rows[0];return rows.slice(1).filter(r=>r.some(c=>text(c))).map(r=>Object.fromEntries(fields.map(f=>[f,text(r[h.indexOf(f)])]))); };
  const roster=rows=>table(rows,['First Name','Last Name','Email','Status']).map(r=>({name:key(r['First Name']+' '+r['Last Name']),email:key(r.Email),status:key(r.Status)}));
  const email=key(profile.email), name=key(profile.firstName+' '+profile.lastName), current=roster(currentRoster);
  if(!email||!name||current.filter(r=>r.email===email).length!==1||!current.some(r=>r.email===email&&r.name===name&&r.status==='active'))throw Error('Member identity unavailable');
  const uniqueName=(rows,n,e)=>rows.filter(r=>r.name===n).length===1&&rows.some(r=>r.name===n&&r.email===e);
  const orderRows=table(orders,['Order Received','Order ID','Customer Name','Customer Email','Items Ordered','Order Total','Payment Status']);
  const fin=table(orderFinancials,['Order ID','Customer','Payment Status','Total Sale']);
  const items=table(itemHistory,['Order ID','Item Ordered','Qty','Payment Status']);
  const paid=v=>/^paid(?:\s|$)/i.test(v);
  const merchandise=[],donations=[],payments=[];const allPaid=[];
  for(const o of orderRows){
    const id=o['Order ID'], day=date(o['Order Received']), amount=cents(o['Order Total']);
    const f=fin.filter(r=>r['Order ID']===id), lines=items.filter(r=>r['Order ID']===id);
    if(!id||orderRows.filter(r=>r['Order ID']===id).length!==1||!day||amount===null||amount<=0||!paid(o['Payment Status'])||f.length!==1||!paid(f[0]['Payment Status'])||cents(f[0]['Total Sale'])!==amount||key(f[0].Customer)!==key(o['Customer Name']))continue;
    const owner=key(o['Customer Email']);if(!owner)continue;
    allPaid.push({name:key(o['Customer Name']),owner,day,amount});
    if(owner!==email)continue;
    const safeItems=lines.filter(x=>paid(x['Payment Status'])&&/^\d+$/.test(x.Qty)&&Number(x.Qty)>0&&x['Item Ordered']).map(x=>({item:x['Item Ordered'],quantity:Number(x.Qty)}));
    merchandise.push({date:day,amountCents:amount,description:'Marketplace purchase',items:safeItems});
  }
  for(const year of ['2025','2026']){
    const historical=roster(annualRosters[year]);
    const nameAuthorized=uniqueName(current,name,email)&&uniqueName(historical,name,email);
    const ledger=table(ledgers[year],['Date','Category','Subcategory','Description','Payee/Payer','Amount','Type','Activity']);
    if(!nameAuthorized)continue;
    for(const r of ledger){
      if(key(r.Type)!=='income')continue;
      const day=date(r.Date),amount=cents(r.Amount),sub=key(r.Subcategory),cat=key(r.Category);
      if(!day||!day.startsWith(year+'-')||amount===null||amount<=0)continue;
      // The finance ledger contains PayPal renewals miscoded as Bank Fees / Processing Fee.
      // Require explicit membership activity, an exact named renewal description and positive income.
      const renewal=key(r.Description).match(/^renewal (\d{4}) [–—-] (.+)$/);
      if(cat==='bank fees'&&sub==='processing fee'&&key(r.Activity)==='membership'&&key(r['Payee/Payer'])==='paypal'&&renewal&&renewal[2]===name&&Number(renewal[1])>=Number(year)&&Number(renewal[1])<=Number(year)+1){
        payments.push({date:day,amountCents:amount,description:'Renewal dues ('+renewal[1]+')'});
        continue;
      }
      if(key(r['Payee/Payer'])!==name)continue;
      if(cat==='donations'&&['individual donation','member donation','event donation','donation','pass the plate'].includes(sub))donations.push({date:day,amountCents:amount,description:sub==='event donation'?'Event donation':'Club donation'});
      const paymentLabels={'dues':'Membership dues','new member':'New member dues','renewal':'Renewal dues','prospect – partial dues':'Prospect partial dues','patched – partial dues':'Patch dues (partial)'};
      if(cat==='membership'&&Object.prototype.hasOwnProperty.call(paymentLabels,sub)){
        payments.push({date:day,amountCents:amount,description:paymentLabels[sub]});
        continue;
      }
      if(cat!=='merchandise'||!['sales','merchandise sales','patch sales','pin sales','presales'].includes(sub))continue;
      // Orders are authoritative for online purchases. Suppress potentially overlapping ledger receipts,
      // even if dates differ, rather than double-count or guess allocation of fees.
      if(allPaid.some(o=>(o.owner===email||o.name===name)&&o.day.slice(0,4)===year&&o.amount===amount))continue;
      if(allPaid.some(o=>(o.owner===email||o.name===name)&&Math.abs(Date.parse(day)-Date.parse(o.day))<=7*86400000))continue;
      merchandise.push({date:day,amountCents:amount,description:'Club merchandise purchase',items:[]});
    }
  }
  const sort=(a,b)=>b.date.localeCompare(a.date);
  return {donations:donations.sort(sort),merchandise:merchandise.sort(sort),payments:payments.sort(sort),currency:'USD',coverage:'verified-matches-only'};
}
