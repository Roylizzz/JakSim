import { buildTheresiaSideParcels } from './theresia-sideparcels.js';
import { addTheresiaStreets } from './theresia-streets.js';
import { initMonasParkAndBI } from './monas-park-bi.js';
import { initMonasMerdekaCorridors } from './monas-merdeka-corridors.js';
import { initMonasRingOuterBlocks } from './monas-ring-outer-blocks.js';
import { initMajapahitIslandPark } from './majapahit-island-park.js';
import { initMonasSouthAndRing } from './monas-south-ring.js';
import { initPejambonRspadKkp } from './pejambon-rspad-kkp.js';
import { initThamrinNineHI } from './thamrin-nine-hi.js';
import { initThamrinCorridor } from './thamrin-corridor.js';
import { initThamrinPrecinctDetail } from './thamrin-precinct-detail.js';
import { initThamrinCfdShowcase } from './thamrin-cfd-showcase.js';
import { initKebonSirihHotels } from './kebon-sirih-hotels.js';
import { initKaretHotels } from './karet-hotels.js';
import { buildWave3Hotel } from './thamrin-seven-hotels.js';
import { initGrandSahid } from './grand-sahid.js';
import { initPlazaIndonesiaSurroundings } from './plaza-indonesia-surroundings.js';
import { initDukuhAtasKotaBni } from './dukuh-atas-kota-bni.js';
import { initMrtPortals } from '../streetscape/mrt-portals.js';
import { initHotelSites } from './hotel-sites.js';
import { initHeritageNorthWest } from './heritage-north-west.js';
import { initPasarBaruDistrict } from './pasar-baru-district.js';
import { initMerdekaSelatanCivic } from './merdeka-selatan-civic.js';
import { initPrasastiDistrict } from './prasasti-district.js';
import { initEnclekFrontages } from './enclek-frontages.js';
import { initPrasastiKampung } from './prasasti-kampung.js';
import { initPrasastiContext } from './prasasti-context.js';
import { initTanahAbangCommerce } from './tanah-abang-commerce.js';
import { initGambirCivicFrontage } from './gambir-civic-frontage.js';
import { initGambirStreets } from './gambir-streets.js';
import { initGambirClinicCourt } from './suryopranoto-yards.js';
import { initPrasastiStreets } from './prasasti-streets.js';
import { initWalikotaLightRoof } from './walikota-light-roof.js';
import { initEnclekCivicEdge, initEnclekIVEdgePaint } from './enclek-civic-edge.js';
import { initJuandaCorridor } from './juanda-corridor.js';
import { initMabesadVeteran } from './mabesad-veteran.js';
import { initJuandaStation } from './juanda-station.js';
import { initBantengPrecinct } from './banteng-precinct.js';
import { initSabang } from './sabang.js';
import { initStreetLots } from './street-lots.js';

export function getCentralLandmarkTasks(ctx) {
  return [
    ['monasParkBI', () => initMonasParkAndBI(ctx)],
    ['monasMerdekaCorridors', () => initMonasMerdekaCorridors(ctx)],
    ['monasRingOuterBlocks', () => initMonasRingOuterBlocks(ctx)],
    ['majapahitIslandPark', () => initMajapahitIslandPark(ctx)],
    ['monasSouthRing', () => initMonasSouthAndRing(ctx)],
    ['merdekaSelatanCivic', () => initMerdekaSelatanCivic(ctx)],
    ['pejambonRspadKkp', () => initPejambonRspadKkp(ctx)],
    ['heritageNW', () => initHeritageNorthWest(ctx)],
    ['pasarBaruDistrict', () => initPasarBaruDistrict(ctx)],
    ['prasastiDistrict', () => initPrasastiDistrict(ctx)],
    ['prasastiStreets', () => { initPrasastiStreets(ctx); initEnclekCivicEdge(ctx); initEnclekIVEdgePaint(ctx); initWalikotaLightRoof(ctx); }],
    ['gambirStreets', () => initGambirStreets(ctx)],
    ['gambirCivicFrontage', () => initGambirCivicFrontage(ctx)],
    ['tanahAbangCommerce', () => initTanahAbangCommerce(ctx)],
    ['gambirClinicCourt', () => initGambirClinicCourt(ctx)],
    ['enclekFrontages', () => initEnclekFrontages(ctx)],
    ['prasastiKampung', () => initPrasastiKampung(ctx)],
    ['prasastiContext', () => initPrasastiContext(ctx)],
    ['thamrinNineHI', () => initThamrinNineHI(ctx)],
    ['thamrinCorridor', () => initThamrinCorridor(ctx)],
    ['thamrinPrecinctDetail', () => initThamrinPrecinctDetail(ctx)],
    ['thamrinCfdShowcase', () => initThamrinCfdShowcase(ctx)],
    ['theresiaEdges', () => { buildTheresiaSideParcels(ctx); addTheresiaStreets(ctx); }],
    ['kebonSirihHotels', () => initKebonSirihHotels(ctx)],
    ['karetHotels', () => initKaretHotels(ctx)],
    // The Kebon Kacang hotels lie east of west_slipi_tanahabang's
    // prefetch region. An owned shell must not depend on a west camera
    // excursion; immediate cold entry from Thamrin must have these meshes.
    ['kebonKacangHotels', () => {
      ctx.addDet('w494051916', b => buildWave3Hotel(ctx,b));
      ctx.addDet('w494051917', b => buildWave3Hotel(ctx,b));
      ctx.addDet('w494044848', b => buildWave3Hotel(ctx,b));
    }],
    ['studioOneHotel', () => ctx.addDet('w481713087', b => buildWave3Hotel(ctx,b))],
    ['grandSahid', () => initGrandSahid(ctx)],
    ['plazaIndonesiaSurroundings', () => initPlazaIndonesiaSurroundings(ctx)],
    ['dukuhAtasKotaBni', () => initDukuhAtasKotaBni(ctx)],
    ['mrtPortals', () => initMrtPortals(ctx)],
    ['hotelSitesCentral', () => initHotelSites(ctx, 'central')],
    ['sabang', () => initSabang(ctx)],
    ['juandaCorridor', () => initJuandaCorridor(ctx)],
    ['mabesadVeteran', () => initMabesadVeteran(ctx)],
    ['juandaStation', () => initJuandaStation(ctx)],
    ['bantengPrecinct', () => initBantengPrecinct(ctx)],
    ['streetLots', () => initStreetLots(ctx)],
  ];
}
