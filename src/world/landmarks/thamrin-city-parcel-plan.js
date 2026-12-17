// Metadata is deliberately standalone. The production ?curation-only
// compiler strips imports from heavyweight landmark render modules.
export const TC_SOUTH_ROW = Object.freeze([
  'w397395123',...Array.from({length:19},(_,i)=>'w8498120'+(35+i)),
]);
export const TC_ADJACENT = Object.freeze({
  w494045797:{n:'',h:21,lv:6,roof:'flat',side:'west',tone:1},
  w492962147:{n:'Klinik Daar Shifa',h:10.5,lv:3,roof:'shallow',side:'west',tone:0},
  w494045769:{n:'',h:10.5,lv:3,roof:'shallow',side:'north',tone:2},
  w494045817:{n:'',h:10.5,lv:3,roof:'flat',side:'east',tone:1},
  w494045830:{n:'',h:9.5,lv:3,roof:'tile',side:'south',tone:2},
  w494044941:{n:'',h:10.5,lv:3,roof:'flat',side:'south',tone:0},
});
export const THAMRIN_CITY_PARCELS_CURATION={
  ...Object.fromEntries(TC_SOUTH_ROW.map(id=>[id,{n:'',h:15.2,lv:4,st:3,t:'commercial',own:true,note:'Ruko tepi selatan; jejak bangunan terpisah, atap menerus tersegmentasi. Penyewa tidak ditebak.'}])),
  ...Object.fromEntries(Object.entries(TC_ADJACENT).map(([id,a])=>[id,{n:a.n,h:a.h,lv:a.lv,st:3,own:true,note:'Jejak atlas dan bentuk atap dari citra udara; elevasi dan detail bukaan perkiraan.'}])),
};
