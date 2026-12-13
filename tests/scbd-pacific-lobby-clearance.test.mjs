import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { initMath } from '../src/core/math.js';
import { initLandmarkToolkit } from '../src/world/landmarks/toolkit.js';
import { pacificPlaceKit } from '../src/world/landmarks/scbd-pacific-place.js';

test('Pacific Place north: handles root into the two panes, curved trims meet without sharing vertical faces',async()=>{
  const rows=JSON.parse(gunzipSync(readFileSync(new URL('../public/compiled/world-canonical.json.gz',import.meta.url))));
  const id='w1244589746',q=rows[0].q,xy=rows.find(o=>o.id===id).r[0];
  const ctx={REC:{b:[]},patch:m=>m};
  initMath(ctx);
  await initLandmarkToolkit(ctx);
  const ring=ctx.orient([Array.from({length:xy.length/2},(_,i)=>[q*xy[i*2],q*xy[i*2+1]])])[0];
  const f=ctx.LK.frame(-1958.5,4433,Math.PI+.0204);
  const layers=[],panes=[],pulls=[];
  ctx.LMK={put(mat,g){
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    if(min.y>6.3&&max.x-min.x>40)layers.push([min.y,max.y]);
    if(max.y<4.2 && (mat==='clear'||mat==='gold')){
      const p=g.attributes.position,u=[],v=[];
      for(let i=0;i<p.count;i++){
        const x=p.getX(i)-f.cx,z=p.getZ(i)-f.cz;
        u.push(x*f.u[0]+z*f.u[1]);
        v.push(x*f.v[0]+z*f.v[1]);
      }
      (mat==='gold'?pulls:panes).push({u0:Math.min(...u),u1:Math.max(...u),back:Math.min(...v),front:Math.max(...v)});
    }
    g.dispose();
  }};
  const palette=Object.fromEntries('cream metal bronze gold wood warm clear shadow green stone'.split(' ').map(m=>[m,m]));
  pacificPlaceKit(ctx,palette).lobby(id,{fid:91,ring});
  layers.sort((a,b)=>a[0]-b[0]);
  assert.equal(layers.length,3);
  for(let i=1;i<layers.length;i++)assert.ok(Math.abs(layers[i-1][1]-layers[i][0])<.001);
  assert.equal(panes.length,2);
  assert.equal(pulls.length,4);
  for(const pane of panes){
    const pair=pulls.filter(p=>p.u0>pane.u0&&p.u1<pane.u1);
    assert.equal(pair.length,2);
    for(const pull of pair) {
      assert.ok(pull.back>pane.back && pull.back<pane.front);
      assert.ok(pull.front-pane.front>.09);
    }
  }
});
