# Arah desain antarmuka (versi 3, 3 Desember 2026)

## Riwayat singkat

Versi 2 memakai metafora "buku kas" (kertas krem, huruf serif, cap stempel). Naufal menilai hasilnya masih terasa buatan AI, lalu pada 3 Desember 2026 memberi dua acuan: shot "Givingly" di Dribbble (halaman proyek donasi bergaya ilustrasi) dan situs tradewithsuli.com.

Kedua acuan dibandingkan langsung di peramban. Tradewithsuli.com memakai latar biru gelap, judul di tengah dengan kata bergradien biru, satu tombol utama di bawahnya, dan kartu semi-transparan. Pola itu justru yang paling sering dihasilkan generator UI berbasis AI untuk produk kripto, jadi tidak dipakai. Acuan Givingly dipilih karena keputusannya terasa dibuat tangan: satu warna aksen yang berani, tipografi lebar yang berkarakter, ilustrasi besar, dan tata letak asimetris dua kolom.

Yang diambil dari Givingly hanya struktur dan suasananya. Nama, ilustrasi kucing, dan teksnya tidak dipakai.

## Keputusan

| Unsur | Keputusan | Alasan |
|---|---|---|
| Warna | Satu aksen lime `#d6f03c` untuk bilah atas, bilah kemajuan, dan status "Berjalan"; hitam `#121212` untuk teks, garis, dan tombol; abu-abu `#ebebe6` untuk bidang ilustrasi | Satu aksen yang tegas lebih mudah diingat daripada palet banyak warna; tidak ada gradien sama sekali |
| Huruf | Syne (judul dan angka besar), Figtree (teks antarmuka), IBM Plex Mono (alamat dan hash) | Syne lebar dan tebal sehingga judul punya karakter; Figtree tetap mudah dibaca di ukuran kecil |
| Tata letak | Dua kolom asimetris: kampanye utama di kiri, kolom sempit di kanan untuk riwayat, statistik, dan aturan | Pengunjung melihat satu kampanye secara utuh sambil tetap melihat arus transaksi |
| Ilustrasi | Digambar dari kode (SVG). Bentuk utama dipilih dari kata di judul kampanye: buku, rumah, tetes air, baju, tanaman, atau hati. Tiap bentuk diberi mata dan garis tepi putih seperti stiker, ditemani satu koin. Susunannya diacak dengan benih nomor kampanye | Kontrak hanya menyimpan teks, jadi tidak ada foto. Ilustrasi yang diturunkan dari data membuat tiap kampanye berbeda tanpa server gambar, dan kampanye yang sama selalu tampil sama |
| Foto profil donatur | Identikon 5×5 simetris yang diturunkan dari alamat wallet | Donatur dikenali tanpa nama atau foto, sesuai sifat alamat yang anonim |
| Angka | "Terkumpul" dan "Target" dicetak besar di kiri dan kanan bilah kemajuan | Pertanyaan pertama pengunjung adalah "sudah berapa dari berapa" |
| Riwayat transaksi | Daftar per hari, tiap baris memuat alamat, jenis transaksi, kampanye, jam, hash, dan jumlah bertanda + atau − | Bukti transparansi dibaca seperti mutasi rekening, dengan tautan hash ke Etherscan |
| Panel lipat | Riwayat transaksi, Statistik, Aturan kontrak | Kolom kanan tetap ringkas; riwayat terbuka secara bawaan |
| Formulir | Bagian gelap terpisah dengan kolom bergaris bawah dan bernomor 1 sampai 7 | Membedakan "membaca" dan "membuat" kampanye; tetap memakai label nyata dan pesan galat per kolom |

Yang sengaja tidak dipakai: gradien, efek kaca, emoji, deretan ikon generik, kartu bersudut sangat bulat dengan bayangan lembut, judul di tengah dengan dua tombol, dan grid tiga fitur.

## Detail lain

- Kotak "Cari kampanye" di bilah atas benar-benar menyaring daftar kampanye lain berdasarkan judul dan deskripsi.
- Mode gelap mengikuti pengaturan perangkat (`prefers-color-scheme`). Di mode gelap, bagian formulir berganti menjadi latar lime.
- Di ponsel, kolom kanan pindah ke bawah daftar kampanye dan kotak pencarian turun ke baris kedua bilah atas.
- Huruf di-*bundle* lewat Fontsource sehingga tampilan tetap sama saat demo tanpa internet.
- Bahasa antarmuka Indonesia; angka memakai format `id-ID` (koma desimal). Istilah yang dipakai: "wallet", "wallet testnet", "ETH testnet".

Tangkapan layar ada di `docs/tangkapan-layar/`. Semuanya diambil di jaringan Hardhat lokal dengan data contoh dari `scripts/seed.ts`, bukan data penelitian.
