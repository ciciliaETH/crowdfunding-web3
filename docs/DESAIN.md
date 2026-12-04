# Arah desain antarmuka (versi 6, 4 Desember 2026)

## Versi 6: huruf dan warna baru

Naufal menilai versi 5 masih terlihat seperti buatan AI dan meminta huruf diganti. Syne (huruf judul lebar) dan aksen lime memang sering muncul di templat halaman kripto, begitu pula ilustrasi datar bergaris tebal. Tata letak versi 5 (satu kampanye, satu layar, tanpa buat kampanye) tidak berubah; yang diganti tampilannya.

| Unsur | Versi 5 | Versi 6 | Alasan |
|---|---|---|---|
| Huruf | Syne untuk judul dan angka, Figtree untuk teks | IBM Plex Sans untuk semua teks, IBM Plex Mono untuk angka ETH, alamat, dan hash | Satu keluarga huruf yang lazim di produk teknis; angka bergaya mono dibaca seperti catatan kas dan sejajar per digit |
| Warna | Lime terang, bilah atas lime | Latar kertas hangat `#f6f4ef`, teks `#1c1c1a`, satu aksen hijau tua `#1f5a3e` untuk tombol, status berjalan, dan bilah kemajuan | Warna kalem yang tidak bersaing dengan isi; hijau tua dibaca sebagai "aman/berjalan" |
| Bentuk | Sudut membulat, garis tepi tebal 3 px, label status berbentuk pil | Sudut hampir siku (4 px), garis rambut 1 px, status berupa titik kecil dan teks | Mengurangi kesan kartu templat |
| Gambar sampul | Ilustrasi berwarna terang dengan garis hitam tebal | Ilustrasi yang sama dengan warna tinta cetak (hijau tua, merah bata, oker, biru batu) di dinding plester dan lantai kayu, garis 2 px | Lebih tenang dan menyatu dengan halaman |
| Identikon | Latar lime | Latar abu hangat, hijau pucat, krem | Mengikuti palet baru |

Formulir pembuatan kampanye kembali tersedia (keputusan Naufal, 4 Desember 2026) di halaman terpisah `/buat`, ditautkan dari kaki halaman utama dengan teks kecil "Buat kampanye". Halaman utama tetap satu kampanye tanpa tombol buat di bilah atas. Formulirnya tujuh kolom bernomor seperti versi 3, dengan gaya versi 6, label tombol mengikuti keadaan wallet ("Connect account dulu", "Pindah ke … dulu", "Terbitkan kampanye"), dan peringatan agar cerita singkat tidak memuat nama lengkap, nomor HP, atau alamat rumah. Setelah terbit, halaman menampilkan tautan ke kampanye baru (`/?kampanye=N`). Saat build, `index.html` disalin ke `buat/index.html` (`web/vite.config.ts`) supaya alamat `/buat` terbuka di hosting statis.

Mode gelap memakai latar `#161614`, aksen hijau muda `#86c7a0`, dan gambar sampul yang sedikit diredupkan.


## Versi 5: satu halaman, satu kampanye

Naufal meminta halaman hanya berisi satu kampanye, yaitu donasi buku, dengan gambar sampul, tanpa fitur buat kampanye, dan muat dalam satu layar tanpa digulir. Yang dihapus dari versi 4: daftar kampanye di kolom kiri, bagian "Arsip", tombol "+ Buat kampanye" beserta formulirnya, dan riwayat transaksi semua kampanye.

| Bagian | Isi |
|---|---|
| Kiri | Gambar sampul pojok baca (rak buku, papan "Taman Baca RW 05", tikar), digambar dari kode SVG; di bawahnya tiga transaksi terbaru kampanye itu dengan tautan hash dan tautan "Semua di Etherscan" |
| Kanan | Nomor, status, tenggat, judul, cerita singkat, bilah kemajuan, terkumpul/target, satu baris rincian (jumlah donatur, biaya operasional, dana cair hanya bila target penuh), lalu kotak donasi bertahap |

Di layar laptop (tinggi minimal 640 px dan lebar di atas 900 px) halaman dikunci setinggi layar. Pada layar laptop yang pendek (tinggi 820 px ke bawah, misalnya 1470×746 setelah bilah peramban) judul, angka, dan jarak antarbagian diperkecil supaya tetap muat. Bila isi kolom kanan bertambah, misalnya saat tombol "Cairkan ke penerima" tampil bagi pembuat kampanye, hanya kolom itu yang bisa digulir. Di ponsel halaman tetap bisa digulir karena isi tidak mungkin muat: gambar di atas, lalu kampanye dan kotak donasi, lalu donasi terbaru.

Kampanye yang tampil di Sepolia adalah No. 007 "Rak dan buku untuk taman baca RW 05". Kampanye lain, termasuk No. 001–003 yang dirujuk Bab 4, dibuka dengan alamat `?kampanye=N`. Tombol cairkan dan tarik kembali tetap ada dan hanya tampil bagi yang berhak.

Kampanye selain taman baca (misalnya No. 001–003) memakai gambar sampul kotak donasi dengan koin dan papan nomor kampanye. Di bawah kotak donasi ada lipatan "Ke mana dana ini pergi?" berisi pembagian ke penerima dan biaya operasional; pada kampanye yang sudah cair lipatan ini bernama "Rincian pencairan" dan terbuka sendiri.

Gambar sampul sengaja berupa ilustrasi, bukan foto: kampanye ini demonstrasi dengan ETH testnet, sehingga foto anak atau taman baca sungguhan akan memberi kesan lembaga nyata.

## Versi 4: langsung ke dashboard donasi

## Versi 4: langsung ke dashboard donasi

Naufal menilai halaman versi 3 memuat terlalu banyak hal yang tidak penting dan meminta halaman langsung menjadi dashboard donasi. Yang dihapus: judul besar dan paragraf pembuka, panduan "baru pertama kali", ilustrasi kampanye, kotak pencarian, menu navigasi, panel Statistik dan Aturan kontrak, serta bagian formulir di bawah halaman.

Yang tersisa hanya tiga kolom:

| Kolom | Isi |
|---|---|
| Kiri | Daftar kampanye (judul, status, bilah kemajuan, terkumpul/target, sisa waktu). Kampanye arsip No. 001–003 tetap bisa dibuka lewat "Arsip" yang dilipat di bawah daftar |
| Tengah | Kampanye terpilih: judul, kemajuan, cerita singkat, kotak donasi bertahap, tombol cairkan atau tarik kembali bila relevan, rincian pembagian dana dan alamat kontrak dalam lipatan |
| Kanan | Riwayat transaksi dengan tautan hash ke Etherscan |

Tombol "+ Buat kampanye" di bilah atas membuka formulir tujuh kolom di panel samping. Di ponsel, daftar kampanye menjadi deretan kartu yang bisa digeser, disusul detail dan riwayat. Aksen lime, huruf Syne dan Figtree, serta identikon alamat dari versi 3 tetap dipakai.

Bagian di bawah ini adalah catatan versi 3 dan 3.1 yang menjadi dasar versi 4 dan 5.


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

## Perbaikan alur untuk pengguna awam (versi 3.1, 3 Desember 2026)

Naufal menilai versi 3 masih membingungkan. Audit dari sudut orang yang baru pertama memakai wallet menemukan lima masalah, dan semuanya diperbaiki:

| Masalah | Perbaikan |
|---|---|
| Tombol "Kirim donasi" mati tanpa penjelasan bila wallet belum siap, dan pengunjung tidak tahu harus mulai dari mana | Kotak donasi bertahap: MetaMask → Wallet → network Sepolia → ETH testnet → kirim. Hanya langkah yang sedang dibutuhkan yang tampil sebagai tombol, lengkap dengan alasannya |
| Saldo ETH testnet nol tidak terdeteksi; transaksi baru gagal di MetaMask | Saldo dibaca dari wallet. Bila nol, tampil tautan faucet; bila jumlah donasi melebihi saldo, ditolak sebelum MetaMask terbuka |
| Kotak donasi ada di bawah rincian dan tabel, terutama di ponsel | Kotak donasi menjadi isi pertama panel tindakan; di ponsel ada tombol "Donasi ke kampanye ini" yang menempel di bawah layar sampai kotaknya terlihat |
| Status transaksi hanya satu baris teks | Tiga langkah (Konfirmasi, Diproses jaringan, Tercatat) dengan arahan di tiap langkah dan tautan "Lihat bukti transaksi di Etherscan" |
| Tombol yang tidak relevan tetap tampil dalam keadaan mati (cairkan untuk donatur, tarik donasi untuk yang tidak berdonasi) | Tombol hanya tampil bagi yang berhak; yang lain mendapat satu kalimat penjelasan. Ditambah panduan "Baru pertama kali pakai wallet?" di bawah judul |

Nominal cepat diganti menjadi 0,001 / 0,005 / 0,01 karena faucet biasanya hanya memberi 0,05 ETH testnet.

## Detail lain

- Kotak "Cari kampanye" di bilah atas benar-benar menyaring daftar kampanye lain berdasarkan judul dan deskripsi.
- Mode gelap mengikuti pengaturan perangkat (`prefers-color-scheme`). Di mode gelap, tombol utama seperti "Kirim donasi" berganti lime dengan teks hitam agar tidak tenggelam di kotak gelap; tombol di bilah atas tetap hitam karena bilahnya lime. Formulir buat kampanye berlatar lime.
- Di ponsel, kolom kanan pindah ke bawah daftar kampanye dan kotak pencarian turun ke baris kedua bilah atas.
- Huruf di-*bundle* lewat Fontsource sehingga tampilan tetap sama saat demo tanpa internet.
- Bahasa antarmuka Indonesia; angka memakai format `id-ID` (koma desimal). Istilah yang dipakai: "wallet", "wallet testnet", "ETH testnet".

Tangkapan layar ada di `docs/tangkapan-layar/`. Semuanya diambil di jaringan Hardhat lokal dengan data contoh dari `scripts/seed.ts`, bukan data penelitian. `detail-dicairkan.png` dan `detail-gagal-refund.png` dibuka dengan `?kampanye=2` dan `?kampanye=1`.
