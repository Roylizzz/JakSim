// Preserve double precision through clearance, cell assignment and anchor
// placement. Round only when writing the original 10-float descriptor.
const ROW = 10, N = 256;
export class PlacementPages {
  pages = [];
  length = 0;
  add(x,y,z,angle,sx,sy,sz,r,g,b) {
    const i = this.length++, offset = (i % N)*ROW;
    if (!offset) this.pages.push(new Float64Array(ROW*N));
    const a = this.pages[this.pages.length-1];
    a[offset]=x; a[offset+1]=y; a[offset+2]=z; a[offset+3]=angle;
    a[offset+4]=sx; a[offset+5]=sy; a[offset+6]=sz;
    a[offset+7]=r; a[offset+8]=g; a[offset+9]=b;
  }
  copy(i,out,start=0) {
    const a=this.pages[Math.floor(i/N)], offset=(i%N)*ROW;
    for(let j=0;j<ROW;j++) out[start+j]=a[offset+j];
    return out;
  }
  clear() { this.pages.length=0; this.length=0; }
}
