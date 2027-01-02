// Private Commerce selectors. The server rechecks membership and revisions on every search.
(function(){
 function mount(root,{ship=false,session,request}){
  let previous=null,seq=0;
  const form=root.querySelector('form'),value=form.elements.namedItem('selection'),kind=form.elements.namedItem('kind'),year=form.elements.namedItem('year');
  const list=root.querySelector('[data-results]'),message=root.querySelector('[role=status]'),refresh=root.querySelector('[data-index]'),go=root.querySelector('[type=submit]');
  const clear=()=>{seq++;previous=null;list.replaceChildren();message.textContent='';refresh.hidden=true;go.disabled=false;value.value='';};
  const change=()=>{if(year){const show=kind.value==='personYear';year.parentElement.hidden=!show;year.disabled=!show;value.placeholder=kind.value==='order'?'Exact order ID':show?'Full name':'Exact product name';}};
  change();kind?.addEventListener('change',()=>{clear();change()});
  async function search(rebuild=false){
   const token=session(),id=++seq,query={kind:ship?'shipment':kind.value,value:value.value.trim()};
   if(year&&!year.disabled)query.year=year.value;
   const key=JSON.stringify(query);
   const prior=previous?.session===token&&previous.key===key?previous:null;
   list.replaceChildren();refresh.hidden=true;previous=null;
   if(!token||!query.value){message.textContent=token?'Enter a search value.':'Sign in again.';return}
   go.disabled=true;message.textContent='Searching…';
   try{
    if(prior&&!rebuild&&prior.revision)query.revision=prior.revision;
    if(rebuild)query.rebuild=true;
    const result=await request(query);
    if(seq!==id)return;
    if(session()!==token){clear();return}
    if(!result?.lookup10)throw Error();
    if(result.needsIndex){refresh.hidden=!result.canRefresh;message.textContent=result.canRefresh?'Prepare the order index once before searching.':'Ask an administrator to prepare the order index.';return}
    const rows=result.unchanged&&prior&&result.revision===prior.revision?prior.rows:result.rows;
    if(!Array.isArray(rows)||!rows.every(row=>Array.isArray(row)&&row.length===6&&row.every(v=>typeof v==='string')))throw Error();
    previous={session:token,key,revision:result.revision,rows};
    message.textContent=rows.length?rows.length+(rows.length===1?' match':' matches'):'No matches.';
    const labels=ship?['Tracking','Package','Carrier','Status','Location','Delivery']:['Date','Order','Customer','Items','Total','Payment'];
    for(const row of rows){
     const card=document.createElement('dl');
     row.forEach((s,i)=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=labels[i];dd.textContent=s||'—';card.append(dt,dd)});
     list.append(card);
    }
   }catch{if(seq===id){previous=null;list.replaceChildren();message.textContent='Search unavailable. Check your access and try again.'}}
   finally{if(seq===id)go.disabled=false}
  }
  form.addEventListener('submit',e=>{e.preventDefault();void search()});
  form.addEventListener('input',()=>{seq++;message.textContent='';list.replaceChildren();refresh.hidden=true;go.disabled=false});
  refresh.onclick=()=>{if(form.reportValidity())void search(true)};
  window.addEventListener('pagehide',clear);
  return clear;
 }
 window.mountCommerceLookup=mount;
})();