// Source/evidence notes: docs/research/thamrin-seven-hotels.md.
// a -> b follows the photographed facade. Its left normal faces the approach.
// Preserve the atlas building and primary road IDs, even if its ring starts
// at a different vertex or has intermediate vertices in the other pack.
export const THAMRIN_SEVEN_HOTELS_CURATION={
  w494051916: {n:"ANA Hotel Jakarta Thamrin",h:19.6,st:3,t:"hotel",own:true,note:"Kebon Kacang IX No.79; sirip perunggu vertikal dan fasad krem. Kanopi pintu/massa belakang merupakan perkiraan."},
  w494051917: {n:"Grand Picasso Hotel",h:30.9,st:3,t:"hotel",own:true,note:"Kebon Kacang IX; dua massa bertingkat, jendela cekung, teras dan Starlight Rooftop. Lebar tiap sayap perkiraan."},
  w494044848: {n:"Shalva Hotel Jakarta",h:19.25,st:3,t:"hotel",own:true,note:"Kebon Kacang Raya No.33; kanopi hitam kaca, dinding batu dan pucuk pagar di pelataran masuk."},
  w155111950: {n:"1O1 URBAN Jakarta Thamrin",h:33.8,st:3,t:"hotel",own:true,note:"Taman Kebon Sirih I No.3; dua sayap dengan tinggi berbeda. Kolam utama dan anak di sayap rendah, bistro di sayap tinggi."},
  w483401797: {n:"Erian Hotel",h:29.9,st:3,t:"hotel",own:true,note:"Wahid Hasyim No.45; bidang kaca bertingkat dan teras Level Nine. Furnitur dan tinggi merupakan perkiraan."},
  w483401803: {n:"Cipta Hotel Wahid Hasyim",h:14.95,st:3,t:"hotel",own:true,note:"Wahid Hasyim No.53; empat lapis atap terakota pada muka, serambi dan Blueberry Pancake House."},
  w481713087: {n:"Studio One Thamrin Hotel",h:24.1,st:3,t:"hotel",own:true,note:"Talang Betutu No.15, tujuh lantai menurut pemilik. Muka oranye, bingkai arang, dinding nama hijau-jingga dan area hijau."},
};
export const WAVE3_HOTELS=Object.fromEntries([
  ["ana","w494051916",[-962,1091.5],[-964,1101],"w273202552",6.05],
  ["picasso","w494051917",[-987,1130],[-984.5,1097.5],"w273202552",4.48],
  ["shalva","w494044848",[-1251,1104],[-1227,1107],"w1486900149",0.65],
  ["urban","w155111950",[-722,-12.5],[-766.5,-22],"w1034782215",0],
  ["erian","w483401797",[193.5,415],[180.5,415.5],"w634651374",11.75],
  ["cipta","w483401803",[134,412],[118.5,412.5],"w688527412",11.5],
  ["studio","w481713087",[-720.5,1971.5],[-733,1968.5],"w28215610",7.2],
].map(([key,id,a,b,road,depth])=>[id,{key,id,a,b,road,depth,...THAMRIN_SEVEN_HOTELS_CURATION[id]}]));
export function wave3Frame(frame,{a,b}){
  return frame((a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(b[1]-a[1],b[0]-a[0]));
}
export function clipUV(ring,axis,pos,towardPositive){
  const out=[], sign=towardPositive?1:-1;
  for(let i=0;i<ring.length;i++){
    const a=ring[i],b=ring[(i+1)%ring.length],pa=(a[axis]-pos)*sign,pb=(b[axis]-pos)*sign;
    if (pa>=0)out.push(a);
    if(pa*pb<0){
      const t=pa/(pa-pb);
      out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
    }
  }
  return out;
}
