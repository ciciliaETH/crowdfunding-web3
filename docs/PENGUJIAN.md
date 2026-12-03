# Hasil pengujian (bahan Bab 4)

Semua angka di bawah berasal dari keluaran perintah yang tersimpan di `docs/bukti-uji/`. Pengujian dijalankan pada 2 Desember 2026 di jaringan Hardhat lokal (EDR, simulasi L1). Data Sepolia (alamat kontrak, hash transaksi, `gasUsed` dari *receipt*) belum ada karena kontrak belum di-deploy; tempatnya ditandai `[ISI]`.

Lingkungan: Node.js 22.23, Hardhat 3.24.0, solc 0.8.28 (optimizer 200 runs), OpenZeppelin Contracts 5.6.1, ethers 6.17.0, Slither 0.11.6.

## 1. Uji unit smart contract

Perintah: `npm test` (berkas `test/Crowdfunding.ts`). Hasil: **31 dari 31 kasus lulus, 0 gagal.**

| ID | Skenario | Hasil yang diharapkan | Status |
|---|---|---|---|
| UT-01 | Buat kampanye dengan parameter valid | Data tersimpan, event `CampaignCreated` dengan argumen benar, fase `Open` | Lulus |
| UT-02 | Target 0 | Ditolak `InvalidTarget` | Lulus |
| UT-03 | Tenggat di masa lalu, dan tenggat sama dengan waktu blok | Ditolak `InvalidDeadline` | Lulus |
| UT-03b | Tenggat lebih dari 365 hari | Ditolak `InvalidDeadline` | Lulus |
| UT-04 | Biaya 1.001 bps; biaya tepat 1.000 bps | 1.001 ditolak `FeeTooHigh(1001, 1000)`; 1.000 diterima | Lulus |
| UT-05 | Penerima manfaat alamat nol | Ditolak `InvalidBeneficiary` | Lulus |
| UT-05b | Biaya > 0 tanpa wallet operasional; biaya 0 dengan wallet terisi | Ditolak `InvalidOpsWallet`; bila biaya 0, wallet disimpan sebagai alamat nol | Lulus |
| UT-05c | Judul kosong, judul 81 karakter, deskripsi 1.001 karakter | Ditolak `InvalidTitle` / `DescriptionTooLong` | Lulus |
| UT-06 | Donasi valid berulang dari dua donatur | `raised`, kontribusi per alamat, dan saldo kontrak bertambah tepat; event `Donated` | Lulus |
| UT-07 | Donasi 0 ETH | Ditolak `ZeroDonation` | Lulus |
| UT-08 | Donasi tepat pada tenggat, lalu sesudahnya | Tepat tenggat diterima; sesudahnya ditolak `CampaignEnded` | Lulus |
| UT-08b | Donasi melebihi target sebelum tenggat | Diterima, fase menjadi `Funded` | Lulus |
| UT-09 | Donasi ke ID 99 dan ID 0 | Ditolak `CampaignNotFound` | Lulus |
| UT-10 | `withdraw` oleh akun asing dan oleh penerima manfaat | Ditolak `NotCreator` | Lulus |
| UT-11 | `withdraw` saat terkumpul 1,99 dari 2 ETH | Ditolak `TargetNotReached` | Lulus |
| UT-12 | `withdraw` 2 ETH dengan biaya 5% | Penerima manfaat +1,9 ETH, wallet operasional +0,1 ETH, kontrak −2 ETH, event `Withdrawn`, status `Withdrawn` | Lulus |
| UT-12b | `withdraw` dengan biaya 0% | Seluruh dana ke penerima manfaat | Lulus |
| UT-12c | `withdraw` setelah tenggat bila target tercapai | Diterima | Lulus |
| UT-13 | `withdraw` kedua kali | Ditolak `CampaignNotActive` | Lulus |
| UT-13b | Penerima manfaat berupa kontrak yang menolak ETH | Seluruh transaksi dibatalkan `TransferFailed`, status tetap `Active` | Lulus |
| UT-14 | `refund` saat kampanye gagal (dua donatur) | Jumlah kembali persis, event `Refunded`, status `Failed`, saldo kontrak akhirnya 0 | Lulus |
| UT-15 | `refund` kedua kali | Ditolak `NothingToRefund` | Lulus |
| UT-15b | `refund` oleh akun yang tidak berdonasi | Ditolak `NothingToRefund` | Lulus |
| UT-16 | `refund` saat target tercapai, sebelum dan sesudah pencairan | Ditolak `RefundNotAvailable` | Lulus |
| UT-16b | `refund` sebelum tenggat dan tepat pada tenggat | Ditolak `RefundNotAvailable` | Lulus |
| UT-16c | `withdraw` setelah kampanye berstatus gagal | Ditolak `CampaignNotActive` | Lulus |
| UT-17a | Serangan *reentrancy* lewat `refund` | Panggilan ulang gagal; penyerang hanya menerima donasinya sendiri; dana donatur lain utuh | Lulus |
| UT-17b | Serangan *reentrancy* lewat `withdraw` (penyerang sebagai pembuat dan penerima manfaat) | Panggilan ulang gagal; dana kampanye lain utuh | Lulus |
| UT-18 | Donasi setelah status `Withdrawn` | Ditolak `CampaignNotActive` | Lulus |
| UT-19 | Invarian: saldo kontrak = Σ(raised − refunded) kampanye yang belum dicairkan, diperiksa setelah donasi, pencairan, dan refund pada tiga kampanye | Selalu sama | Lulus |
| UT-20 | Fungsi baca dengan ID yang tidak ada | Ditolak `CampaignNotFound` | Lulus |

Catatan: UT-19 adalah uji invarian berbasis skenario tetap, bukan *fuzzing* acak.

## 2. Cakupan kode

Perintah: `npm run coverage` (keluaran: `docs/bukti-uji/coverage.txt`; laporan HTML dibuat di `coverage/html`).

| Berkas | Baris | Pernyataan |
|---|---|---|
| `contracts/Crowdfunding.sol` | 100% (64 dari 64 baris) | 100% |
| `contracts/mocks/ReentrancyAttacker.sol` | 100% | 100% |

Pengukur cakupan bawaan Hardhat 3 hanya melaporkan baris dan pernyataan; cakupan cabang dan fungsi tidak dilaporkan.

## 3. Gas (jaringan lokal)

Perintah: `npm run gas` (keluaran lengkap: `docs/bukti-uji/gas-lokal.txt`). Angka adalah gas per pemanggilan selama uji unit, termasuk variasi kondisi (misalnya donasi pertama ke kampanye lebih mahal daripada donasi berikutnya dari alamat yang sama).

| Fungsi | Min | Rata-rata | Median | Maks | Jumlah panggilan |
|---|---|---|---|---|---|
| `createCampaign` | 170.443 | 190.307 | 187.826 | 208.534 | 12 |
| `donate` | 38.633 | 65.886 | 72.833 | 72.833 | 32 |
| `withdraw` | 52.404 | 60.269 | 61.997 | 61.997 | 7 |
| `refund` | 47.340 | 60.768 | 67.482 | 67.482 | 6 |
| Deploy kontrak | 1.254.184 | | | | |

Ukuran bytecode: 5.449 byte. Biaya `createCampaign` bergantung pada panjang judul dan deskripsi karena keduanya disimpan di kontrak.

Untuk Bab 4, angka utama sebaiknya `gasUsed` dari *receipt* transaksi Sepolia:

| Fungsi | Hash transaksi Sepolia | gasUsed |
|---|---|---|
| deploy | [ISI] | [ISI] |
| `createCampaign` | [ISI] | [ISI] |
| `donate` | [ISI] | [ISI] |
| `withdraw` | [ISI] | [ISI] |
| `refund` | [ISI] | [ISI] |

## 4. Analisis statis Slither

Perintah: `slither contracts/Crowdfunding.sol --solc-remaps "@openzeppelin/=node_modules/@openzeppelin/" --filter-paths node_modules` (keluaran: `docs/bukti-uji/slither.txt`). Hasil: 102 detektor, 6 temuan.

| Detektor | Tingkat | Lokasi | Tindak lanjut |
|---|---|---|---|
| `arbitrary-send-eth` | High (keyakinan Medium) | `_send()` baris 261–264 | Diperiksa, dinilai *false positive*. `_send` hanya dipanggil dengan tiga tujuan: `beneficiary` dan `opsWallet` yang dikunci saat kampanye dibuat (bukan masukan pemanggil `withdraw`), serta `msg.sender` pada `refund` dengan jumlah sebesar kontribusinya sendiri. Pemanggil `withdraw` dibatasi `NotCreator`. Dibuktikan oleh UT-10, UT-12, UT-14, UT-15b, UT-17a/b |
| `timestamp` (4 temuan) | Low | `createCampaign`, `donate`, `refund`, `phaseOf` | Diterima. Tenggat memang berbasis waktu; validator hanya dapat menggeser timestamp beberapa detik, tidak berarti untuk tenggat berskala hari |
| `low-level-calls` | Informational | `_send()` | Diterima. `call` dipakai sesuai anjuran (bukan `transfer` yang dibatasi 2.300 gas), hasilnya diperiksa dan gagal dengan `TransferFailed`; dilindungi `nonReentrant` dan pola CEI |

Tidak ada temuan High yang belum ditangani.

## 5. Black box (antarmuka, jaringan lokal)

Dijalankan otomatis dengan Playwright (Chromium) terhadap halaman web yang tersambung ke node Hardhat lokal. Wallet disimulasikan dengan penyedia EIP-1193 sederhana yang meneruskan permintaan ke node lokal, **bukan MetaMask**. Tangkapan layar: `docs/bukti-uji/black-box-lokal/`.

| No | Fitur | Masukan / skenario | Hasil yang diharapkan | Hasil sistem | Kesimpulan |
|---|---|---|---|---|---|
| 1 | Donasi | Jumlah 0 | Ditolak di formulir | Pesan "Jumlah donasi harus lebih dari 0.", tidak ada transaksi | Sesuai |
| 2 | Donasi | 0,25 ETH ke kampanye #4 (berjalan) | Transaksi tercatat, angka bertambah | "Tercatat di blok 17.", terkumpul naik, baris baru di riwayat | Sesuai |
| 3 | Donasi tanpa wallet | Pengunjung belum menyambungkan wallet | Tombol donasi tidak dapat dipakai | Tombol "Kirim donasi" nonaktif, keterangan "Sambungkan wallet dulu untuk berdonasi." | Sesuai |
| 4 | Pencairan | Akun donatur (bukan penggalang) membuka kampanye yang target penuh | Tidak dapat mencairkan | Tombol "Cairkan dana" nonaktif, keterangan "Hanya penggalang kampanye ini yang bisa mencairkan dana." | Sesuai |
| 5 | Pencairan | Akun penggalang, kampanye #3 target penuh | Dana cair ke penerima | "Tercatat di blok 18.", stempel berubah menjadi SUDAH CAIR | Sesuai |
| 6 | Tarik kembali donasi | Donatur kampanye gagal #1 | Donasi kembali | "Tercatat di blok 19.", baris "Dikembalikan" di riwayat | Sesuai |
| 7 | Tarik kembali donasi | Donatur yang sama mencoba lagi | Tidak dapat menarik lagi | Donasi tercatat 0 ETH, tombol "Tarik donasi saya" nonaktif | Sesuai |
| 8 | Mulai kampanye | Semua kolom salah (nama kosong, alamat `0x123`, target 0, potongan 12%) | Ditolak per kolom | "Nama kampanye wajib diisi.", "Alamat ini tidak valid…", "Target harus berupa angka lebih dari 0.", "Potongan operasional hanya boleh 0 sampai 10.", "Potongan di atas 0% perlu alamat wallet operasional."; tidak ada transaksi | Sesuai |
| 9 | Mulai kampanye | Data valid, potongan 7,5% | Kampanye baru muncul | "Tercatat di blok 20.", kampanye #005 muncul di urutan teratas | Sesuai |
| 10 | Pesan galat kontrak | Memanggil kontrak langsung melewati validasi formulir: donasi ke kampanye gagal, `withdraw` sebelum target, `refund` kampanye berjalan, donasi ke ID 99, potongan 15% | Pesan bahasa Indonesia sesuai custom error | "Kampanye ini sudah selesai, jadi tidak menerima transaksi lagi.", "Target belum penuh, jadi dana belum bisa dicairkan.", "Donasi baru bisa ditarik kembali bila tenggat sudah lewat dan target tidak penuh.", "Kampanye tidak ditemukan.", "Tenggat harus setelah hari ini dan paling lama 365 hari dari sekarang." | Sesuai (no. 5: kontrak memeriksa tenggat lebih dulu daripada potongan) |

Uji ini diulang pada 3 Desember 2026 setelah teks antarmuka ditulis ulang; nomor blok sama karena jaringan lokal di-reset dan diisi data contoh yang sama.

Yang belum diuji dan perlu diulang Naufal di Sepolia dengan MetaMask asli: koneksi dan penolakan tanda tangan di MetaMask, berpindah jaringan yang salah, tampilan tanpa ekstensi wallet, dan kecocokan angka dengan Etherscan.

## 6. Penelusuran transparansi (Sepolia)

| Aksi di aplikasi | Hash transaksi | Event di tab Logs Etherscan | Nilai di aplikasi = nilai di Etherscan? |
|---|---|---|---|
| Buat kampanye | [ISI] | `CampaignCreated` | [ISI] |
| Donasi | [ISI] | `Donated` | [ISI] |
| Pencairan | [ISI] | `Withdrawn` (net + fee) | [ISI] |
| Refund | [ISI] | `Refunded` | [ISI] |

Alamat kontrak: [ISI]. Status verified: [ISI].

## 7. Catatan perbaikan selama pengembangan

Temuan berikut muncul saat pengujian dan sudah diperbaiki di kode. Catatan ini disusun dari proses pengembangan bersama asisten; sesuaikan dengan pengalaman Naufal sendiri sebelum dipakai di Bab 4.

1. Laporan cakupan pertama 98,44% baris: cabang `phaseOf` untuk status `Failed` yang sudah tersimpan belum pernah diuji. Ditambahkan pemeriksaan fase pada UT-14, cakupan menjadi 100%.
2. Uji *reentrancy* pada `withdraw` versi pertama tidak menguji apa pun karena kontrak penyerang bukan pembuat kampanye sehingga langsung ditolak `NotCreator`. Kontrak penyerang diberi fungsi untuk membuat kampanyenya sendiri agar panggilan ulang benar-benar terjadi (UT-17b).
3. Pada uji antarmuka, kampanye yang sudah lewat tenggat masih bertuliskan "4 menit lagi" karena halaman memakai jam perangkat, sedangkan kontrak memakai waktu blok. Halaman diubah agar memakai timestamp blok terakhir sebagai acuan waktu.
4. Panel kampanye gagal sempat menampilkan "Rincian bila dicairkan sekarang", padahal kampanye gagal tidak dapat dicairkan. Panel diganti menjadi rincian dana yang sudah dan belum dikembalikan.
5. RPC publik Sepolia membatasi rentang blok `eth_getLogs`. Pembacaan event dibuat bertahap per 45.000 blok dan otomatis memperkecil rentang bila ditolak.
