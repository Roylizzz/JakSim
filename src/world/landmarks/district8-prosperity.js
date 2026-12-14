// District 8, Lot 28. The five-point map way describes the podium, not
// a 205 m extrusion. See docs/research/d8-prosperity.md for the evidence.
export function buildProsperity(ctx, fid, edge, height, m) {
  const { frame, box, ext, rect, hollowParapet } = ctx.LK;
  const put = (mat, geo) => ctx.LMK.put(mat, geo, fid);
  // Origin on the actual eastern entrance line; +u across the forecourt
  // toward w915043419, +v south. Don't use the ring's vertex average:
  // an extra point on the west wall biases every scaled copy westward.
  const east = frame(edge.ef.ox, edge.ef.oz, Math.atan2(edge.nz, edge.nx));
  const shaft = frame(...east.P(-23.35, 0), east.a);
  const b = (mat, ...args) => put(mat, box(shaft, ...args));
  const apron = (mat, ...args) => put(mat, box(east, ...args));
  const H = height, deck = H - 10, shoulder = H - 18;
  const sides = [-1, 1];

  // Four folded corner posts with narrow dark reveals on both returns.
  // The seam is a louvred belt, not a seven-metre void around the offices.
  const plan = (w, d, cut) => [
    [-w+cut,-d], [w-cut,-d], [w-cut,-d+cut], [w,-d+cut],
    [w,d-cut], [w-cut,d-cut], [w-cut,d], [-w+cut,d],
    [-w+cut,d-cut], [-w,d-cut], [-w,-d+cut], [-w+cut,-d+cut],
  ].map(([u,v]) => shaft.P(u,v));
  const walls = plan(19.7,27.2,4.4);
  put(m.glass, ext([walls], 19.91, 103));
  put(m.dark, ext([plan(19.43,26.93,4.4)], 103, 107));
  put(m.glass, ext([walls], 107, deck-.23));
  put(m.roof, ext([walls], deck-.23, deck));
  for (const y of [103.4,104.3,105.2,106.1])
    put(m.smoke, ext([plan(19.59,27.09,4.4)], y,y+.22));

  for (const su of sides) for (const sv of sides) {
    // The corner laps into both curtain walls but stops below the crest.
    b(m.smoke, su*16.46,sv*23.96,19.94, 5.55,shoulder-19.94,5.55);
    b(m.glass, su*17.43,sv*24.93,20, 3.96,shoulder-20.14,3.96);
    for (let y=33; y<shoulder; y+=19)
      b(m.dark,su*17.44,sv*24.94,y,4.24,.64,4.24);
  }

  // The raised central faces step down toward each corner. The roof
  // remains open between them; only the long service spine is capped.
  for (const s of sides) {
    for (const long of [false,true]) {
      const half = long ? 22.76 : 15.26, out = long ? 19.7 : 27.2;
      const count = long ? 13 : 9, pitch = 2*half / count;
      const face = (mat,u,v,y,w,h,d) => long
        ? b(mat,s*v,u,y,d,h,w) : b(mat,u,s*v,y,w,h,d);
      for(let i=0;i<count;i++) {
        const step = Math.min(i,count-1-i,3);
        const top = H - (3-step)*2.16;
        const u = (i+.5)*pitch-half;
        if (step<3 || i===3) {
          const mid = step===3 ? 0 : u, span = step===3 ? pitch*(count-6) : pitch;
          face(m.glass,mid,out-.36,deck,span,top-deck-.23,.72);
          face(m.steel,mid,out-.36,top-.23,span,.23,.92);
        }
        face(m.smoke,u-pitch/2,out+.12,20,.32,top-20,.88);
      }
      face(m.smoke,half,out+.12,20,.32,H-6.48-20,.88);
    }
    // Recessed corner coping closes the roof perimeter, not the well.
    for (const t of sides) {
      b(m.metal,s*15.02,t*24.96,deck,.52,2.36,4.48);
      b(m.metal,s*17.44,t*22.44,deck,4.52,2.36,.52);
    }
  }
  const well = rect(shaft,-7.45,7.45,-18.9,18.9);
  put(m.metal, hollowParapet(well,deck,deck+2.76,0,.49));
  b(m.roof,0,0,deck,13.92,.22,36.82);
  b(m.stone,2.73,-1.46,deck+.22,5.75,2.7,24.4);
  b(m.steel,2.73,-1.46,deck+2.92,6.02,.2,24.68);
  for (const v of [-12,-4,4,12]) {
    b(m.metal,-3.43,v,deck+.22,4.72,1.43,6.35);
    b(m.dark,-3.43,v,deck+1.65,4.29,.12,5.98);
    for (const dz of [-1.9,0,1.9]) b(m.steel,-3.43,v+dz,deck+1.77,4.41,.12,.22);
  }

  // The door kit supplies the first 5.2 m, flanking planted beds, and
  // threshold. Continue the walk to the west kerb of the filleted lane.
  const walk = [[5.2,-7.6],[10.6,-7.6],[13.52,-4.68],[13.76,4.68],[10.84,7.6],[5.2,7.6]];
  const paving = ext([walk.map(([u,v])=>east.P(u,v))],-.1,.23);
  const p = paving.attributes.position;
  for (let i=0;i<p.count;i++) if (p.getY(i)>0) {
    const u = (p.getX(i)-east.cx)*east.u[0] + (p.getZ(i)-east.cz)*east.u[1];
    p.setY(i,.23-.012*(u-5.2));
  }
  paving.computeVertexNormals();
  put(m.stone,paving);
  // Open steel/glass visor with an inset soffit. The extruded letters
  // sit on its actual outer frame rather than inside an opaque roof slab.
  apron(m.smoke,4.8,0,7.34,11.32,.17,17.92);
  apron(m.metal,4.8,0,7.16,11.28,.42,.18);
  for (const s of sides) {
    for(const u of [1.04,9.96]) apron(m.metal,u,s*6.98,.16,.35,7.05,.42);
    apron(m.metal,4.8,s*6.98,6.98,11.3,.42,.4);
    apron(m.metal,4.8,s*8.93,7.1,11.3,.49,.25);
    apron(m.light,4.8,s*6.61,7.15,11.26,.2,.11);
  }
  for (const u of [.16,2.68,5.2,7.72,10.24]) apron(m.dark,u,0,7.18,.23,.43,17.8);
  apron(m.dark,10.47,0,6.27,.42,1.32,18.15);
}
