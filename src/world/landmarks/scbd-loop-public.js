import { tubeBetween } from '../arch/tectonic-kernel.js';

// See docs/research/scbd-loop.md. Station lengths, sections and finishes
// inferred. No new transit route or signals. Never paint an extra zebra.
export function putScbdLoopEdges(ctx, fid, mats, inBld, reservations) {
  const { scbdLoop, roadIntel, LMK, LK } = ctx;
  if (!scbdLoop || !roadIntel || !ctx.WORLD_ANCHORS?.crosswalks) return;
  const { frame, box, quad, tris } = LK;
  const { steel, dark, stone, cream, blue, red, yellow, white } = mats;
  const put = (mat,g) => LMK.put(mat,g,fid);
  const tube = (mat,a,b,r) => put(mat,tubeBetween(a,b,r,6));
  const entries = new Map();
  // Do not decorate a crossing rejected by the final native clipper.
  for (const [line,row] of scbdLoop.added) {
    const x=(line[0]+line[2])*.25, z=(line[1]+line[3])*.25;
    if (!ctx.WORLD_ANCHORS.crosswalks.some(c=>c.kind==='osm' &&
      Math.hypot(c.mid[0]-x,c.mid[1]-z)<.4)) continue;
    entries.set(row.id,row);
  }
  const blocked = (x,z) => inBld(x,z,.38) ||
    roadIntel.minGroundEdgeClearance(x,z,{driveOnly:true,maxDist:5})<.09;
  const local = (rd,s) => {
    const [x,z,tx,tz]=rd.pl.at(s);
    return frame(x,z,Math.atan2(tz,tx)); // u forward, v right
  };
  const keepFree = (f,u0,u1,v0,v1) => {
    const p=[f.P(u0,v0),f.P(u0,v1),f.P(u1,v0),f.P(u1,v1)];
    const xs=p.map(([x])=>x), zs=p.map(([,z])=>z);
    reservations.push([Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]);
  };
  const mark = (mat,f,x,z,x1,z1,t,y) => {
    const l=Math.hypot(x1-x,z1-z), a=(z1-z)*t/(2*l), b=(x-x1)*t/(2*l);
    put(mat,tris(quad(f.P3(x+a,z+b,y),f.P3(x-a,z-b,y),f.P3(x1-a,z1-b,y),f.P3(x1+a,z1+b,y))));
  };
  // Taper from the higher road render tier into the native sidewalk. The
  // refuge is one continuous landing between the two independent kerbs.
  for (const {carriers,id} of entries.values()) for(const [rd,s] of carriers) {
    const f=local(rd,s), hw=rd.r.w/2;
    for(const sign of [-1,1]) {
      if(sign===1 && (carriers.length===2 || id==='gatot-out' || id==='gatot-in')) continue;
      const v=sign*(hw+.12), w=sign*(hw+1.95);
      if ([-1.55,1.55].some(u=>blocked(...f.P(u,w)) || blocked(...f.P(u,v)))) continue;
      const a=rd.y0+.006, b=.25;
      put(stone,tris(quad(f.P3(-1.55,v,a),f.P3(1.55,v,a),f.P3(1.55,w,b),f.P3(-1.55,w,b))));
      keepFree(f,-2.1,2.1,v,w+sign*1.4);
    }
  }
  // A shallow folded fascia over a through walk, supported from the back
  // by splayed steel knees. The BEI stop belongs to transjakarta-haltes.js.
  // Leave a bay open for it and daylight the actual IDX service entrances.
  function gallery(rd, start, end, isBus=false) {
    const panels=[], skirts=[], roofs=[], edges=[], ribs=[];
    const count=Math.ceil((end-start)/1.85), hw=rd.r.w/2;
    const rise=isBus?3.03:3.78, near=-hw-.42, far=-hw-3.55;
    const close=row=>{
      skirts.push(...quad(row[0],row[1],row[8],row[7]));
      edges.push(...quad(row[2],row[3],row[5],row[4]),row[4],row[6],row[5]);
    };
    let last,run=0;
    for (let i=0;i<=count;i++) {
      const f=local(rd,start+(end-start)*i/count);
      const P=(v,y)=>f.P3(0,v,y);
      const row=[P(near,.286),P(far,.286),P(near,rise),P(far,rise+.05),
        P(near,rise+.13),P(far,rise+.18),P((near+far)/2,rise+.28),P(near,.12),P(far,.12)];
      if ([near,far].some(v=>blocked(...f.P(0,v)))) {
        if(last && run)close(last);
        last=null;run=0;continue;
      }
      if (last) {
        const join=(a,b)=>quad(last[a],row[a],row[b],last[b]);
        if (!run++) close(last);
        panels.push(...join(0,1));
        skirts.push(...join(0,7),...join(1,8));
        roofs.push(...join(4,6),...join(6,5));
        edges.push(...join(2,4),...join(3,5));
        if (run===1 || i===count || run%4===0) {
          const u=i===count?-.24:0;
          const foot=f.P3(u,far+.32,.14),knee=f.P3(u,far+.32,rise-1.02);
          tube(dark,foot,knee,.11);
          tube(dark,knee,f.P3(u,near-.24,rise+.05),.084);
          tube(dark,knee,f.P3(u,far+.19,rise+.08),.08);
          tube(steel,f.P3(u,far,rise+.05),f.P3(u,near,rise),.073);
          ribs.push(...quad(f.P3(u-.034,near,rise+.15),f.P3(u+.034,near,rise+.15),
            f.P3(u+.034,(near+far)/2,rise+.30),f.P3(u-.034,(near+far)/2,rise+.30)));
        }
      }
      last=row;
    }
    if(!panels.length)return;
    if(last && run)close(last);
    put(stone,tris(skirts,true));
    put(stone,tris(panels)); put(isBus?blue:cream,tris(roofs,true));
    put(isBus?blue:steel,tris(edges,true));
    if(ribs.length)put(steel,tris(ribs));
    if(isBus) {
      const f=local(rd,(start+end)/2);
      for(const u of [-3.65,1.62]) {
        put(stone,box(f,u,far+.76,.27,2.12,.42,.56));
        put(dark,box(f,u,far+.76,.69,2.18,.10,.63));
      }
      // The outlined shuttle bay lies entirely in the western lane, not
      // the through lane. traffic.js owns the transverse stop bar.
      const y=rd.y0+.023;
      mark(white,f,-6.3,-3.72,-6.3,-1.33,.15,y);
      mark(white,f,-6.3,-1.33,6.3,-1.33,.15,y);
    }
  }
  if(entries.has('west')) {
    const rd=scbdLoop.ways.get('w650564063'), tail=scbdLoop.ways.get('w551619695');
    // Station 32 on this way is the mapped Halte BEI. Its native shelter
    // is 6.6m long; omit the old off-road BEJ duplicate and clear its bay.
    if (rd.pl.L>=40 && tail.pl.L>=36) {
      gallery(rd,6,26);
      // Daylight the pedestrian signal and landing rather than spanning
      // the seam between the two ways.
      gallery(tail,7.5,36);
      keepFree(local(rd,22),-18,23,-8,-4);
      keepFree(local(tail,9),-10,10,-8,-4);
      keepFree(local(tail,28),-10,10,-8,-4);
    }
  }
  if (entries.has('lot17')) {
    const rd=scbdLoop.ways.get('w650411429');
    const hasStop=ctx.DX?.stop?.d?.some(([x,z])=>Math.hypot(x*ctx.Qd+2047,z*ctx.Qd-5016)<18);
    if(!hasStop && rd.pl.L>=20) {
      gallery(rd,rd.pl.L-17,rd.pl.L-5,true);
      keepFree(local(rd,rd.pl.L-11),-6.5,6.5,-8,-4);
    }
  }
  if (entries.has('tulodong')) {
    const [[a,sa],[b,sb]]=entries.get('tulodong').carriers;
    const west=local(a,sa), east=local(b,sb);
    const x=(west.cx+east.cx)*.5;
    const gap=(east.cx-west.cx-a.r.w)*.5-.14;
    const centre=frame(x,5210.5,0);
    put(stone,box(centre,0,0,.16,gap*2,.30,3.1));
    // Fixed red/white end rail, not a row of traffic cones. Behind the
    // landing on the refuge; leave the 3.2m crossing itself open.
    const rail=frame(x,5215.55,Math.PI/2);
    for(const u of [-2.45,0,2.45])
      tube(red,rail.P3(u,0,.20),rail.P3(u,0,1.32),.063);
    for(let i=0;i<6;i++)tube(i%2?red:white,rail.P3(-2.45+4.9*i/6,0,1.27),
      rail.P3(-2.45+4.9*(i+1)/6,0,1.27),.061);
    keepFree(centre,-1,1,-2.2,8);
    // Approach hatching, not a rectangular slab over the refuge. End just
    // before the striped crossing; stay on the two mapped approach lanes.
    const arm=ctx.ROADS?.find(({r})=>r.id==='w759840701' && !r.y && !r.ly && !r.tn && !r.underpass && r.o===1);
    const hatch=(f,y,L)=>{
      const h=2.85;
      for(const side of [-1,1]) {
        mark(yellow,f,-L,h*side,L,h*side,.17,y);
        mark(yellow,f,L*side,-h,L*side,h,.17,y);
        mark(yellow,f,-L,h*side,0,-h*side,.17,y);
        mark(yellow,f,0,h*side,L,-h*side,.17,y);
      }
    };
    hatch(local(a,5.0),a.y0+.028,4.65);
    if(arm && arm.r.w===6.7 && arm.pl.p[0][0]===-1958 && arm.pl.p[0][1]===5214 && arm.pl.L>15) hatch(local(arm,7.4),arm.y0+.028,7.0);
  }
}

