# Jakarta: bukti lokasi usaha, 13 Desember 2026

Angka berikut menghitung **footprint unik per merek**, bukan jumlah cabang buka atau jumlah logo yang terlihat. Satu mal bisa mempunyai beberapa merek. Dua Starbucks pada footprint yang sama dihitung satu kali. Nol berarti belum ada kecocokan yang memenuhi syarat. Kolom berisi default / canonical jika berbeda.

| District JakSim | McDonald's | KFC | Starbucks | Indomaret | Alfamart | Alfamidi |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Thamrin, Sudirman, SCBD | 3 | 9 | 24 | 5 | 5 | 0 |
| Tomang, Kemanggisan | 0 | 5 | 5 | 28 / 29 | 21 / 22 | 1 / 2 |
| Tanah Abang, Cideng, Petojo | 1 | 2 | 2 | 19 | 26 | 3 |
| Benhil, Setiabudi, Mampang | 2 | 3 | 5 | 12 | 8 | 5 |
| Senopati, Gunawarman, Blok M | 2 | 1 | 2 | 6 | 3 | 0 |
| Kebayoran Baru, Pakubuwono | 1 | 5 | 4 | 4 | 2 | 2 |
| Gambir, Sabang, Cikini | 1 | 0 | 3 | 6 | 4 | 2 |
| Pasar Baru, Senen | 0 | 1 | 2 | 5 / 6 | 3 | 0 |
| Menteng | 0 | 0 | 2 | 2 | 3 | 0 |
| Patra Kuningan | 0 | 0 | 1 | 0 | 0 | 0 |
| Total | 10 | 26 | 50 | 87 / 89 | 75 / 76 | 13 / 14 |

Empat merek tambahan: Kopi Kenangan 13, Fore Coffee 6 / 7, Janji Jiwa 1, Tomoro Coffee 1. Sepuluh merek tersebut terhubung ke 264 / 268 bangunan unik. Hanya 122 / 125 host mendapat identitas merek untuk penggunaan eksterior. Status itu bukan jaminan ada ruang untuk fascia atau halaman.

## Sumber dan batas

- Snapshot OSM 8 Desember 2026: 4.070 titik. [Overture Places](https://docs.overturemaps.org/guides/places/) `2026-11-18.0`: 31.677 titik. Join titik memakai footprint akhir termasuk lubang. Ada 527 / 329 titik ambigu yang tidak dipindahkan ke gedung terdekat. Syarat Overture untuk merek: confidence minimal 0,8 dan status buka atau tidak tersedia. Nama footprint, kurasi, POI dan direktori bisa saling mengulang.
- [Locator McDonald's Indonesia](https://www.mcdonalds.co.id/location): 9 pin dalam snapshot, 5 terikat ke host termasuk 1 lewat kurasi. Senayan Trade Center, Palmerah, Blok M dan Menara Tendean belum terikat lewat locator. Di Blok M titik jatuh di `w539176977`, sementara nama OSM berada di `w539176976`. Nama OSM tetap berlaku, tanpa promosi ke verified. Di Cideng, `w492911535`, sisi kiri `w639939845`, drive-thru tercantum tetapi lokasi akses belum diketahui. Setelah strip publik 2,1 m dan pemeriksaan konflik, batas ruang depan 5,6 / 5,3 m. Ini estimasi, bukan batas sertifikat tanah.
- Grand Indonesia `w974882100`: [Starbucks Reserve](https://www.grand-indonesia.com/starbucks-reserve) West Mall Ground, [Starbucks Coffee](https://www.grand-indonesia.com/starbucks-coffee) East Mall lantai 3, [KFC](https://www.grand-indonesia.com/kfc) West Mall lantai 5 Foodprint. Ada 281 / 321 **record sumber** pada host ini, bukan 281 / 321 tenant terverifikasi. Data lantai tidak menentukan posisi persis unit.
- Belum ada inventaris resmi lengkap Indomaret atau Alfamart. [RDTR DKI](https://tataruang.jakarta.go.id/server/rest/services/peta_operasional/Peta_Ops_V2_View/FeatureServer/3) memberi konteks peruntukan ruang, bukan bukti bisnis. Parkir, penanaman, teras dan bentuk fasad yang dibangun kit adalah simulasi.

## Audit spasial

| Keputusan compiler | Default | Canonical |
| --- | ---: | ---: |
| Record bangunan | 108369 | 112873 |
| Footprint dipotong | 11047 | 11652 |
| Ditahan dari renderer | 689 | 823 |
| Bagian atap Plaza Indonesia milik podium | 4 | 4 |
| Fungsi hunian ditolak karena zonasi | 6080 | 6207 |
| Masih perlu pemeriksaan | 2077 | 2014 |

Kategori bisa beririsan. Review bukan hitungan pelanggaran. Contohnya atap halte di atas koridor bus dan skybridge dapat beririsan dalam tampak atas. Empat prioritas untuk pemeriksaan bentuk bespoke: `w481716037` (default), `w500590679`, `w1504736315`, `w660496971`. Irisan 2D lebih dari 30% dengan selubung jalan estimasi belum membuktikan tabrakan mesh 3D.

Hasil mesin ada di `public/compiled/site-audit.json.gz` dan `public/compiled/site-audit-canonical.json.gz`. `retail.zones` memuat distribusi, `retail.records` menyimpan sumber dan join, `spatial.decisions` memuat alasan konflik dan parent. Snapshot direktori di `sites/retail-directory.json` diperiksa manual, bukan sinkronisasi langsung saat streaming.
