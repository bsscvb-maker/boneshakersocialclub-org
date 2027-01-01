const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../docs');
const annual=require(path.join(root,'assets/js/annual-rollover.js'));
const data=JSON.parse(fs.readFileSync(path.join(root,'management/public-giving-totals.json'),'utf8'));
test('club year changes at midnight Eastern, not UTC',()=>{
  assert.equal(annual.year(new Date('2027-01-01T04:59:59Z')),2026);
  assert.equal(annual.year(new Date('2027-01-01T05:00:00Z')),2027);
  assert.equal(annual.dateISO(new Date('2027-01-01T05:00:00Z')),'2027-01-01');
});
test('older reports are not presented as current-year giving',()=>{
  assert.equal(annual.givingForYear(data,2026).ytd,data.ytd);
  assert.equal(annual.givingForYear(data,2027).ytd,null);
  assert.equal(annual.givingForYear(data,2027).lifetime,data.lifetime);
  assert.equal(annual.givingForYear({lifetime:500,ytd:25,year:2027},2027).ytd,25);
  assert.equal(annual.givingForYear({lifetime:500,ytd:25},2027).ytd,null);
  assert.equal(annual.givingForYear({lifetime:1,ytd:2,year:2027},2027).ytd,null);
});
test('public pages have one shared copyright and rollover asset',()=>{
  const top=fs.readdirSync(root).filter(s=>s.endsWith('.html')&&!/^google|^(admin|members)\.html$/.test(s)).map(s=>path.join(root,s));
  const forms=fs.readdirSync(path.join(root,'forms-live')).filter(s=>s.endsWith('.html')).map(s=>path.join(root,'forms-live',s));
  for(const p of [...top,...forms,path.join(root,'marketplace-preview/index.html')]){
    const source=fs.readFileSync(p,'utf8');
    assert.equal((source.match(/data-bssc-copyright/g)||[]).length,1,p+' copyright');
    assert.equal((source.match(/\/assets\/js\/annual-rollover\.js\?v=/g)||[]).length,1,p+' script');
  }
});
test('2026 campaign records are kept and new goals are not fabricated',()=>{
 const home=fs.readFileSync(path.join(root,'index.html'),'utf8');
 const bft=fs.readFileSync(path.join(root,'bikes-for-tykes.html'),'utf8');
 assert.match(home,/2026 Goal Achieved!/);assert.match(bft,/2026 Giveaway Complete/);
 assert.match(bft,/Campaign goals and dates will be posted after confirmation/);
 const leadership=fs.readFileSync(path.join(root,'leadership.html'),'utf8');
 assert.match(leadership,/Leading the Way — 2027 Board of Directors/);
 assert.doesNotMatch(leadership,/after the incoming slate and effective dates are confirmed/);
});
