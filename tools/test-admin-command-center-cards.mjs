import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const base=process.argv[2]||new URL('../docs/management/',import.meta.url).pathname;
const source=fs.readFileSync(base+'/admin-workspace.mjs','utf8');
const navigation=fs.readFileSync(base+'/portal-navigation.js','utf8');
const compiled=source.replace(/^import .*;\n/gm,'').replace('export function installAdminWorkspace','function installAdminWorkspace');
const fixture=(authorized=true,route='')=>{
  let calls=0, module='admin',frames=[],url=new URL('https://example.test/management/'+route),opened=[];
  const ids=new Map();
  class Node {
    constructor(id=''){this.id=id;this.isConnected=true;this.children=[];this.dataset={};this.classList={contains:()=>true,add(){},remove(){},toggle(){}};if(id)ids.set(id,this)}
    set innerHTML(v){this.markup=v;if(this.id==='adminCommandCenter'){this.body=new Node('adminCenterBody');this.children=[this.body]}}
    get innerHTML(){return this.markup||''}
    set textContent(v){this.markup=v}
    get textContent(){return this.markup||''}
    setAttribute(){}
    querySelector(s){if(s==='#adminCenterBody')return this.body;if(s==='[data-firebase-analytics-section]')return firebase;if(s==='[data-groupme-analytics-section]')return groupme;return null}
    querySelectorAll(){return []}
    append(n){this.children.push(n)}
    prepend(n){this.children.unshift(n);if(n.id)ids.set(n.id,n)}
    insertBefore(n){this.append(n)}
    replaceChildren(){this.children.forEach(n=>{n.isConnected=false});this.children=[];this.markup=''}
    remove(){this.isConnected=false;if(this.id)ids.delete(this.id)}
  }
  const firebase={onclick:async()=>{opened.push('firebase');ids.get('adminCenterBody').hidden=true}};
  const groupme={onclick:async()=>{opened.push('groupme');ids.get('adminCenterBody').hidden=true}};
  const document={head:new Node(),getElementById:id=>ids.get(id),createElement:()=>new Node(),querySelectorAll:()=>[],addEventListener(){}};
  for(const id of ['adminWorkspace','sidebar','detail','authGate'])new Node(id);
  const window={addEventListener(){}};const context=vm.createContext({window,document,URL,location:{get href(){return url.href},get hash(){return url.hash}},history:{replaceState:(_,_2,u)=>{url=new URL(u)}},MutationObserver:class{observe(){}},requestAnimationFrame:f=>{frames.push(f)},setTimeout,Event,fetch:()=>{calls++;throw Error('Unexpected network request')},readPortalSession:()=>({accessToken:'test'}),classify:x=>x,activationSummary:()=>({})});
  vm.runInContext(compiled+'\ninstallAdminWorkspace({isOwner:()=>'+authorized+',getToken:()=>"test",getCurrentModule:()=>globalThis.moduleKey||"admin",openModule:()=>{throw Error("Unexpected module navigation")},getGaugeOptions:()=>({})});',context);
  const flush=()=>{for(const f of frames.splice(0))f()};
  flush();
  return {api:window.BSSCAdminWorkspace,body:()=>ids.get('adminCenterBody'),host:()=>ids.get('adminCommandCenter'),url:()=>url,calls:()=>calls,opened,flush};
};
const f=fixture();
assert.equal(f.api.currentSection(),'overview');
const html=f.body().innerHTML;
assert.equal((html.match(/class="ac-resource-card"/g)||[]).length,16);
for(const key of ['road2','road1','activation','profiles','activity','security','systems','health','integrations','leadership','club','analytics','visitors','firebase','groupme'])assert.match(html,new RegExp('class="ac-resource-card" data-admin-section="'+key+'"'));
assert.match(html,/data-ex-privacy="privacy"/);
assert.equal((html.match(/class="ac-folder"/g)||[]).length,6);
for(const name of ["OneRoad","Users","Diagnostics","Integrations","Club Administration","Analytics"])assert.ok(html.includes("<strong>"+name+"</strong>"));
assert.match(html,/class="ex-gauges"/);
assert.match(html,/Unloaded values are shown as dashes/);
await f.api.refresh();
assert.equal(f.api.currentSection(),'overview');
assert.equal(f.calls(),0);
f.api.select('road1');
assert.equal(f.api.currentSection(),'road1');
assert.match(f.body().innerHTML,/Open Version 1.0/);
assert.equal(f.url().searchParams.get('adminSection'),'road1');
await f.api.refresh();
assert.match(f.body().innerHTML,/Open Version 1.0/);
assert.equal(f.api.currentSection(),'road1');
f.api.restoreSection('overview');
assert.equal(f.api.currentSection(),'overview');
assert.equal(f.calls(),0);
f.api.select('firebase');
await new Promise(r=>setTimeout(r,20));
assert.equal(f.api.currentSection(),'firebase');
assert.deepEqual(f.opened,['firebase']);
f.api.select('groupme');
await new Promise(r=>setTimeout(r,20));
assert.deepEqual(f.opened,['firebase','groupme']);
f.api.select('overview');
assert.equal(f.api.currentSection(),'overview');
assert.equal(f.calls(),0);
const deep=fixture(true,'#administration/road1');
assert.equal(deep.api.currentSection(),'road1');
assert.match(deep.body().innerHTML,/Open Version 1.0/);
assert.equal(deep.calls(),0);
const denied=fixture(false);
assert.equal(denied.api.currentSection(),null);
assert.equal(denied.api.select('road1'),false);
assert.equal(await denied.api.refresh(),false);
assert.equal(denied.host(),undefined);
assert.equal(denied.calls(),0);
assert.match(navigation,/key==='admin'\)\{if\(!await window\.BSSCAdminWorkspace\?\.refresh\?\.\(\)\)/);
assert.match(navigation,/restoreSection\?\.\(page\|\|'overview'\)/);
assert.match(navigation,/path\[0\]==='administration'/);
console.log('PASS: six Administration folders containing 16 tools; cached dashboard render and refresh; archive route/refresh; analytics routing; deep link; owner gate; zero network requests.');
