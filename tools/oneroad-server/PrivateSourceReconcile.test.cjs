const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),crypto=require('node:crypto');
const ctx=vm.createContext({Date});vm.runInContext(fs.readFileSync(__dirname+'/PrivateSourceReconcile.gs','utf8'),ctx);
const diff=(a,b)=>JSON.parse(JSON.stringify(ctx.orPrivateSourceDiff_(a,b,s=>crypto.createHash('sha256').update(s).digest('hex'))));
const grid=(values,formulas=values.map(r=>r.map(()=>'')))=>({width:2,values,formulas});
test('append only, ignore trailing blanks, preserve zero and false',()=>{const p=diff(grid([['head','name'],[0,false],['','']]),grid([['head','name']]));assert.deepEqual(p.added,[2]);assert.deepEqual(p.entered,[]);assert.equal(p.sourceRows,2)});
test('formula recalculation is separate from entered changes',()=>{const p=diff(grid([['x','yes']],[['','=A1']]),grid([['x','no']],[['','=A1']]));assert.deepEqual(p.effective,[[1,2]]);assert.deepEqual(p.entered,[]);assert.notEqual(p.sourceDigest,p.backupDigest)});
test('literal change never classified formula-only',()=>{const p=diff(grid([['x','yes']]),grid([['x','no']]));assert.deepEqual(p.entered,[[1,2]]);assert.deepEqual(p.effective,[])});
test('removed and reordered rows are detected',()=>{const p=diff(grid([['b',2]]),grid([['a',1],['b',2]]));assert.deepEqual(p.removed,[2]);assert.equal(p.entered.length,2)});
test('rejects mismatched row widths',()=>assert.throws(()=>diff(grid([['x']]),grid([['x','']]))));
