// Survey-relative anchor fitted to the photographed BI sign verge. Keep the
// sightline between the near kerb and the metal relief free of random planters.
export const BI_THAMRIN_SIGN = Object.freeze({x:-537.0,z:-226.2,width:7.0});
export function biMarkerSightline(x,z,halfX,halfZ) {
  const s=BI_THAMRIN_SIGN;
  return x+halfX>s.x-.68 && x-halfX<s.x+3.1 &&
    Math.abs(z-s.z)<s.width*.5+halfZ+.18;
}

