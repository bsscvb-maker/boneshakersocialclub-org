// Read-only adapter for the existing BSSC annual Google Sheets and Spark session.
// The roster ID, read-only Google credentials, and approved UID bindings are private host config.
const norm=v=>String(v??'').trim().toLowerCase();
const str=v=>String(v??'').trim();
const yearNow=()=>new Intl.DateTimeFormat('en-US',{year:'numeric',timeZone:'America/New_York'}).format(new Date());
const cols=[['A:D',['Status','Last Name','First Name','Road Name']],['H:H',['Start Year']],['L:L',['Director Position']],['N:N',['Membership Type']],['V:V',['Email']],['Y:Y',['Test Mode']]];
const unavailable=()=>({kind:'unavailable'});
const validYear=y=>/^20\d{2}$/.test(y);
const validKey=k=>typeof k==='string'&&/^[A-Za-z0-9_-]{24,128}$/.test(k);
function testMode(v){return !['','false','no','0'].includes(norm(v));}

// Complete same-year column snapshot; no addresses, birth dates, phone numbers or amounts.
export function projectOfficialRoster(valueRanges,year,email,expected){
  if(!validYear(year)||!email||!Array.isArray(valueRanges)||valueRanges.length!==cols.length)return unavailable();
  const tables=valueRanges.map(v=>v?.values);
  if(tables.some((t,i)=>!Array.isArray(t)||!cols[i][1].every((h,j)=>str(t[0]?.[j])===h)))return unavailable();
  const matches=[];
  for(let i=1;i<tables[4].length;i++)if(norm(tables[4][i]?.[0])===norm(email))matches.push(i);
  if(matches.length!==1)return unavailable(); // missing or duplicated account is not proof of inactive status
  const i=matches[0],row=tables[0][i]||[];
  if(!str(row[1])||!str(row[2])||norm(row[1])!==norm(expected.lastName)||norm(row[2])!==norm(expected.firstName)||testMode(tables[5][i]?.[0]))return unavailable();
  const status=norm(row[0]);
  if(['inactive','suspended','expelled','removed','non-renewal','non renewal','resigned','deceased'].includes(status))return {kind:'inactive'};
  if(status!=='active')return unavailable();
  return {kind:'active',profile:{status:'Active',lastName:str(row[1]),firstName:str(row[2]),roadName:str(row[3]),memberSince:str(tables[1][i]?.[0]),currentOffice:str(tables[2][i]?.[0]),membershipType:str(tables[3][i]?.[0]),year}};
}
export function createOfficialRosterAdapter({spreadsheetId,getGoogleAccessToken,sparkSessionURL,bindings,quotaProject,fetcher=fetch,getYear=yearNow}){
  if(!/^[A-Za-z0-9_-]{20,}$/.test(spreadsheetId||'')||typeof getGoogleAccessToken!=='function'||!Array.isArray(bindings)||!bindings.length)throw Error('Private roster configuration required');
  if(quotaProject!==undefined&&!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(quotaProject))throw Error('Invalid Sheets quota project');
  const spark=new URL(sparkSessionURL);
  if(spark.origin!=='https://script.google.com'||!/^\/(?:a\/macros\/[A-Za-z0-9.-]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/.test(spark.pathname)||spark.search||spark.hash||spark.username||spark.password)throw Error('Existing Spark session endpoint required');
  const uids=new Map(),keys=new Map(),emails=new Set();
  for(const b of bindings){
    if(!b||!validKey(b.memberKey)||!str(b.uid)||!norm(b.rosterEmail).includes('@')||!str(b.firstName)||!str(b.lastName)||uids.has(b.uid)||keys.has(b.memberKey)||emails.has(norm(b.rosterEmail)))throw Error('Each pilot binding must be unique and explicitly approved');
    const copy=Object.freeze({...b});uids.set(b.uid,copy);keys.set(b.memberKey,copy);emails.add(norm(b.rosterEmail));
  }
  async function lookup(key){
    const b=keys.get(key);if(!b)return unavailable();
    if(b.revoked===true)return {kind:'inactive'};
    try{
      const year=String(getYear());if(!validYear(year))return unavailable();
      const url=new URL('https://sheets.googleapis.com/v4/spreadsheets/'+spreadsheetId+'/values:batchGet');
      cols.forEach(([range])=>url.searchParams.append('ranges',"'"+year+"'!"+range));
      url.searchParams.set('majorDimension','ROWS');url.searchParams.set('valueRenderOption','FORMATTED_VALUE');
      const token=await getGoogleAccessToken();if(typeof token!=='string'||!token)return unavailable();
      const response=await fetcher(url,{headers:{Authorization:'Bearer '+token,...(quotaProject?{'x-goog-user-project':quotaProject}:{})},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok)return unavailable();
      const result=await response.json();
      if(result.spreadsheetId!==spreadsheetId)return unavailable();
      return projectOfficialRoster(result.valueRanges,year,b.rosterEmail,b);
    }catch{return unavailable();}
  }
  async function resolveGrant(identity,idToken){
    const b=uids.get(identity.uid);
    if(!b||b.revoked===true||typeof idToken!=='string'||!idToken||identity.emailVerified!==true||norm(identity.email)!==norm(b.loginEmail||b.rosterEmail))return null;
    // Spark independently checks its existing account grant and real roster membership.
    // Only the known HTTPS Apps Script endpoint receives the token. Follow only its
    // standard read redirect to script.googleusercontent.com, with a GET and no token.
    try{
      let res=await fetcher(spark,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({operation:'session',idToken}),redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if([302,303].includes(res.status)){
        const redirect=new URL(res.headers.get('location'));
        if(redirect.origin!=='https://script.googleusercontent.com'||redirect.username||redirect.password||redirect.hash)return null;
        res=await fetcher(redirect,{method:'GET',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(8000)});
      }
      if(!res.ok)return null;
      const s=await res.json(),p=s.data?.profile;
      if(s.ok!==true||s.data?.sparkReadOnly!==true||s.data?.activationRequired===true||s.data?.testAccount===true||norm(p?.status)!=='active'||norm(p.firstName)!==norm(b.firstName)||norm(p.lastName)!==norm(b.lastName))return null;
      const current=await lookup(b.memberKey);
      if(current.kind!=='active'||String(p.year)!==current.profile.year)return null; // do not issue if portal and roster disagree on annual cutover
      return {uid:identity.uid,authorized:true,active:true,testAccount:false,memberKey:b.memberKey,walletScanner:b.walletScanner===true&&s.data.role==='admin'};
    }catch{return null;}
  }
  return {lookup,resolveGrant};
}

