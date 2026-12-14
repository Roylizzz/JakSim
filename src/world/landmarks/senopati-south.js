import { PLINTH_EMBED_Y } from '../arch/tectonic-kernel.js';
import { SENOPATI_SOUTH_CURATION as south } from './senopati-south-plan.js';

// Frontage on Belitung I, reading west to east. Points are on the north
// kerb, not centres of buildings; also used to reserve the drive openings.
// The first four make a shallow threshold, not a carport across the walk.
const belitung = [
  // host         kerb X    kerb Z  roof      wall     carport
  ['w124080218', -2174.0, 5269.9, 'dark',   'sand',   false],
  ['w124080245', -2161.8, 5275.0, 'tile',   'cream',  false],
  ['w124080253', -2149.3, 5280.3, 'clay',   'cream',  false],
  ['w124080269', -2136.3, 5285.9, 'slate',  'sand',   false],
  ['w124080209', -2126.0, 5290.2, 'tile',   'cream',  true],
  ['w124080178', -2109.4, 5298.4, 'dark',   'sand',   true],
  ['w124080182', -2104.1, 5301.0, 'slate',  'cream',  true],
  ['w124080200', -2088.3, 5308.1, 'clay',   'cream',  true],
];

export function buildSenopatiSouth(ctx, existing, m) {
  const { frame, box, edges, ext, safeInset, polyLimasan, hollowParapet, tris, quad } = ctx.LK;
  const shrubs = [];
  // Rings are CCW after ctx.orient, but start vertices differ between atlases.
  const face = e => ({ ...frame(...e.fr.P(e.l/2, 0), e.fr.a + Math.PI), width:e.l });
  const front = (ring, nx,nz) => face(edges(ring, 3)
    .filter(e => e.n[0]*nx + e.n[1]*nz > .94).sort((a,b) => b.l-a.l)[0]);

  function parcel(id, build) {
    ctx.addDet(id, ({ring, fid}) => {
      const put = (mat,g) => ctx.LMK.put(mat,g,fid);
      const part = (mat,f,...args) => put(mat,box(f,...args));
      const slab = (mat,r,lo,hi) => put(mat,ext([r],lo,hi));
      function lights(f,u,v,y,width,h) {
        // Return glazing is a face plus a bevelled frame, not seven solid
        // boxes per bay. The wall hides the back; normals point out to +v.
        const pane=(a,b,c,d,z)=>[f.P3(a,z,c),f.P3(b,z,c),f.P3(b,z,d),f.P3(a,z,d)];
        const x0=u-width/2,x1=u+width/2;
        const inner=pane(x0,x1,y,y+h,v+.043);
        const outer=pane(x0-.09,x1+.09,y-.11,y+h+.09,v+.131);
        put(m.glass,tris(quad(...inner)));
        const trim=[];
        for(let i=0;i<4;i++){
          const j=(i+1)%4;
          trim.push(...quad(outer[i],outer[j],inner[j],inner[i]));
        }
        const count=Math.ceil(width/1.6);
        for(let i=1;i<count;i++){
          const x=x0+width*i/count;
          trim.push(...quad(...pane(x-.037,x+.037,y,y+h,v+.088)));
        }
        put(m.steel,tris(trim));
      }
      function bed(f,u,v,w) {
        part(m.stone,f,u,v,PLINTH_EMBED_Y,w,.91,.86);
        part(m.soil,f,u,v,.73,w-.13,.08,.74);
        const count=Math.floor(w/.59);
        for (let i=0; i<count; i++) {
          const [x,z]=f.P(u+w*((i+.5)/count-.5),v);
          shrubs.push([x,.81,z,f.a+.32*i,.64,.63+.12*(i%3),.64,.19,.39,.14,
            i%3===0?'shrubPucuk':'shrub']);
        }
      }
      function pavilion(f,u,w,d,y,roof) {
        part(roof,f,u,(d-.55)/2,y,w,.14,d+.55);
        part(m.steel,f,u,d-.04,y-.18,w+.07,.2,.16);
        for (const side of [-1,1]) {
          const x=u+side*(w/2-.17);
          part(m.steel,f,x,d-.25,.4,.14,y-.4,.15);
          part(m.wood,f,x,(d-.55)/2,y-.17,.16,.2,d+.5);
        }
      }
      // Grounded low wall with open jambs, no fence across the access.
      function wall(f,v,a,b) {
        const w=b-a;
        if (w<.4) return;
        part(m.stone,f,(a+b)/2,v,PLINTH_EMBED_Y,w,1.06,.23);
        for (const u of [a+.09,b-.09]) part(m.concrete,f,u,v,.88,.21,.98,.26);
        for (const y of [1.05,1.31,1.57]) part(m.wood,f,(a+b)/2,v,y,w-.12,.14,.13);
      }
      build({ring, put, part, slab, lights, bed, pavilion, wall});
    });
  }

  for (const [id,x,z,roof,wallMat,drive] of belitung) {
    parcel(id, ({ring,put,part,slab,lights,bed,pavilion,wall}) => {
      const f=front(ring,-.39,.92);
      const half=f.width/2;
      const u=(x-f.cx)*f.u[0]+(z-f.cz)*f.u[1];
      const v=(x-f.cx)*f.v[0]+(z-f.cz)*f.v[1];
      const door=drive?Math.max(-half+1.8,Math.min(half-1.8,u)):u;
      const side=door>0?-1:1;
      const porch=drive?3.2:1.65;
      const top=south[id].h;
      const eave=roof==='slate'?top-.45:6.48;
      // Recess the upper face, keeping its long sides on the real party lines.
      const upper=safeInset(ring,.27).map(([px,pz])=>{
        const d=(px-f.cx)*f.v[0]+(pz-f.cz)*f.v[1];
        const back=Math.max(0,d+(drive?1.4:1.01));
        return [px-back*f.v[0],pz-back*f.v[1]];
      });
      slab(m.stone,ring,PLINTH_EMBED_Y,.58);
      slab(m[wallMat],safeInset(ring,.23),.57,3.39);
      slab(m.sand,ring,3.36,3.57);
      slab(m[wallMat],upper,3.55,eave-.14);
      const cap=safeInset(ring,.09);
      slab(m.cream,cap,eave-.17,eave);
      if (roof==='slate') {
        put(m.cream,hollowParapet(cap,eave-.03,eave+.34,0,.19));
        put(m.stone,hollowParapet(cap,eave+.33,top,0,.23));
        // Low screened service/light well on the back half; no patio on a roof.
        part(m.dark,f,0,-8,eave-.01,3.3,.23,2.25);
        for (let i=-2;i<=2;i++) part(m.steel,f,.6*i,-8,eave+.2,.17,.14,2.15);
      } else {
        put(m[roof],polyLimasan(cap,eave-.015,top-eave-.025,0,half*.79,3));
      }
      const balcony=front(upper,-.39,.92);
      const span=Math.min(half*1.32,balcony.width-1.15);
      lights(balcony,0,.01,3.69,span,2.08);
      for (const h of [3.68,4.48]) part(m.steel,f,0,-.115,h,span+.38,.09,.12);
      for (const s of [-1,0,1]) part(m.steel,f,s*(span/2+.15),-.115,3.53,.095,1.02,.12);
      for (const s of [-1,1]) {
        const a=s*(span/2+.14);
        part(m[wallMat],f,a,-.64,3.56,.2,eave-3.67,1.3);
      }
      // Ground and first-floor windows address the lane, garden and returns.
      part(m.wood,f,door,-.19,.56,1.37,2.5,.13);
      part(m.glass,f,door+side*.29,-.11,.97,.45,1.77,.06);
      lights(f,side*half*.57,-.208,1.05,half*.51,1.51);
      for (const e of edges(ring,6)) {
        if (e.n[1]>.8) continue;
        const g=face(e), bays=Math.floor(g.width/5.6);
        for (let i=0;i<bays;i++) {
          const du=g.width*((i+.5)/bays-.5);
          for(const y of [1.46,4.5]) lights(g,du,y>3?-.25:-.21,y,1.62,1.06);
        }
      }
      // Splay the last metre of each approach toward its own kerb cut.
      // Leave the drainage/footway strip to the independent street builder.
      const end=v-1.12;
      if (end<.88) {
        part(m.sand,f,door,.06,.02,2.4,.48,.66);
        part(m.wood,f,door,.065,3.14,2.59,.13,.71);
        return;
      }
      const entry=drive?u:door;
      const r=[f.P(door-porch/2,-.08), f.P(door+porch/2,-.08),
        f.P(entry+porch/2,end),f.P(entry-porch/2,end)];
      slab(m.concrete,r,PLINTH_EMBED_Y,.48);
      part(m.sand,f,door,.24,.46,porch+.12,.09,.62);
      const depth=Math.min(drive?4.85:1.08,end-.42);
      pavilion(f,door,porch+.17,depth,3.18,drive?m.dark:m.wood);
      const line=end-.48;
      wall(f,line,-half+.3,entry-porch/2-.07);
      wall(f,line,entry+porch/2+.07,half-.3);
      if (line>1.7) {
        // Keep the entire stone lip back from both ends of the splayed apron.
        const free=half-.47-Math.max(door*side,entry*side)-porch/2;
        const w=Math.min(free-.29,half-.9,3.5);
        bed(f,side*(half-.47-w/2),Math.min(2,line-.81),w);
        if (line>5) {
          const span=line-3.85;
          bed(frame(...f.P(side*(half-1),3+span/2),f.a+Math.PI/2),0,0,span);
        }
      }
    });
  }

  // The wing behind BRAUD is concave. Keep the elbow and its open court;
  // a terrace fitted to their bounding boxes would land in the service lane.
  const pairs = [
    ...existing,
    ['w538876319',south.w538876319.h],
    ['w498495092',south.w498495092.h],
  ];
  for (const [id,top] of pairs) {
    parcel(id,({ring,put,part,slab,lights,bed,pavilion,wall})=>{
      const daksa=id==='w538876319', kiosk=id==='w498495092';
      const levels=kiosk?1:2;
      const wallMat=daksa?m.cream:m.sand;
      const f=front(daksa?safeInset(ring,.36):ring,-.29,.95);
      const roofline=top-(daksa||kiosk?1.63:1.37);
      const floor=(roofline-.56)/levels;
      const body=safeInset(ring,daksa?.78:.42);
      const plinth=safeInset(ring,daksa?.62:.27);
      slab(m.stone,plinth,PLINTH_EMBED_Y,.57);
      slab(wallMat,body,.55,roofline-.09);
      for(let i=1;i<levels;i++) slab(m.concrete,plinth,.44+floor*i,.67+floor*i);
      const cap=safeInset(ring,daksa?.58:.21);
      slab(m.slate,cap,roofline-.12,roofline);
      if (daksa||kiosk) {
        put(daksa?m.clay:m.dark,polyLimasan(cap,roofline-.01,top-roofline-.03,0,kiosk?2.1:4.35,3));
      } else {
        put(m.sand,hollowParapet(plinth,roofline-.04,roofline+.49,0,.23));
        put(m.stone,hollowParapet(plinth,roofline+.48,roofline+.59,0,.26));
        // Screened service plinths along each arm, never in the concavity.
        for(const edge of edges(body,24)){
          const g=face(edge);
          if(g.v[1]<.5 && g.v[0]<.85) continue;
          part(m.steel,g,0,-3.36,roofline-.03,6.3,.17,2.91);
          for (let i=-2;i<=2;i++) {
            part(m.concrete,g,1.21*i,-3.36,roofline+.11,1.06,.93,2.48);
            part(m.dark,g,1.21*i,-3.36,roofline+1.03,.87,.12,2.19);
            part(m.slate,g,1.21*i,-3.36,roofline+1.14,.21,.23,2.34);
          }
        }
      }
      // Continuous openings on long elevations, tighter service returns.
      const entry=daksa?4:kiosk?-2.28:-10;
      for(const edge of edges(body,4.1)) {
        const g=face(edge);
        const count=Math.max(1,Math.floor(g.width/4.2));
        const pitch=(g.width-1.35)/count;
        const main=Math.hypot(g.cx-f.cx,g.cz-f.cz)<1.1;
        for(let i=0;i<count;i++) {
          const u=((i+.5)-count/2)*pitch;
          const width=pitch*(main?.77:.59);
          if(main) part(m.wood,g,u-pitch*.47,.075,.53,.17,roofline-.68,.19);
          for(let j=0;j<levels;j++) {
            if(!j && main && Math.abs(u-entry)<2.1+width/2) continue;
            lights(g,u,.018,1.33+floor*j,width,Math.min(1.92,floor-1.12));
          }
        }
      }
      lights(f,entry,-.406,.56,kiosk?2.45:3.52,2.52);
      const d=daksa?17.77:kiosk?2.37:1.13;
      const width=kiosk?2.83:4.34;
      part(m.concrete,f,entry,d/2,PLINTH_EMBED_Y,width,.63,d);
      part(m.sand,f,entry,.045,.47,width+.1,.09,1.14);
      pavilion(f,entry,width+.17,Math.min(d-.17,1.73),3.15,m.dark);
      if (daksa) {
        const extent=13;
        for(let i=0;i<3;i++) part(m.steel,f,entry,d-.62-.12*i,.474,width-.18,.023,.058);
        wall(f,d-.29,-extent,entry-width/2-.18);
        wall(f,d-.29,entry+width/2+.18,extent);
        for (const side of [-1,1]) {
          const u=entry+side*(width/2+2.44);
          bed(f,u,1.04,3.86);
          bed(f,u,d-1.22,4.52);
        }
      }
    });
  }
  if(shrubs.length) ctx.streetStreamer?.enqueueShrubs?.('senopati-south-courts',shrubs);
}

