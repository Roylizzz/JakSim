// Only repair the two known malformed relation encodings of the open school
// court; never suppress an arbitrary future OSM member or change packed indices.
function sameVertices(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i=0; i<a.length; i+=2) {
    if (!b.some((x,j) => !(j%2) && x===a[i] && b[j+1]===a[i+1])) return false;
  }
  return true;
}

export function restoreHatiSuciCourt(REC) {
  const garden = REC.a?.find(a=>a.id==='w497048610' && a.t==='pk')?.r[0];
  const pitch = REC.a?.find(a=>a.id==='w497048608' && a.t==='pi')?.r[0];
  if (!garden || !pitch) return;
  const school = REC.b.filter(b=>b.id==='r7296736' && b.t==='school');
  const shell = school.find(b=>b.r[0].length===12);
  if (!shell) return;
  // Legacy archive splits the shell and the garden as separate buildings.
  const inner = school.find(b=>sameVertices(b.r[0],garden) && sameVertices(b.r[1],pitch));
  if (inner && shell.r.length===1) {
    shell.r = [shell.r[0], garden.slice()];
    inner._skipOverlap = inner._hatiSuciCourtFill = true;
  }
  // Canonical archive has the right hole, but adds the pitch as a 7 m building.
  if (!sameVertices(shell.r[1],garden)) return;
  const island = REC.b.find(b=>b.id==='r7296736_o1' && b.mp===shell.id &&
    b.t==='school' && !b.n && sameVertices(b.r[0],pitch));
  if (island) island._skipOverlap = island._hatiSuciCourtFill = true;
}
