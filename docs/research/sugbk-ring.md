# Stadion Utama GBK · public ring · 2026-12-16 WIB

Scope: the public run and adjacent walk between the r9474954 plinth and outer cycleway. Separate from the **400 m** competition track, district gates and ticketed seats. [Adjacent runner stops and storefronts](gbk-runner-parcels.md).

## Public evidence

- [GBK](https://gbk.id/berita/21-kebijakan-ppkm-level-3-di-kawasan-gbk-7-februari-2022) distinguishes the pedestrian Ring Road. Its 2022 restrictions were temporary, not a present-day access schedule. [2026 on-site photography](https://news.detik.com/berita/d-8287256/warga-pilih-lari-pagi-di-awal-tahun-resolusi-2026-hidup-lebih-sehat), [running trace](https://shutt.run/blog/lari-di-gbk-senayan-dan-cfd-sudirman), [running surface](https://www.cimbniaga.co.id/content/dam/cimb/inspirasi/stadion-gbk.webp) and [public walk](https://shutt.run/blog/media/routes/gbk/gbk-stadium-dusk-walkway.webp) inform the open asphalt, dark steel enclosure and mature shade outside it. No painted competition lanes on the public loop.
- [Historical gate map](https://pbs.twimg.com/media/Dr4GXemUwAAq5bJ.jpg) via [map archive](https://wiki.ambisius.com/stadion/gelora-bung-karno/denah-tempat-duduk); [red / white Gate H](https://pbs.twimg.com/media/FkD-E9AVQAI207s?format=jpg&name=large). The stadium uses lettered A–H sectors, not the district Pintu numbers. [Sekretariat Negara](https://www.setneg.go.id/baca/index/ornamen_olahraga_berpadu_seni_dan_budaya_indonesia_di_gbk) describes patterned public surfaces. The inlaid stones here are stylized, not copies of an exact plaza motif.
- The site frame follows the existing satellite and historical Street View notes in sugbk-plan.js. Ground evidence above supplements those notes, **not** a fresh survey of every gate. Placement of lamp pairs, benches, planting, additional walk opening, blade dimensions and paired entrance widths is inferred.

## Local atlas and rendering

- Both compiled atlases: w496569523 + w1109614893 join end to end, approximately 998.55 m after fillets. These service-tagged ways are the runners' lap, not ordinary through traffic. The simulation retains existing jogger budgets, keeping some on the park paths. A broken or partial lap falls back to those paths.
- The unbroken asphalt shoulder follows the stadium ellipse at k=1.044..1.145. Public paving continues to k=1.205. Each fence opening follows an intersection with a mapped approach or paired approaches. Curved beds use the native vegetation pipeline and respect w555817842, the separate outer cycleway. Plant requests are subject to existing tree clearances and camera level of detail.
- Run node --test tests/sugbk-promenade.test.mjs to check both map variants and both road fillet settings, the shared jogger graph, seams, lateral clearance, furniture margins and shrub batch limits. The test measures model geometry, not real-world distance accuracy.
