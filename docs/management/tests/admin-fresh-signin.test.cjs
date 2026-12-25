const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
const head=html.match(/<style>html\.bssc-session-pending[^]*?<script>([^]*?)<\/script>/)[1];
const restore=html.slice(html.indexOf('function restoreSession() {'),html.indexOf('let lastActivityRecordedAt'));
function entry(search,valid=true){let reads=0,cleared=0,classes=[];const now=Date.now();const sandbox={URLSearchParams,location:{search},localStorage:{getItem(){reads++;return JSON.stringify({accessToken:'synthetic-only',expiresAt:valid?now+60000:now-1,lastActivity:now})},removeItem(){cleared++}},document:{documentElement:{classList:{add:n=>classes.push(n)}},getElementById:()=>({classList:{add:n=>classes.push(n)}})}};vm.createContext(sandbox);vm.runInContext(head,sandbox);const result=vm.runInContext("let accessToken='';const SESSION_KEY='test';const IDLE_TIMEOUT_MS=3600000;function clearSession(){localStorage.removeItem(SESSION_KEY)};"+restore+";({restored:restoreSession(),token:accessToken})",sandbox);return {restored:result.restored,token:result.token,reads,cleared,classes};}
test('forced admin entry neither reads cached token nor hides sign-in',()=>{assert.deepEqual(entry('?reauth=1'),{restored:false,token:'',reads:0,cleared:0,classes:[]});});
test('regular portal session resume remains unchanged',()=>{assert.equal(entry('').restored,true);assert.equal(entry('').token,'synthetic-only');assert.deepEqual(entry('').classes,['bssc-session-pending','hidden']);assert.equal(entry('',false).restored,false);});
test('forced entry requests an account selection and retains existing Google permission scopes',()=>{assert.match(html,/requestAccessToken\(\{prompt: new URLSearchParams\(location.search\).get\('reauth'\) === '1' \? 'select_account consent' : 'consent'\}\)/);assert.match(html,/entryUrl\.searchParams\.delete\('reauth'\)/);});
