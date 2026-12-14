
export const GBK_SOUTH_PLAZA = Object.freeze({
  x:-2473, z:4243.8, carrier:'w403720919',
  radius:26.65, deckY:0.293, statueHeight:4.40, // PPKGBK height, figure only
  facing:Math.atan2(20.2,15.5), // look down the SE walk at w403721014, towards Sudirman
  approaches: Object.freeze({
    w403720975: 3.1, // from stadium; shared main walking spine
    w403721014: 2.65, // to Plaza Sudirman, terminates at existing junction
  }),
});

// The legacy atlas calls a ring at the statue a fountain (the current atlas does
// not). Keep the two real nearby park features and all other fountain records.
export function isLegacyGbkStatueFountain(x,z) {
  const p=GBK_SOUTH_PLAZA;
  return Number.isFinite(x) && Number.isFinite(z) && Math.hypot(x-p.x,z-p.z)<9;
}

export function gbkSouthPlazaSectors(count=16) {
  const {facing}=GBK_SOUTH_PLAZA;
  const step=2*Math.PI/count;
  return Array.from({length:count},(_,i)=>[facing+(i-.5)*step,facing+(i+.5)*step,i%4===1 || i%4===3]);
}

