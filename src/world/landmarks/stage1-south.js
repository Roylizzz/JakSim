import { plantSlipiVerge } from './slipi-verges.js';
import { initSenayanGbkDpr } from './senayan-gbk-dpr.js';
import { initGbkVenuesDetail, OVERRIDDEN_GBK_VENUE_IDS } from './gbk-venues-detail.js';
import { initSenayanCityZone } from './senayan-city-zone.js';
import { initSenayanPrecinctDetail } from './senayan-precinct-detail.js';
import { initSenayanOuterRing } from './senayan-outer-ring.js';
import { initGbkPrecinctDetail } from './gbk-precinct-detail.js';
import { initGbkRoadCorridorEngine } from './gbk-road-corridor-engine.js';
import { initDprSenayanPalmerahBlocks } from './dpr-senayan-palmerah-blocks.js';
import { initScbdSemanggi } from './scbd-semanggi.js';
import { initScbdOuterDistrict } from './scbd-outer-district.js';
import { initScbdGarden } from './scbd-garden.js';
import { initBlokmCswMbloc } from './blokm-csw-mbloc.js';
import { initSudirmanKuninganGatsu } from './sudirman-kuningan-gatsu.js';
import { initSudirmanMidCorridor } from './sudirman-mid-corridor.js';
import { initSudirmanBenhilPrecinct } from './sudirman-benhil-precinct.js';
import { initSemanggiQuadrant } from './semanggi-quadrant.js';
import { initJakartaNotableMalls } from './jakarta-notable-malls.js';
import { initSatrioMalls } from './satrio-malls.js';
import { initRasunaBuildings } from './rasuna-buildings.js';
import { initRasunaEpicentrum } from './rasuna-epicentrum.js';
import { initJakselIconicVenues } from './jaksel-iconic-venues.js';
import { initJakselEnvDetails } from '../streetscape/jaksel-env-details.js';
import { initHotelSites } from './hotel-sites.js';

export function getSouthLandmarkTasks(ctx) {
  ctx.CUSTOM_STERILE_RECTS ||= [];
  ctx.CUSTOM_NO_TREE_RECTS ||= [];
  return [
    ['senayanGbkDpr', () => initSenayanGbkDpr({
      ...ctx,
      addDet: (id, fn) => (OVERRIDDEN_GBK_VENUE_IDS.has(id) ? undefined : ctx.addDet(id, fn)),
    })],
    ['gbkVenuesDetail', () => initGbkVenuesDetail(ctx)],
    ['senayanCityZone', () => initSenayanCityZone(ctx)],
    ['senayanPrecinctDetail', () => initSenayanPrecinctDetail(ctx)],
    ['senayanOuterRing', () => initSenayanOuterRing(ctx)],
    ['gbkPrecinctDetail', () => initGbkPrecinctDetail(ctx)],
    ['gbkRoadCorridorEngine', () => initGbkRoadCorridorEngine(ctx)],
    ['dprSenayanPalmerahBlocks', () => initDprSenayanPalmerahBlocks(ctx)],
    ['slipiVerge', () => plantSlipiVerge(ctx)],
    ['jakselIconicVenues', () => initJakselIconicVenues(ctx)],
    ['scbdSemanggi', () => initScbdSemanggi(ctx)],
    ['scbdOuterDistrict', () => initScbdOuterDistrict(ctx)],
    ['scbdGarden', () => initScbdGarden(ctx)],
    ['blokmCswMbloc', () => initBlokmCswMbloc(ctx)],
    ['sudirmanKuninganGatsu', () => initSudirmanKuninganGatsu(ctx)],
    ['sudirmanMidCorridor', () => initSudirmanMidCorridor(ctx)],
    ['sudirmanBenhilPrecinct', () => initSudirmanBenhilPrecinct(ctx)],
    ['semanggiQuadrant', () => initSemanggiQuadrant(ctx)],
    ['hotelSitesSouth', () => initHotelSites(ctx, 'south')],
    ['jakartaNotableMalls', () => initJakartaNotableMalls(ctx)],
    ['satrioMalls', () => initSatrioMalls(ctx)],
    ['rasunaBuildings', () => initRasunaBuildings(ctx)],
    ['rasunaEpicentrum', () => initRasunaEpicentrum(ctx)],
    ['jakselEnvDetails', () => initJakselEnvDetails(ctx)],
  ];
}
