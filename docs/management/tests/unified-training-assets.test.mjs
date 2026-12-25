import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root=new URL('../',import.meta.url);
const read=path=>readFileSync(new URL(path,root),'utf8');
const old='https://bsscvb-maker.github.io/bsscportal/';
const origin='https://boneshakerssocialclub.org/management/';
test('training bundles and templates use unified static assets',()=>{
  const bundles=readdirSync(new URL('training/assets/',root)).filter(n=>n.endsWith('.js'));
  assert(bundles.length>0);
  for(const path of [...bundles.map(n=>'training/assets/'+n),'training/preview.html','service/Code.gs','service/SteveAccess.gs','setup/foundations-training/service/Code.gs','setup/foundations-training/src/course.json']){
    const source=read(path);
    assert(!source.includes(old),path+' contains a legacy runtime URL');
    const assets=[...source.matchAll(/https:\/\/boneshakerssocialclub\.org\/management\/([\w./%-]+?\.(?:mp4|jpg|png|js|css|webp))(?=[?"'`\\\s)]|$)/g)];
    for(const [,asset] of assets) assert(existsSync(fileURLToPath(new URL(asset,root))),path+' missing '+asset);
  }
  assert(read('service/Code.gs').includes(origin+'training/assets/index-DcJOXbJy.js?v=unified-20261225'));
  assert(read('training/preview.html').includes('index-DcJOXbJy.js?v=unified-20261225'));
});
