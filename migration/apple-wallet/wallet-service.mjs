import { DatabaseSync } from 'node:sqlite';
import { randomBytes,timingSafeEqual } from 'node:crypto';
import { chmodSync, openSync, closeSync } from 'node:fs';
import { makePass } from './wallet-pass.mjs';

const random=()=>randomBytes(32).toString('base64url');
const secret=v=>typeof v==='string' && /^[A-Za-z0-9_-]{24,128}$/.test(v);
const deviceId=v=>typeof v==='string' && /^[A-Za-z0-9_-]{16,256}$/.test(v);
const token=v=>typeof v==='string' && /^[a-fA-F0-9]{32,256}$/.test(v);
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const active=p=>String(p?.status??'').trim().toLowerCase()==='active';
const keys=['firstName','lastName','roadName','currentOffice','membershipType','memberSince','memberNumber','year','status'];
const project=p=>Object.fromEntries(keys.filter(k=>typeof p?.[k]==='string'||typeof p?.[k]==='number').map(k=>[k,p[k]]));
const response=(status,body,headers={})=>new Response(body,{status,headers:{'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',...headers}});
const json=(status,body)=>response(status,JSON.stringify(body),{'Content-Type':'application/json'});
const asJson=async req=>{const s=await req.text();if(s.length>4096)throw Error('Body too large');return JSON.parse(s);};

// A single private writer; no public database, no browser-issued credentials.
// Multi-instance deployment must use a shared transactional database instead.
export function openWalletStore(path) {
  if(path!==':memory:'){
    const fd=openSync(path,'a',0o600);closeSync(fd);chmodSync(path,0o600);
  }
  const db=new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS seq (id INTEGER PRIMARY KEY CHECK(id=1), n INTEGER NOT NULL);
    INSERT OR IGNORE INTO seq VALUES(1,0);
    CREATE TABLE IF NOT EXISTS passes (member_key TEXT PRIMARY KEY, serial TEXT UNIQUE NOT NULL, auth TEXT NOT NULL, qr TEXT UNIQUE NOT NULL, profile TEXT NOT NULL, revoked INTEGER NOT NULL, revision INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS registrations (device TEXT NOT NULL, serial TEXT NOT NULL REFERENCES passes(serial) ON DELETE CASCADE, push TEXT NOT NULL, PRIMARY KEY(device,serial));
    CREATE TABLE IF NOT EXISTS outbox (device TEXT NOT NULL, serial TEXT NOT NULL, revision INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_ms INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(device,serial), FOREIGN KEY(device,serial) REFERENCES registrations(device,serial) ON DELETE CASCADE);`);
  const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r;}catch(e){db.exec('ROLLBACK');throw e;}};
  const one=(sql,...params)=>db.prepare(sql).get(...params);
  const all=(sql,...params)=>db.prepare(sql).all(...params);
  const run=(sql,...params)=>db.prepare(sql).run(...params);
  const byMember=k=>one('SELECT * FROM passes WHERE member_key=?',k);
  const bySerial=s=>one('SELECT * FROM passes WHERE serial=?',s);
  const bump=()=>{run('UPDATE seq SET n=n+1 WHERE id=1');return one('SELECT n FROM seq WHERE id=1').n;};
  function update(key,profile,revoked=false) {
    return tx(()=>{
      const old=byMember(key);
      if(!old&&revoked)return null;
      const data=profile?JSON.stringify(project(profile)):old.profile;
      if(old&&old.profile===data&&old.revoked===Number(revoked))return old;
      const rev=bump();
      if(!old)run('INSERT INTO passes VALUES(?,?,?,?,?,?,?)',key,random(),random(),random(),data,0,rev);
      else {
        run('UPDATE passes SET profile=?,revoked=?,revision=? WHERE member_key=?',data,Number(revoked),rev,key);
        run(`INSERT INTO outbox(device,serial,revision) SELECT device,serial,? FROM registrations WHERE serial=?
          ON CONFLICT(device,serial) DO UPDATE SET revision=excluded.revision,attempts=0,next_ms=0`,rev,old.serial);
      }
      return byMember(key);
    });
  }
  return {db,byMember,bySerial,update,byQR:q=>one('SELECT * FROM passes WHERE qr=?',q),members:()=>all('SELECT member_key FROM passes').map(r=>r.member_key),
    register:(device,serial,push)=>tx(()=>{const old=one('SELECT push FROM registrations WHERE device=? AND serial=?',device,serial);run('INSERT INTO registrations VALUES(?,?,?) ON CONFLICT(device,serial) DO UPDATE SET push=excluded.push',device,serial,push);return !old;}),
    unregister:(d,s)=>run('DELETE FROM registrations WHERE device=? AND serial=?',d,s),
    updates:(device,since)=>all('SELECT p.serial,p.revision FROM registrations r JOIN passes p ON p.serial=r.serial WHERE r.device=? AND p.revision>? ORDER BY p.revision',device,since),
    pending:now=>all('SELECT o.*,r.push FROM outbox o JOIN registrations r USING(device,serial) WHERE o.next_ms<=? ORDER BY o.revision LIMIT 100',now),
    delivered:j=>run('DELETE FROM outbox WHERE device=? AND serial=? AND revision=?',j.device,j.serial,j.revision),
    retry:(j,now)=>run('UPDATE outbox SET attempts=attempts+1,next_ms=? WHERE device=? AND serial=? AND revision=?',now+Math.min(3600000,1000*2**Math.min(j.attempts+1,12)),j.device,j.serial,j.revision),
    invalid:j=>run('DELETE FROM registrations WHERE device=? AND push=?',j.device,j.push),
    close:()=>db.close()};
}

// Adapters must perform trusted server-side roster and Firebase authorization.
// lookup(key) returns {kind:'active',profile}, {kind:'inactive'}, or {kind:'unavailable'}.
// Never convert timeouts, partial imports, or missing rows into inactive status.
export function createWalletService({store, config, authorizeMember, authorizeScanner, lookup, sign, push, enabled=false}) {
  if(!store||!config||typeof lookup!=='function'||typeof sign!=='function'||typeof authorizeMember!=='function'||typeof authorizeScanner!=='function')throw Error('Private adapters required');
  const base=new URL(config.webServiceURL);
  if(base.protocol!=='https:'||base.username||base.password||base.search||base.hash)throw Error('HTTPS service URL required');
  const prefix=base.pathname.replace(/\/$/,'');
  const type=config.passTypeIdentifier;
  let refreshing=false,draining=false;
  const inFlight=new Map();
  const passAuth=(req,serial)=>{const p=store.bySerial(serial);return p&&same(req.headers.get('Authorization'),'ApplePass '+p.auth)?p:null;};
  async function current(key){try{const r=await lookup(key);if(r?.kind==='active'&&active(r.profile))return {kind:'active',profile:project(r.profile)};if(r?.kind==='inactive')return r;}catch{}return {kind:'unavailable'};}
  async function syncOne(key){
    const earlier=inFlight.get(key)||Promise.resolve();
    const work=earlier.catch(()=>{}).then(()=>syncFresh(key));
    inFlight.set(key,work);
    try{return await work;}finally{if(inFlight.get(key)===work)inFlight.delete(key);}
  }
  async function syncFresh(key){
    const state=await current(key);
    if(state.kind==='active'){
      // Validate projection before mutating the ledger.
      makePass({profile:state.profile,serial:random(),passTypeIdentifier:type,teamIdentifier:config.teamIdentifier});
      return {kind:state.kind,pass:store.update(key,state.profile)};
    }
    if(state.kind==='inactive')return {kind:state.kind,pass:store.update(key,null,true)};
    return state;
  }
  function render(p){
    const profile=JSON.parse(p.profile);
    const pass=makePass({profile:{...profile,status:'Active'},serial:p.serial,passTypeIdentifier:type,teamIdentifier:config.teamIdentifier,webServiceURL:base.toString(),authenticationToken:p.auth,...(!p.revoked?{verificationToken:p.qr}:{})});
    if(p.revoked){pass.voided=true;pass.generic.headerFields[0].value='INACTIVE';pass.backgroundColor='rgb(45,45,45)';}
    return pass;
  }
  async function packagePass(p){let bytes;try{bytes=await sign(render(p));}catch{return response(503,'Wallet signing unavailable');}return response(200,bytes,{'Content-Type':'application/vnd.apple.pkpass','Content-Disposition':'attachment; filename="BSSC-Membership.pkpass"'});}
  async function handle(req){
    if(enabled!==true)return response(503,'Wallet issuance is not available');
    try{
      const url=new URL(req.url);
      if(!url.pathname.startsWith(prefix+'/'))return response(404);
      const parts=url.pathname.slice(prefix.length+1).split('/').map(decodeURIComponent);
      const method=req.method;
      if(parts.join('/')==='member/issue'&&method==='POST'){
        const identity=await authorizeMember(req);
        if(!identity||identity.testAccount||typeof identity.memberKey!=='string'||!identity.memberKey)return response(403);
        const result=await syncOne(identity.memberKey);
        if(result.kind==='unavailable')return response(503);
        if(result.kind!=='active')return response(403);
        return await packagePass(result.pass);
      }
      if(parts.join('/')==='member/verify'&&method==='POST'){
        if(!await authorizeScanner(req))return response(403);
        const q=(await asJson(req))?.token;
        if(!secret(q))return json(400,{valid:false});
        const p=store.byQR(q);
        if(!p)return json(404,{valid:false,status:'unknown'});
        const state=await syncOne(p.member_key);
        if(state.kind==='unavailable')return json(503,{valid:false,status:'unverified'});
        if(state.kind==='inactive')return json(200,{valid:false,status:'inactive'});
        const fresh=JSON.parse(state.pass.profile);
        return json(200,{valid:true,status:'active',name:[fresh.firstName,fresh.lastName].filter(Boolean).join(' '),year:fresh.year});
      }
      if(parts[0]==='v1'&&parts[1]==='devices'&&parts[3]==='registrations'&&parts[4]===type&&deviceId(parts[2])){
        const device=parts[2];
        if(parts.length===6&&['POST','DELETE'].includes(method)){
          const p=passAuth(req,parts[5]);if(!p)return response(401);
          if(method==='DELETE'){store.unregister(device,p.serial);return response(200);}
          const {pushToken}=await asJson(req);
          if(!token(pushToken))return response(400);
          return response(store.register(device,p.serial,pushToken)?201:200);
        }
        if(parts.length===5&&method==='GET'){
          const raw=url.searchParams.get('passesUpdatedSince')??'0';
          if(!/^\d{1,15}$/.test(raw))return response(400);
          const rows=store.updates(device,Number(raw));
          return rows.length?json(200,{serialNumbers:rows.map(r=>r.serial),lastUpdated:String(rows.at(-1).revision)}):response(204);
        }
      }
      if(parts.length===4&&parts[0]==='v1'&&parts[1]==='passes'&&parts[2]===type&&method==='GET'){
        const p=passAuth(req,parts[3]);if(!p)return response(401);
        const state=await syncOne(p.member_key);
        if(state.kind==='unavailable')return response(503);
        return await packagePass(state.pass);
      }
      if(parts.join('/')==='v1/log'&&method==='POST'){await asJson(req);return response(200);} // discard untrusted device logs; never persist tokens/PII
      return response(404);
    }catch{return response(400,'Unable to process request');}
  }
  async function refresh(){
    if(enabled!==true||refreshing)return {skipped:true};
    refreshing=true;let refreshed=0,unavailable=0;
    try{for(const key of store.members()){try{const r=await syncOne(key);if(r.kind==='unavailable')unavailable++;else refreshed++;}catch{unavailable++;}}return {refreshed,unavailable};}finally{refreshing=false;}
  }
  async function drain(now=Date.now()){
    if(enabled!==true||draining||typeof push!=='function')return {skipped:true};
    draining=true;let sent=0,retried=0,invalid=0;
    try{for(const job of store.pending(now)){
      let result;try{result=await push({pushToken:job.push,passTypeIdentifier:type});}catch{result='retry';}
      if(result==='sent'){store.delivered(job);sent++;}
      else if(result==='invalid'){store.invalid(job);invalid++;}
      else{store.retry(job,now);retried++;}
    }return {sent,retried,invalid};}finally{draining=false;}
  }
  return {handle,refresh,drain};
}
