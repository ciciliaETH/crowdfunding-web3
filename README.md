# Buku Kas Terbuka: crowdfunding donasi di Ethereum Sepolia

Prototipe skripsi "Rancang Bangun Aplikasi Crowdfunding Terdesentralisasi Berbasis Website dengan Menggunakan Teknologi Blockchain" (Naufal Ahmad Fadillah, Sistem Informasi UNSIKA).

Aplikasi terdiri atas satu smart contract (`contracts/Crowdfunding.sol`) dan satu halaman web (`web/`). Semua data uang (target, dana terkumpul, donasi per alamat, status) hanya disimpan di kontrak. Halaman web membaca data itu langsung dari jaringan, sehingga angka di layar dapat dicocokkan dengan Etherscan.

![Tampilan halaman](docs/tangkapan-layar/desktop-atas.png)

## Versi yang sudah berjalan

| | |
|---|---|
| Halaman web | https://crowdfunding-skripsi.vercel.app |
| Kontrak (Sepolia, chain ID 11155111) | [`0x0dBf067CaD808c78C4554d93e223602457835cC4`](https://sepolia.etherscan.io/address/0x0dBf067CaD808c78C4554d93e223602457835cC4) |
| Blok deploy | 12261089 (3 Desember 2026) |
| Kode sumber terverifikasi | [Sourcify](https://sourcify.dev/server/repo-ui/11155111/0x0dBf067CaD808c78C4554d93e223602457835cC4), [Blockscout](https://eth-sepolia.blockscout.com/address/0x0dBf067CaD808c78C4554d93e223602457835cC4#code); Etherscan menyusul setelah ada API key |
| Transaksi bukti | `docs/bukti-uji/sepolia-transaksi.md`, ringkasan gas dan penelusuran di `docs/PENGUJIAN.md` |

Halaman web hanya menampilkan satu kampanye dalam satu layar: No. 007 "Rak dan buku untuk taman baca RW 05" (`CAMPAIGN_BY_CONTRACT` di `web/src/lib/config.ts`). Kampanye lain tetap bisa dibuka dengan alamat `?kampanye=N`, misalnya `?kampanye=1` sampai `?kampanye=3` untuk kampanye pemeriksaan alur yang menjadi bukti Bab 4. Formulir pembuatan kampanye ada di halaman terpisah `/buat` (tautan "Buat kampanye" di kaki halaman). Kampanye No. 004–007 dibuat dengan skrip `npm run kampanye:sepolia` (`scripts/kampanye-sepolia.ts`). Semuanya memakai ETH testnet dan tidak mewakili lembaga nyata.

Untuk mencoba, buka halaman web di Chrome yang memasang MetaMask, pilih jaringan Sepolia, dan pakai wallet testnet berisi ETH testnet (cara mendapatkannya ada di panduan Sepolia).

## Aturan yang ditegakkan kontrak

| Aturan | Cara penegakan |
|---|---|
| Model *all-or-nothing* | `withdraw` hanya bila `raised >= target`; `refund` hanya bila tenggat lewat dan `raised < target` |
| Dana langsung ke penerima manfaat (N2) | Alamat `beneficiary` dicatat saat kampanye dibuat dan terpisah dari `creator`; pembuat hanya memicu pencairan |
| Batas biaya operasional 10% (N1) | `feeBps <= 1000` saat `createCampaign`; pembagian `fee = raised * feeBps / 10000` dihitung kontrak saat `withdraw` |
| Hanya pembuat yang dapat mencairkan | `msg.sender == creator`, selain itu `NotCreator` |
| Pencairan dan refund hanya sekali | status diubah ke `Withdrawn` sebelum transfer; kontribusi donatur dinolkan sebelum transfer |
| Tahan *reentrancy* | pola *checks-effects-interactions* + `nonReentrant` (OpenZeppelin `ReentrancyGuard`) |
| Jejak publik | event `CampaignCreated`, `Donated`, `Withdrawn` (memuat dana bersih dan biaya secara terpisah), `Refunded` |
| Tanpa admin | kontrak tidak punya pemilik dan tidak bisa di-*upgrade*; aturan kampanye tidak dapat diubah setelah dibuat |

Fungsi: `createCampaign`, `donate`, `withdraw`, `refund`, dan fungsi baca `getCampaign`, `contributionOf`, `phaseOf`, `previewSplit`, `campaignCount`. Custom error: `InvalidTarget`, `InvalidDeadline`, `InvalidBeneficiary`, `InvalidOpsWallet`, `FeeTooHigh`, `InvalidTitle`, `DescriptionTooLong`, `CampaignNotFound`, `ZeroDonation`, `CampaignEnded`, `CampaignNotActive`, `NotCreator`, `TargetNotReached`, `RefundNotAvailable`, `NothingToRefund`, `TransferFailed`.

## Stack

| Komponen | Versi |
|---|---|
| Solidity | 0.8.28 (optimizer 200 runs, EVM cancun) |
| OpenZeppelin Contracts | 5.6.1 (`ReentrancyGuard`) |
| Hardhat | 3.24.0 + `hardhat-toolbox-mocha-ethers` 4.0.0 (Mocha, Chai, Ignition, verify) |
| ethers.js | 6.17.0 (kontrak, uji, dan frontend) |
| Frontend | React 19.3 + Vite 8.4 + TypeScript |
| Huruf | IBM Plex Sans dan IBM Plex Mono (di-*bundle* lewat Fontsource, tidak bergantung internet saat demo) |
| Node.js | 22 LTS |
| Jaringan | Sepolia (uji publik) dan Hardhat lokal (pengembangan) |
| Penyimpanan metadata | judul dan deskripsi pendek disimpan di kontrak; tidak ada server, basis data, atau IPFS |

## Menjalankan di komputer sendiri (jaringan lokal)

```bash
npm install
npm test                 # 31 uji unit
npm run coverage         # cakupan kode
npm run gas              # laporan gas per fungsi

# terminal 1
npx hardhat node

# terminal 2
npm run deploy:local                              # alamat kontrak tampil di terminal
CONTRACT_ADDRESS=0x5FbD...0aa3 npm run seed:local # opsional: 4 kampanye contoh
npm run export-abi

cd web
npm install
cp .env.example .env.local   # isi VITE_CHAIN_ID=31337, VITE_CONTRACT_ADDRESS, VITE_RPC_URL=http://127.0.0.1:8545
npm run dev
```

Di MetaMask, tambahkan jaringan `http://127.0.0.1:8545` (chain ID 31337) dan impor salah satu akun uji yang dicetak `npx hardhat node`. Akun-akun itu kuncinya publik, jadi jangan pernah dipakai di jaringan lain.

Bila jaringan memblokir unduhan compiler, isi variabel `SOLC_PATH` dengan jalur binari `solc` 0.8.28 lokal.

## Deploy ke Sepolia

Panduan langkah demi langkah (MetaMask, faucet, API key Etherscan) ada di [docs/PANDUAN_SEPOLIA_MAC.md](docs/PANDUAN_SEPOLIA_MAC.md). Setelah punya akun uji bersaldo SepoliaETH dan API key Etherscan, cukup:

```bash
npm run sepolia
```

Perintah itu (`scripts/sepolia.sh`) menyimpan kunci ke keystore Hardhat yang terenkripsi (hanya pada run pertama), men-deploy dan memverifikasi kontrak, membuat enam transaksi bukti (`scripts/bukti-sepolia.ts`, hasilnya di `docs/bukti-uji/sepolia-transaksi.md`), lalu mengisi `web/.env.local` dan membangun halaman web. RPC bawaan adalah RPC publik `https://ethereum-sepolia-rpc.publicnode.com`; ganti dengan `SEPOLIA_RPC_URL=<url> npm run sepolia` bila perlu.

Gunakan akun MetaMask khusus uji, terpisah dari akun pribadi. Kunci privat diketik sendiri di Terminal dan tidak disimpan dalam bentuk teks biasa.

## Struktur

```
contracts/Crowdfunding.sol         kontrak utama
contracts/mocks/                   kontrak penyerang dan penerima penolak, hanya untuk uji
test/Crowdfunding.ts               31 uji unit (UT-01 s.d. UT-20)
ignition/modules/Crowdfunding.ts   modul deploy
scripts/seed.ts                    data contoh untuk jaringan lokal
scripts/sepolia.sh                 deploy Sepolia satu perintah (npm run sepolia)
scripts/bukti-sepolia.ts           transaksi bukti di Sepolia untuk Bab 4
scripts/export-abi.mjs             salin ABI ke web/src/lib/abi.json
web/                               halaman web satu halaman (React + ethers)
docs/PENGUJIAN.md                  hasil uji unit, cakupan, gas, Slither, black box
docs/DESAIN.md                     arah desain antarmuka dan referensinya
docs/bukti-uji/                    keluaran mentah terminal dan tangkapan layar uji
docs/tangkapan-layar/              tangkapan layar antarmuka (jaringan lokal)
```

Versi lama (React 16 + web3.js, kontrak `Funding` satu kampanye di Goerli) ada di riwayat git sebelum commit perombakan ini.

## Batasan

ETH testnet Sepolia tidak bernilai uang. Aset kripto bukan alat pembayaran yang sah di Indonesia, dan penggalangan donasi publik memerlukan izin PUB; keduanya di luar cakupan prototipe. Data di blockchain bersifat publik dan permanen, maka judul dan deskripsi kampanye tidak boleh memuat data pribadi.
