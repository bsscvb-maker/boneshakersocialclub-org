const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../docs/member-login/usage-analytics.mjs'),'utf8');
const KEY='bssc-member-analytics-consent-v1',ID='G-NP7PPVEYVQ';
class El{
 constructor(tag,root=false){this.tag=tag;this.root=root;this.children=[];this.parentElement=null;this.style={};this.dataset={};this.attributes={};this.textContent='';}
 get isConnected(){return this.root||!!this.parentElement?.isConnected;}
 append(...children){for(const child of children){child.remove();child.parentElement=this;this.children.push(child);}}
 remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(x=>x!==this);this.parentElement=null;}}
 replaceChildren(...children){for(const child of [...this.children])child.remove();this.append(...children);}
 setAttribute(k,v){this.attributes[k]=v;}
 querySelector(s){for(const c of this.children){if(s==='[role=status]'&&c.attributes.role==='status'||s==='[data-analytics-choice="yes"]'&&c.dataset.analyticsChoice==='yes'||s==='[data-analytics-choice="no"]'&&c.dataset.analyticsChoice==='no')return c;const nested=c.querySelector(s);if(nested)return nested;}return null;}
}
function scenario(initial){
 let authorized=true,stored=initial,tick;const listeners={},body=new El('body',true),head=new El('head',true),target=new El('section',true);
 const doc={body,head,createElement:t=>new El(t),addEventListener:(k,f)=>listeners[k]=f};
 const win={addEventListener:(k,f)=>listeners[k]=f};
 const context={window:win,document:doc,localStorage:{getItem:k=>{assert.equal(k,KEY);return stored;},setItem:(k,v)=>{assert.equal(k,KEY);stored=v;}},location:{origin:'https://boneshakerssocialclub.org',pathname:'/member-login/',hash:'#private',search:'?sensitive=redacted'},Date,setInterval:fn=>{tick=fn;return 1;}};
 vm.runInNewContext(source.replace('export function activate','function activate')+'\nthis.activate=activate;',context);
 const activate=(mount=null)=>context.activate(()=>authorized,mount);
 return {win,head,body,target,activate,events:()=>Array.from(win.dataLayer||[]).filter(e=>e[0]==='event'),choice:()=>stored,storage:value=>{stored=value;listeners.storage({key:KEY});},signout:()=>{authorized=false;tick();},signin:()=>{authorized=true;},click:which=>target.querySelector('[data-analytics-choice="'+which+'"]').onclick(),status:()=>target.querySelector('[role=status]')?.textContent};
}
const fresh=scenario(null);
fresh.activate();assert.equal(fresh.head.children.length,0);assert.equal(fresh.body.children.length,0);
fresh.activate(fresh.target);assert.match(fresh.status(),/is off/);assert.equal(fresh.target.children.length,1);
fresh.click('yes');assert.equal(fresh.choice(),'yes');assert.equal(fresh.head.children.length,1);assert.equal(fresh.events().length,1);assert.equal(fresh.events()[0][2].page_location,'https://boneshakerssocialclub.org/member-login/');assert.equal(fresh.events()[0][2].page_referrer,'');
fresh.activate();assert.equal(fresh.target.children.length,0);assert.equal(fresh.body.children.length,0);assert.equal(fresh.win['ga-disable-'+ID],false);
fresh.activate(fresh.target);assert.match(fresh.status(),/allowed/);assert.equal(fresh.events().length,1);fresh.click('no');assert.equal(fresh.choice(),'no');assert.equal(fresh.win['ga-disable-'+ID],true);
fresh.activate();fresh.storage('yes');assert.equal(fresh.win['ga-disable-'+ID],false);assert.equal(fresh.body.children.length,0);
fresh.storage('no');assert.equal(fresh.win['ga-disable-'+ID],true);fresh.storage('yes');
fresh.signout();assert.equal(fresh.win['ga-disable-'+ID],true);assert.equal(fresh.target.children.length,0);fresh.activate(fresh.target);assert.equal(fresh.target.children.length,0);
fresh.signin();fresh.activate();assert.equal(fresh.events().length,2);
const existing=scenario('yes');existing.activate();assert.equal(existing.head.children.length,1);assert.equal(existing.events().length,1);assert.equal(existing.body.children.length,0);existing.activate(existing.target);assert.match(existing.status(),/allowed/);assert.equal(existing.events().length,1);
const declined=scenario('no');declined.activate();assert.equal(declined.head.children.length,0);declined.activate(declined.target);assert.match(declined.status(),/is off/);assert.equal(declined.head.children.length,0);
console.log('PASS member usage analytics: consent retained, no footer, opt-out/default off, generic payload, cross-tab opt-out and sign-out stop tracking');
