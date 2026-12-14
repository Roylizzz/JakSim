import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoadCorridorIndex} from '../src/world/road-corridor-intel.js';
import {planGunawarmanContext as plan} from '../src/world/landmarks/gunawarman-context-plan.js';

function host(a=0,extra=[]) {
  const u=[Math.cos(a),Math.sin(a)],v=[-u[1],u[0]];
  const P=(x,z)=>[-2221+x*u[0]+z*v[0],5435+x*u[1]+z*v[1]];
  const ways=[{id:'main',c:'secondary',w:6,pts:[P(-30,15.1),P(30,15.1)]},...extra];
  return {id:'unit',fid:94,frame:{P,u,v,a},door:[0,0],walk:[0,10],
    roadIntel:createRoadCorridorIndex(ways)};
}
const zone=(bounds,...kinds)=>({bounds,kinds,y:.56});

test('missing street index, shifted walk, inverted and unsupported sites do not emit',()=>{
  const h={...host(),zones:[zone([2,5,1,4],'sign','menu')]};
  assert.equal(plan({...h,roadIntel:null}).rejected[0].reason,'no-ground-index');
  assert.equal(plan({...h,walk:[0,4]}).rejected[0].reason,'no-ground-landing');
  assert.equal(plan({...h,walk:[0,-1]}).rejected[0].reason,'invalid-frontage');
  assert.equal(plan({...h,zones:[zone([4,2,1,3],'menu')]}).rejected[0].reason,'invalid-support');
  assert.equal(plan({...h,zones:[zone([2,5,1,4],'sign')]}).rejected[0].reason,'no-tenant');
  assert.equal(plan(h).items[0].kind,'menu');
});
test('continuous diagonal door route, touching corners and shallow threshold',()=>{
  const h=host(.53);
  const zones=[
    zone([2.13,2.77,4.71,5.26],'menu'), // on diagonal
    zone([-3,-2.36,4.71,5.26],'menu'), // clear
    zone([-.75,.75,.4,1.14],'threshold'),
    zone([-.75,.75,3,3.74],'threshold'),
  ];
  const p=plan({...h,walk:[5,10],zones});
  assert.deepEqual(p.items.map(q=>q.index),[1,2]);
  assert.deepEqual(p.rejected.map(q=>q.reason),['access','not-door']);
  const touch=plan({...h,zones:[zone([.75,1.39,4,4.55],'menu')]});
  assert.equal(touch.items.length,0);
});
test('rotated apron shifts around a post, keeps walk free and claims space only once',()=>{
  for(const angle of [0,.39,Math.PI/2,2.87,-Math.PI/2]) {
    const z=zone([1.3,4.4,1,2.5],'table','menu');
    const p={...host(angle),blocked:[[2.3,3.5,.4,3]],zones:[z,z,z]};
    const out=plan(p);
    assert.deepEqual(out.items,plan(p).items);
    assert.equal(out.items.length,2);
    assert.deepEqual(out.items.map(q=>q.kind),['menu','menu']);
    assert.ok(out.items[0].u<2.3 && out.items[1].u>3.5);
  }
});
test('perpendicular mapped lane, public walk and highway veto geometry',()=>{
  const h=host(), P=h.frame.P;
  const side=host(0,[{id:'service',c:'service',w:2,pts:[P(5,0),P(5,9)]}]);
  const p=plan({...side,zones:[zone([3.4,4.05,1,1.56],'menu'),zone([2,2.65,9.6,10.16],'menu')]});
  assert.deepEqual(p.rejected.map(q=>q.reason),['public-way','public-way']);
  const highway=createRoadCorridorIndex([{id:'fast',c:'motorway',w:6,pts:[P(-30,15.1),P(30,15.1)]}]);
  assert.equal(plan({...h,roadIntel:highway}).rejected[0].reason,'no-ground-landing');
});
test('no slot at a walk-only threshold and no anonymous branded placard',()=>{
  const h=host();
  const stall=zone([2,5,2,7],'parking');
  const board=zone([-4,-1,1,3],'sign');
  assert.deepEqual(plan({...h,zones:[stall,board]}).rejected.map(q=>q.reason),['no-driveway','no-tenant']);
  const zones=[{...stall,driveway:true},board];
  const p=plan({...h,zones,label:'  SHOP  '});
  assert.deepEqual(p.items.map(q=>q.kind),['parking','sign']);
  assert.equal(p.items[1].label,'SHOP');
  const P=h.frame.P;
  const walk=createRoadCorridorIndex([{id:'path',c:'footway',w:2,pts:[P(-8,12),P(8,12)]}]);
  assert.equal(plan({...h,roadIntel:walk,zones}).rejected[0].reason,'no-driveway');
});

