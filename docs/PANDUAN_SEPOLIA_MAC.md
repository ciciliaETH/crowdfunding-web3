# Panduan deploy ke Sepolia (MacBook Air M4)

Waktu total sekitar 30–45 menit, kebanyakan menunggu faucet dan instalasi. Langkah 1–5 cukup dilakukan sekali.

Gambaran singkatnya: Anda butuh (a) wallet MetaMask khusus testnet, (b) sedikit SepoliaETH gratis, (c) API key Etherscan gratis, lalu (d) menjalankan **satu perintah** `npm run sepolia`. Perintah itu men-deploy kontrak, memverifikasinya di Etherscan, membuat transaksi bukti untuk Bab 4, dan menyiapkan halaman web.

> Aturan keamanan: kunci privat dan seed phrase **hanya** diketik di Terminal Mac Anda sendiri. Jangan dikirim ke chat, WhatsApp, atau siapa pun, termasuk Claude.

## 1. Pasang Node.js

1. Buka https://nodejs.org, unduh versi **LTS** untuk macOS (file `.pkg`), lalu pasang seperti aplikasi biasa.
2. Buka aplikasi **Terminal** (Cmd + Spasi, ketik "Terminal").
3. Ketik `node -v` lalu Enter. Hasilnya harus `v22…` atau lebih baru.

## 2. Ambil kode proyek

Di Terminal:

```bash
cd ~/Documents
git clone https://github.com/ciciliaETH/crowdfunding-web3.git
cd crowdfunding-web3
git checkout feat/dapp-crowdfunding-v2
```

Bila muncul jendela "install command line developer tools", klik **Install**, tunggu selesai, lalu ulangi perintah `git clone`. (Setelah PR di-merge, baris `git checkout` tidak diperlukan lagi.)

## 3. Siapkan MetaMask khusus uji

1. Di Chrome, pasang ekstensi dari https://metamask.io/download (pastikan alamatnya metamask.io).
2. Buat wallet baru. Simpan *Secret Recovery Phrase* di kertas, bukan di foto atau chat.
   Bila sudah punya MetaMask berisi aset sungguhan, cukup buat **akun baru** (menu akun → *Add account*) dan beri nama "Uji Skripsi". Semua langkah di bawah memakai akun ini.
3. Aktifkan testnet: klik pilihan jaringan di kiri atas → nyalakan **Show test networks** → pilih **Sepolia**.
4. Salin alamat akun (dimulai `0x…`) dengan klik nama akun.

## 4. Minta SepoliaETH gratis (faucet)

Yang dibutuhkan sekitar **0,02 SepoliaETH**. Coba urutan ini sampai salah satu berhasil:

1. **Google Cloud Faucet**: https://cloud.google.com/application/web3/faucet/ethereum/sepolia
   Masuk dengan akun Google, tempel alamat wallet testnet, klik *Get 0.05 Sepolia ETH*. Biasanya masuk dalam beberapa menit. Faucet ini kadang menolak alamat yang tidak punya saldo minimal 0,001 ETH di jaringan utama; bila ditolak, lanjut ke pilihan 2.
2. **Sepolia PoW Faucet (pk910)**: https://sepolia-faucet.pk910.de
   Tanpa akun dan tanpa saldo jaringan utama. Tempel alamat, klik *Start Mining*, biarkan tab terbuka sekitar 15–30 menit, lalu klik *Stop Mining & Claim Rewards*. Hasil di atas 0,05 ETH sudah lebih dari cukup.

Cek saldo di MetaMask (jaringan Sepolia) sebelum lanjut.

## 5. Ambil dua kunci

1. **API key Etherscan** (untuk status *verified*): daftar gratis di https://etherscan.io/register → masuk → https://etherscan.io/apidashboard → *Add* → salin kuncinya.
2. **Private key wallet testnet**: di MetaMask, klik titik tiga di samping akun "Uji Skripsi" → *Account details* → *Show private key* → masukkan kata sandi MetaMask → salin. Pastikan ini akun uji, bukan akun berisi aset sungguhan.

## 6. Jalankan satu perintah

Di Terminal, di folder `crowdfunding-web3`:

```bash
npm run sepolia
```

Yang akan ditanyakan:

| Pertanyaan di layar | Yang diisi |
|---|---|
| *Enter the password* / buat kata sandi keystore (hanya run pertama) | Kata sandi baru buatan Anda, minimal 8 karakter. Catat; akan ditanya lagi setiap deploy |
| *Enter secret to store* untuk `SEPOLIA_PRIVATE_KEY` | Tempel kunci privat dari langkah 5.2. Tulisan tidak tampil di layar, itu normal |
| *Enter secret to store* untuk `ETHERSCAN_API_KEY` | Tempel API key Etherscan |
| *Confirm deploy to network sepolia?* | Ketik `y` lalu Enter |
| Kata sandi keystore (muncul dua kali: saat deploy dan saat transaksi bukti) | Kata sandi keystore tadi |

Prosesnya sekitar 5–8 menit: deploy, verifikasi, lalu enam transaksi bukti (buat kampanye, donasi, cairkan, buat kampanye kedua, donasi, refund setelah menunggu tenggat 3 menit). Di akhir, layar menampilkan:

```
Alamat kontrak : 0x…
Etherscan      : https://sepolia.etherscan.io/address/0x…#code
Bukti transaksi: docs/bukti-uji/sepolia-transaksi.md
```

**Kirim alamat kontrak itu ke Claude di chat.** Alamat kontrak bersifat publik dan aman dibagikan. Claude akan mengisi konfigurasi web dan tabel bukti untuk Bab 4.

Untuk membuka web yang sudah tersambung ke Sepolia:

```bash
cd web
npm run dev
```

Lalu buka http://localhost:5173 di Chrome yang ada MetaMask-nya.

## Bila ada masalah

| Pesan | Artinya | Solusi |
|---|---|---|
| `insufficient funds` | Saldo SepoliaETH kurang | Ulangi langkah 4, lalu `npm run sepolia` lagi |
| Lupa kata sandi keystore | Keystore tidak bisa dibuka | `npx hardhat keystore path` untuk melihat lokasi berkasnya, hapus berkas itu, hapus berkas `.sepolia-keystore-ok` di folder proyek, lalu jalankan `npm run sepolia` lagi |
| Verifikasi Etherscan gagal, deploy berhasil | Etherscan belum memproses | Tunggu 1 menit, lalu `npx hardhat verify --network sepolia <alamat kontrak>` |
| Deploy sudah berhasil tetapi transaksi bukti terhenti | Koneksi RPC terputus | `npx hardhat run scripts/bukti-sepolia.ts --network sepolia` |
| `npm run sepolia` dijalankan ulang setelah berhasil | Ignition tidak men-deploy ulang kontrak yang sama; transaksi bukti dibuat lagi | Tidak masalah, hanya memakai sedikit SepoliaETH |
