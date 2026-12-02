#!/usr/bin/env bash
# Deploy kontrak ke Sepolia dalam satu perintah:  npm run sepolia
#
# Yang dilakukan:
#   1. memasang dependensi (sekali saja)
#   2. menyimpan kunci privat akun uji dan API key Etherscan ke keystore Hardhat
#      (terenkripsi dengan kata sandi buatan Anda; hanya ditanya pada run pertama)
#   3. deploy kontrak + verifikasi kode sumber di Etherscan
#   4. membuat transaksi bukti (buat kampanye, donasi, cairkan, refund) untuk Bab 4
#   5. mengisi web/.env.local dan menyiapkan halaman web
#
# Kunci privat diketik langsung di terminal ini dan tidak pernah ditampilkan
# atau dikirim ke mana pun selain jaringan Sepolia.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf "\n\033[1m%s\033[0m\n" "$*"; }

# --- 0. prasyarat ---------------------------------------------------------
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js belum terpasang. Unduh versi LTS dari https://nodejs.org lalu jalankan lagi."
  exit 1
fi
NODE_MAJOR=$(node -p 'process.versions.node.split(".")[0]')
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Node.js $(node -v) terlalu lama. Pasang versi 22 atau lebih baru dari https://nodejs.org"
  exit 1
fi

# RPC publik Sepolia tanpa API key. Ganti dengan URL Alchemy/Infura bila perlu:
#   SEPOLIA_RPC_URL=https://... npm run sepolia
export SEPOLIA_RPC_URL="${SEPOLIA_RPC_URL:-https://ethereum-sepolia-rpc.publicnode.com}"

# --- 1. dependensi --------------------------------------------------------
if [ ! -d node_modules ]; then
  say "1/5 Memasang dependensi kontrak (sekali saja)…"
  npm install --no-audit --no-fund
fi
if [ ! -d web/node_modules ]; then
  (cd web && npm install --no-audit --no-fund)
fi

# --- 2. keystore ----------------------------------------------------------
MARK=".sepolia-keystore-ok"
if [ ! -f "$MARK" ]; then
  say "2/5 Simpan kunci ke keystore Hardhat"
  cat <<'EOF'
Hardhat akan meminta Anda MEMBUAT kata sandi keystore (ingat baik-baik,
akan ditanya lagi setiap deploy), lalu meminta nilai kunci.

  a) SEPOLIA_PRIVATE_KEY : kunci privat akun MetaMask KHUSUS UJI
     (MetaMask > titik tiga di akun > Account details > Show private key).
     Ketikan tidak tampil di layar. Itu normal.
  b) ETHERSCAN_API_KEY   : dari https://etherscan.io/apidashboard (akun gratis).
EOF
  npx hardhat keystore set SEPOLIA_PRIVATE_KEY
  npx hardhat keystore set ETHERSCAN_API_KEY
  touch "$MARK"
else
  say "2/5 Kunci sudah tersimpan di keystore (lewati). Hapus file $MARK untuk mengisi ulang."
fi

# --- 3. deploy + verifikasi ----------------------------------------------
say "3/5 Deploy ke Sepolia + verifikasi Etherscan (ketik kata sandi keystore, lalu 'y')"
npx hardhat ignition deploy ignition/modules/Crowdfunding.ts --network sepolia --verify

ADDRESS=$(node -p 'require("./ignition/deployments/chain-11155111/deployed_addresses.json")["CrowdfundingModule#Crowdfunding"]')
echo "Alamat kontrak: $ADDRESS"
echo "Etherscan     : https://sepolia.etherscan.io/address/$ADDRESS#code"

# --- 4. transaksi bukti ---------------------------------------------------
say "4/5 Membuat transaksi bukti (sekitar 5 menit, ketik kata sandi keystore lagi)"
npx hardhat run scripts/bukti-sepolia.ts --network sepolia | tee /tmp/bukti-sepolia.log
DEPLOY_BLOCK=$(grep -o 'DEPLOY_BLOCK=[0-9]*' /tmp/bukti-sepolia.log | cut -d= -f2 || echo 0)

# --- 5. konfigurasi web ---------------------------------------------------
say "5/5 Menyiapkan halaman web"
npm run export-abi >/dev/null
cat > web/.env.local <<EOF
VITE_CHAIN_ID=11155111
VITE_CONTRACT_ADDRESS=$ADDRESS
VITE_DEPLOY_BLOCK=${DEPLOY_BLOCK:-0}
VITE_RPC_URL=$SEPOLIA_RPC_URL
EOF
(cd web && npm run build >/dev/null)

say "SELESAI"
cat <<EOF
Alamat kontrak : $ADDRESS
Etherscan      : https://sepolia.etherscan.io/address/$ADDRESS#code
Bukti transaksi: docs/bukti-uji/sepolia-transaksi.md

Kirim alamat kontrak di atas ke Claude di chat project.
Untuk membuka web:  cd web && npm run dev   lalu buka http://localhost:5173
EOF
