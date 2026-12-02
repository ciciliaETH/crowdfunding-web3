# Arah desain antarmuka: "Buku Kas Terbuka"

## Masalah yang ingin dihindari

Sebelum menggambar, dilakukan penelusuran referensi di Dribbble (pencarian `donation platform`, `receipt ui`) dan Behance (`annual report website`) pada 2 Desember 2026. Dari puluhan shot donasi teratas, polanya hampir seragam:

- foto besar orang/anak tersenyum, kartu putih bersudut sangat bulat, aksen hijau atau oranye;
- grafik donut dan angka "289,699+" sebagai dekorasi;
- untuk produk Web3: latar gelap, gradien ungu-biru, efek kaca (*glassmorphism*), ikon koin melayang.

Pola-pola itu juga yang paling sering muncul dari generator UI berbasis AI, sehingga tampilan yang mengikutinya mudah dicap "template". Selain itu, aplikasi ini tidak punya foto kampanye (data hanya teks di kontrak), jadi gaya yang bergantung pada foto justru akan terlihat kosong.

## Gagasan

Inti penelitian adalah **transparansi pencatatan dana**. Maka metafora visualnya diambil dari benda yang sejak lama dipakai untuk mempertanggungjawabkan uang: buku kas, kuitansi, dan laporan keuangan cetak. Referensi yang paling berpengaruh dari penelusuran adalah situs laporan tahunan (Behance, misalnya Techcombank Annual Report 2022 dan FPT Annual Report 2022) dan shot kuitansi digital di Dribbble (misalnya karya Dmitry Sergushkin dan strangehelix pada pencarian `receipt ui`), bukan situs donasi.

| Unsur | Keputusan | Alasan |
|---|---|---|
| Latar | Kertas hangat `#f1ece2`, bukan putih murni | Rasa dokumen cetak; kontras teks tetap tinggi |
| Warna aksen | Satu merah cap `#b8391b` untuk tindakan dan penanda; hijau `#2c5a3a` hanya untuk dana yang sudah cair; biru tinta untuk tautan Etherscan | Warna punya arti, bukan hiasan |
| Huruf | Newsreader (serif) untuk judul dan angka, Public Sans untuk teks antarmuka, IBM Plex Mono untuk alamat dan hash | Angka bergaya laporan tahunan; Public Sans dirancang untuk situs layanan publik AS sehingga cocok dengan nuansa "dokumen publik" |
| Daftar kampanye | Baris buku besar bernomor (001, 002, …), bukan grid kartu | Membaca kampanye seperti membaca pembukuan |
| Status | Cap stempel miring: DIBUKA, TARGET TERCAPAI, DICAIRKAN, GAGAL · REFUND | Status langsung terbaca, mirip cap "LUNAS" di kuitansi |
| Kemajuan dana | Bilah bergaya penggaris dengan garis skala tiap 10% | Lebih jujur dibaca daripada bilah bulat bergradien |
| Panel tindakan | "Slip" berpinggir lubang perforasi, rincian pembagian dana memakai titik-titik penuntun seperti kuitansi | Menegaskan bahwa pembagian 95/5 dihitung kontrak |
| Aturan kontrak | Ditulis sebagai pasal bernomor di samping judul | Pengunjung tahu aturan main sebelum berdonasi |
| Formulir | Isian bergaris bawah dan bernomor seperti formulir kertas | Konsisten dengan metafora; tetap aksesibel (label nyata, pesan galat per kolom) |
| Jurnal transaksi | Tabel event lintas kampanye dengan hash transaksi | Bukti transparansi untuk diuji (penelusuran aksi → hash → Etherscan) |

Yang sengaja **tidak** dipakai: gradien, efek kaca, emoji, ikon koin, bayangan lembut di setiap kartu, sudut membulat besar, dan ilustrasi 3D.

## Detail lain

- Mode gelap otomatis mengikuti pengaturan perangkat (`prefers-color-scheme`), dengan palet "buku kas malam" yang sama strukturnya.
- Tata letak responsif: di ponsel, tabel jurnal berubah menjadi tumpukan baris berlabel, dan ringkasan kas menjadi dua kolom.
- Huruf di-*bundle* lewat Fontsource sehingga tampilan tetap sama saat demo tanpa internet (jaringan lokal).
- Bahasa antarmuka Indonesia; angka memakai format `id-ID` (koma desimal).
- Pesan galat kontrak (custom error) diterjemahkan ke kalimat yang dapat dipahami pengguna, misalnya `NotCreator` menjadi "Hanya pembuat kampanye yang dapat mencairkan dana."

Tangkapan layar ada di `docs/tangkapan-layar/`. Semuanya diambil di jaringan Hardhat lokal dengan data contoh dari `scripts/seed.ts`, bukan data penelitian.
