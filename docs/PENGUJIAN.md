# Hasil pengujian (bahan Bab 4)

Semua angka di bawah berasal dari keluaran perintah yang tersimpan di `docs/bukti-uji/`. Pengujian dijalankan pada 2 Desember 2026 di jaringan Hardhat lokal (EDR, simulasi L1). Data Sepolia (bagian 3 dan 6) berasal dari deploy dan transaksi bukti yang dijalankan Naufal dari laptopnya pada 3 Desember 2026 dengan `npm run sepolia`; rincian mentah ada di `docs/bukti-uji/sepolia-transaksi.md`.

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

### Gas di Sepolia

Angka berikut adalah `gasUsed` dari *receipt* transaksi Sepolia (kontrak `0x0dBf067CaD808c78C4554d93e223602457835cC4`, blok deploy 12261089).

| Fungsi | Hash transaksi Sepolia | Blok | gasUsed | Gas lokal (pembanding) |
|---|---|---|---|---|
| deploy | [0x98c3a183c1…](https://sepolia.etherscan.io/tx/0x98c3a183c1705120fd4440f62aed1c78eef3624fe3cff3bc7c34a86b0e227751) | 12261089 | 8.744.900 | 1.254.184 |
| `createCampaign` (kampanye A) | [0x2041ee6be4…](https://sepolia.etherscan.io/tx/0x2041ee6be4387717377bcd93bab0e59ce67a339be0a169a2d31c4003fc88340c) | 12261115 | 1.139.316 | 170.443–208.534 |
| `createCampaign` (kampanye B) | [0xe49fde56be…](https://sepolia.etherscan.io/tx/0xe49fde56be4010ac6634688381c5d245f6932de9165c0c8f1a7f5102ab655779) | 12261119 | 1.028.820 | 170.443–208.534 |
| `donate` (kampanye A) | [0x285500e030…](https://sepolia.etherscan.io/tx/0x285500e030f6f747a141a76c117c4e8540fa02f4f15ad18177aefb4303a4df93) | 12261117 | 248.873 | 38.633–72.833 |
| `donate` (kampanye B) | [0x6a6fcd5d4c…](https://sepolia.etherscan.io/tx/0x6a6fcd5d4c383debe349de1319890fa0ab0289160d4f28c8f392261a51c4d1f7) | 12261120 | 248.873 | 38.633–72.833 |
| `withdraw` | [0xdef4e67559…](https://sepolia.etherscan.io/tx/0xdef4e67559c5dc7092e97d98e31f01c1e8d38e741fc0bd9338e0a120fd385d71) | 12261118 | 435.797 | 52.404–61.997 |
| `refund` | [0x2a1b317b59…](https://sepolia.etherscan.io/tx/0x2a1b317b594ebf45a3eeed757fd1c0cfe4347da2fa92af2077e5a9e1eb31e782) | 12261132 | 159.386 | 47.340–67.482 |

Gas di Sepolia sekitar 3 sampai 7 kali angka lokal, padahal bytecode yang dijalankan sama. Jaringan lokal memakai aturan gas EVM `cancun` (sesuai `hardhat.config.ts`), sedangkan Sepolia sudah memakai aturan *hard fork* yang lebih baru. Dugaan terkuat adalah perubahan harga gas pada *hard fork* Glamsterdam yang sudah aktif di Sepolia; dugaan ini didukung log transfer ETH dari alamat sistem `0xff…fe` yang muncul di *receipt* `withdraw`, fitur yang tidak ada di `cancun`. Sumber yang ditemukan baru berita sekunder, jadi di naskah tulis sebagai kemungkinan dan cari rujukan primer (EIP terkait) sebelum dipakai: `[RUJUKAN?: perubahan harga gas Glamsterdam di Sepolia]`. Biaya dalam ETH testnet sangat kecil karena harga gas Sepolia rendah (0,000000016 sampai 1 gwei), misalnya deploy hanya 0,0000000001399184 ETH testnet.

Kedua `donate` mendapat `gasUsed` sama persis (248.873) karena keduanya donasi pertama dari alamat yang sama ke kampanye baru, sehingga menulis slot penyimpanan yang sama jenisnya.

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
| 2 | Donasi | 0,25 ETH ke kampanye #4 (berjalan) | Transaksi tercatat, angka bertambah | "Tercatat di blok 17.", terkumpul naik, baris baru di "Donasi terbaru" | Sesuai |
| 3 | Donasi tanpa wallet | Pengunjung punya MetaMask tetapi belum menyambungkan wallet | Diarahkan untuk menyambungkan wallet, tidak ada transaksi | Kotak donasi menampilkan langkah 1–4 (MetaMask selesai, Wallet aktif) dan satu tombol "Connect account"; formulir jumlah belum muncul | Sesuai |
| 4 | Pencairan | Akun donatur (bukan penggalang) membuka kampanye #3 yang target penuh (`?kampanye=3`) | Tidak dapat mencairkan | Bagian "Cairkan dana" tidak ditampilkan sama sekali; yang tampil hanya kotak donasi | Sesuai |
| 5 | Pencairan | Akun penggalang, kampanye #3 target penuh, tombol "Cairkan ke penerima" | Dana cair ke penerima | "Berhasil, tercatat di blok 18.", label status berubah menjadi "Sudah cair" | Sesuai |
| 6 | Tarik kembali donasi | Donatur kampanye gagal #1, tombol "Tarik kembali 0,15 ETH" | Donasi kembali | "Berhasil, tercatat di blok 19.", baris "Dikembalikan" di "Donasi terbaru" | Sesuai |
| 7 | Tarik kembali donasi | Donatur yang sama membuka kampanye itu lagi | Tidak dapat menarik lagi | Tombol tarik tidak ditampilkan, keterangan "Wallet ini tidak punya donasi yang perlu ditarik di kampanye ini." | Sesuai |
| 8 | Mulai kampanye | Halaman `/buat`, semua kolom salah (nama kosong, alamat `0x123`, target 0, potongan 12%) | Ditolak per kolom | "Nama kampanye wajib diisi.", "Alamat ini tidak valid…", "Target harus berupa angka lebih dari 0.", "Potongan operasional hanya boleh 0 sampai 10.", "Potongan di atas 0% perlu alamat wallet operasional."; tidak ada transaksi | Sesuai |
| 9 | Mulai kampanye | Halaman `/buat`, data valid, target 1 ETH, potongan 7,5% | Kampanye baru tercatat dan bisa dibuka | "Berhasil, tercatat di blok 20.", muncul pesan "Kampanye No. 005 … sudah terbit." dengan tautan "Buka kampanye" ke `/?kampanye=5`, yang menampilkan status Berjalan dan biaya operasional 7,5% | Sesuai |
| 10 | Pesan galat kontrak | Memanggil kontrak langsung melewati validasi formulir: donasi ke kampanye gagal, `withdraw` sebelum target, `refund` kampanye berjalan, donasi ke ID 99, potongan 15% | Pesan bahasa Indonesia sesuai custom error | "Kampanye ini sudah selesai, jadi tidak menerima transaksi lagi.", "Target belum penuh, jadi dana belum bisa dicairkan.", "Donasi baru bisa ditarik kembali bila tenggat sudah lewat dan target tidak penuh.", "Kampanye tidak ditemukan.", "Tenggat harus setelah hari ini dan paling lama 365 hari dari sekarang." | Sesuai (no. 5: kontrak memeriksa tenggat lebih dulu daripada potongan) |
| 11 | Donasi tanpa MetaMask | Peramban tanpa ekstensi wallet | Diarahkan memasang MetaMask | Kotak donasi menampilkan langkah 1 aktif, tombol "Pasang MetaMask" ke metamask.io, dan tautan "Sudah terpasang? Muat ulang halaman" | Sesuai |
| 12 | Network salah | Wallet tersambung ke network lain (chain ID 1) | Diarahkan pindah network | Langkah 3 aktif dengan tombol "Pindah ke {network}"; setelah ditekan, formulir jumlah donasi muncul | Sesuai |
| 13 | Saldo nol | Wallet tersambung dengan saldo 0 | Diarahkan ke faucet | Langkah 4 aktif, tautan Google Cloud Faucet dan Sepolia PoW Faucet, tombol "Sudah dapat, cek saldo lagi" | Sesuai |
| 14 | Donasi melebihi saldo | Jumlah lebih besar dari saldo wallet | Ditolak sebelum MetaMask terbuka | "Saldo Anda … ETH testnet. Sisakan sedikit untuk biaya gas.", tidak ada transaksi | Sesuai |

Uji no. 1–9 dan 11–14 diulang pada 4 Desember 2026 pada antarmuka versi 6: halaman utama menampilkan satu kampanye dalam satu layar, kampanye lain dibuka lewat `?kampanye=N`, dan formulir pembuatan kampanye ada di halaman terpisah `/buat` yang ditautkan dari kaki halaman. Nomor blok 17–20 sama dengan putaran sebelumnya karena jaringan lokal di-reset dan diisi data contoh yang sama. Uji no. 10 tidak diulang karena kode penerjemah pesan galat (`web/src/lib/chain.ts`) tidak berubah. Tangkapan layar: `docs/bukti-uji/black-box-lokal/`.

Yang belum diuji dan perlu diulang Naufal di Sepolia dengan MetaMask asli: koneksi dan penolakan tanda tangan di MetaMask, berpindah jaringan yang salah, tampilan tanpa ekstensi wallet, dan kecocokan angka dengan Etherscan.

## 6. Penelusuran transparansi (Sepolia)

| Aksi di aplikasi | Hash transaksi | Event di tab Logs Etherscan | Nilai di aplikasi = nilai di Etherscan? |
|---|---|---|---|
| Buat kampanye B | [0xe49fde56be…](https://sepolia.etherscan.io/tx/0xe49fde56be4010ac6634688381c5d245f6932de9165c0c8f1a7f5102ab655779) | `CampaignCreated` | Ya: kampanye 003 "Uji Sepolia B" tampil di aplikasi dengan hash yang sama |
| Donasi 0,001 ETH ke B | [0x6a6fcd5d4c…](https://sepolia.etherscan.io/tx/0x6a6fcd5d4c383debe349de1319890fa0ab0289160d4f28c8f392261a51c4d1f7) | `Donated` | Ya: jurnal aplikasi mencatat donasi 0,001 dengan hash yang sama |
| Pencairan kampanye A | [0xdef4e67559…](https://sepolia.etherscan.io/tx/0xdef4e67559c5dc7092e97d98e31f01c1e8d38e741fc0bd9338e0a120fd385d71) | `Withdrawn`: net 0,0019 ETH ke `0xD691…2e47`, fee 0,0001 ETH ke `0x588d…D470` | Event cocok dengan pembagian 95/5 dari 0,002 ETH; tampilan di aplikasi [ISI: dicek Naufal] |
| Refund B | [0x2a1b317b59…](https://sepolia.etherscan.io/tx/0x2a1b317b594ebf45a3eeed757fd1c0cfe4347da2fa92af2077e5a9e1eb31e782) | `Refunded` | Ya: jurnal aplikasi mencatat "Dikembalikan" 0,001 dengan hash yang sama |

Pencocokan di atas dilakukan pada 3 Desember 2026 dengan membuka https://crowdfunding-skripsi.vercel.app dan halaman transaksi Etherscan berdampingan. Untuk Bab 4, Naufal perlu mengulanginya sendiri dan mengambil tangkapan layar pasangan aplikasi dan Etherscan.

Alamat kontrak: `0x0dBf067CaD808c78C4554d93e223602457835cC4` ([Etherscan](https://sepolia.etherscan.io/address/0x0dBf067CaD808c78C4554d93e223602457835cC4)). Status verified: berhasil di [Sourcify](https://sourcify.dev/server/repo-ui/11155111/0x0dBf067CaD808c78C4554d93e223602457835cC4) dan [Blockscout](https://eth-sepolia.blockscout.com/address/0x0dBf067CaD808c78C4554d93e223602457835cC4#code); verifikasi Etherscan belum, menunggu API key Etherscan (`npx hardhat verify --network sepolia 0x0dBf067CaD808c78C4554d93e223602457835cC4`).

Catatan: run pertama skrip bukti terhenti setelah membuat kampanye ID 1 ([0x06933272ca…](https://sepolia.etherscan.io/tx/0x06933272ca9435b846ee6d9b1fe26ae1925fa13711a48840b346b02be7febdf8)) karena node RPC publik menjawab `campaignCount()` dengan data blok lama, sehingga donasi dikirim ke ID 0 dan ditolak `CampaignNotFound(0)`. Skrip diubah agar membaca ID dari event `CampaignCreated`; run kedua (kampanye 2 dan 3) berhasil. Kampanye 1 tetap ada di kontrak tanpa donasi, karena data di blockchain tidak dapat dihapus.

## 7. Catatan perbaikan selama pengembangan

Temuan berikut muncul saat pengujian dan sudah diperbaiki di kode. Catatan ini disusun dari proses pengembangan bersama asisten; sesuaikan dengan pengalaman Naufal sendiri sebelum dipakai di Bab 4.

1. Laporan cakupan pertama 98,44% baris: cabang `phaseOf` untuk status `Failed` yang sudah tersimpan belum pernah diuji. Ditambahkan pemeriksaan fase pada UT-14, cakupan menjadi 100%.
2. Uji *reentrancy* pada `withdraw` versi pertama tidak menguji apa pun karena kontrak penyerang bukan pembuat kampanye sehingga langsung ditolak `NotCreator`. Kontrak penyerang diberi fungsi untuk membuat kampanyenya sendiri agar panggilan ulang benar-benar terjadi (UT-17b).
3. Pada uji antarmuka, kampanye yang sudah lewat tenggat masih bertuliskan "4 menit lagi" karena halaman memakai jam perangkat, sedangkan kontrak memakai waktu blok. Halaman diubah agar memakai timestamp blok terakhir sebagai acuan waktu.
4. Panel kampanye gagal sempat menampilkan "Rincian bila dicairkan sekarang", padahal kampanye gagal tidak dapat dicairkan. Panel diganti menjadi rincian dana yang sudah dan belum dikembalikan.
5. RPC publik Sepolia membatasi rentang blok `eth_getLogs`. Pembacaan event dibuat bertahap per 45.000 blok dan otomatis memperkecil rentang bila ditolak.
