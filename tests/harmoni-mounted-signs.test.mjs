import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ACSET_FASCIA,STIE_FASCIA } from '../src/world/landmarks/harmoni-sign-outlines.js';
import { mountedHarmoniSign } from '../src/world/landmarks/harmoni-mounted-signs.js';

for(const [kind,art,width] of [['acset',ACSET_FASCIA,3.75],['campus',STIE_FASCIA,5.45]])test(kind+' uses source outlines mounted to the actual front face',()=>{
  const built=[];
  const mats=Object.fromEntries(Object.keys(art.parts).map(k=>[k,k]));
  for(const [nx,nz] of [[1,0],[0,-1],[-.96,.28]]){
    const local=[];
    const {w,h}=mountedHarmoniSign({put(mat,g,fid,m){
      assert.equal(fid,42);
      assert.ok(g.userData.keepMacro);
      assert.match(m.role,new RegExp(kind+'-installed-mark-'));
      assert.equal(mat,mats[mat]);
      const p=g.attributes.position;
      assert.ok(p.array.every(Number.isFinite));
      let lo=1e9,hi=-1e9;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)+873,z=p.getZ(i)+1534;
        const d=x*nx+z*nz;
        lo=Math.min(lo,d);hi=Math.max(hi,d);
        assert.ok(Math.abs(x*nz-z*nx)<width*.5+.001);
        assert.ok(p.getY(i)>=3.4-1e-4&&p.getY(i)<=3.4+width*art.h/art.w+.001);
      }
      assert.ok(lo<-.027&&hi>.045&&hi<.071,'Every piece embeds into a mounted fascia, never a free floating/text sprite');
      local.push(mat);g.dispose();
    }},kind,mats,{x:-873,z:-1534,y:3.4,nx,nz,width,fid:42});
    built.push(local);
    assert.equal(w,width);
    assert.equal(h,width*art.h/art.w);
  }
  assert.deepEqual(built[0],built[1]);
  if(kind==='acset'){
    assert.deepEqual(Object.keys(art.parts),['navy','gold']);
    assert.equal(art.parts.navy.length,5);
    assert.equal(art.parts.gold.length,1);
    assert.ok(art.parts.navy[0].length>0);
  }else{
    assert.equal(art.parts.border.length,1);
    assert.ok(art.parts.green.length>=14,'both lines plus crest; no corporate subtitle');
    assert.ok(art.parts.gold.length>=2&&art.parts.pale.length>=1);
  }
});

test('No mall logo on Wisma, no invented café sign and no unverified rear duplicate',()=>{
  const central=fs.readFileSync(new URL('../src/world/landmarks/harmoni-majapahit-frame.js',import.meta.url),'utf8');
  const west=fs.readFileSync(new URL('../src/world/landmarks/suryopranoto-south.js',import.meta.url),'utf8');
  const north=fs.readFileSync(new URL('../src/world/landmarks/harmoni-majapahit-east.js',import.meta.url),'utf8');
  assert.equal(central.match(/mountedHarmoniSign\(LMK,'acset'/g).length,1);
  assert.equal(west.match(/mountedHarmoniSign\(LMK,'campus'/g).length,1);
  assert.match(central,/n:'Inspiring Koffie Place'/);
  assert.doesNotMatch(central,/text\([^\n]*'INSPIRING KOFFIE/);
  assert.doesNotMatch(north,/put3DText\(|mountedHarmoniSign\(/);
});
