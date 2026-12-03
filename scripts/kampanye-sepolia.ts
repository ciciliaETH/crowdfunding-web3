// Mengisi kontrak Sepolia dengan empat kampanye demonstrasi yang judul dan
// ceritanya wajar dibaca, supaya halaman web tidak hanya berisi kampanye bukti
// pengujian (ID 1–3). Semua dana adalah ETH testnet; tidak ada lembaga nyata
// yang diwakili.
//
// Cara pakai (di laptop, folder proyek):
//   npx hardhat run scripts/kampanye-sepolia.ts --network sepolia
//
// Skrip memakai akun SEPOLIA_PRIVATE_KEY dari keystore. Selain akun itu, skrip
// membuat tiga wallet donatur sementara dan mengisinya sedikit ETH testnet agar
// riwayat donasi datang dari beberapa alamat, seperti kampanye sungguhan.
// Total ETH testnet yang keluar sekitar 0,03 termasuk gas (saldo akun deploy per 3 Des 2026: 0,044). Bila saldo kurang,
// skrip berhenti sebelum mengirim apa pun.
//
// Penerima dana dan wallet operasional tiap kampanye adalah alamat baru yang
// kuncinya dibuang, jadi dana kampanye ini tidak dimaksudkan untuk dicairkan.
// Hasilnya ditulis ke docs/bukti-uji/sepolia-kampanye-demo.md.
import { writeFileSync } from "node:fs";
import { network } from "hardhat";

const ADDRESS = process.env.CONTRACT_ADDRESS ?? "0x0dBf067CaD808c78C4554d93e223602457835cC4";
const EXPLORER = "https://sepolia.etherscan.io";
const DAY = 86400;

const { ethers } = await network.create(process.env.KAMPANYE_NETWORK ?? "sepolia");
const provider = ethers.provider;
const [signer] = await ethers.getSigners();
const cf = await ethers.getContractAt("Crowdfunding", ADDRESS, signer);
const e = ethers.parseEther;

type Plan = {
  title: string;
  description: string;
  target: string;
  feeBps: number;
  days: number;
  donations: [donor: number, amount: string][]; // 0 = akun deploy, 1–3 = wallet sementara
};

const PLANS: Plan[] = [
  {
    title: "Sumur bor untuk dusun yang kekeringan",
    description:
      "Setiap kemarau, warga dusun mengambil air dari mata air yang jaraknya hampir dua kilometer. Dana dipakai untuk pengeboran sumur sedalam 60 meter, pompa, dan satu tandon 2.000 liter yang dipakai bersama.",
    target: "0.02",
    feeBps: 0,
    days: 45,
    donations: [
      [1, "0.002"],
      [0, "0.0015"],
    ],
  },
  {
    title: "Seragam dan sepatu untuk 20 anak SD",
    description:
      "Dua puluh siswa kelas 1 sampai 3 masih memakai seragam lungsuran yang sudah sobek. Dana dibelikan satu stel seragam merah putih, sepatu, dan kaus kaki untuk tiap anak sebelum semester baru.",
    target: "0.0075",
    feeBps: 250,
    days: 21,
    donations: [
      [2, "0.0025"],
      [0, "0.003"],
      [3, "0.002"],
    ],
  },
  {
    title: "Bantuan logistik banjir Karawang",
    description:
      "Paket berisi beras 5 kg, minyak goreng, mi instan, air mineral, dan perlengkapan bayi untuk keluarga yang rumahnya terendam. Potongan operasional 0% karena seluruh dana untuk korban.",
    target: "0.01",
    feeBps: 0,
    days: 14,
    donations: [
      [3, "0.0015"],
      [1, "0.001"],
      [0, "0.002"],
      [2, "0.001"],
    ],
  },
  {
    title: "Rak dan buku untuk taman baca RW 05",
    description:
      "Taman baca di pos RW buka tiap sore dan dipakai sekitar 30 anak, tetapi bukunya baru satu kardus. Dana untuk dua rak kayu, 150 buku cerita anak, dan tikar baca.",
    target: "0.015",
    feeBps: 500,
    days: 30,
    donations: [
      [0, "0.0025"],
      [2, "0.0015"],
    ],
  },
];

// modal tiap wallet sementara = jumlah donasinya + cadangan gas
const GAS_RESERVE = e("0.0015");
const perDonor = [0n, 0n, 0n, 0n];
for (const p of PLANS) for (const [d, a] of p.donations) perDonor[d] += e(a);
const fund = perDonor.slice(1).map((x) => x + GAS_RESERVE);
const needed = perDonor[0] + fund.reduce((a, b) => a + b, 0n) + e("0.008"); // + gas akun deploy

const balance = await provider.getBalance(signer.address);
console.log(`Kontrak: ${ADDRESS}`);
console.log(`Akun   : ${signer.address}`);
console.log(`Saldo  : ${ethers.formatEther(balance)} SepoliaETH, perlu sekitar ${ethers.formatEther(needed)}\n`);
if (balance < needed) {
  throw new Error("Saldo ETH testnet kurang. Ambil lagi dari faucet (lihat docs/PANDUAN_SEPOLIA_MAC.md langkah 4).");
}

type Row = { langkah: string; hash: string; blok: number };
const rows: Row[] = [];

type SentTx = { hash: string; wait: () => Promise<unknown> };

/**
 * Mengirim satu transaksi dengan percobaan ulang (maks 6 kali, jeda 10 detik).
 * `make` dipanggil ulang hanya bila pengiriman sendiri gagal (misalnya RPC
 * menolak estimasi gas). Bila transaksi sudah punya hash tetapi menunggu
 * receipt-nya gagal, skrip hanya menunggu hash yang sama lagi agar donasi
 * tidak terkirim dua kali.
 */
async function send(langkah: string, make: () => Promise<SentTx>) {
  let hash: string | null = null;
  for (let attempt = 1; ; attempt++) {
    try {
      if (hash === null) {
        const tx = await make();
        hash = tx.hash;
        await tx.wait();
      }
      const r = await provider.waitForTransaction(hash, 1, 120_000);
      if (!r) throw new Error(`Receipt ${hash} belum tersedia`);
      if (r.status !== 1) throw new Error(`Transaksi ${hash} gagal (status 0)`);
      rows.push({ langkah, hash, blok: r.blockNumber });
      console.log(`  ✓ ${langkah}: ${hash}`);
      return r;
    } catch (err) {
      const msg = (err as Error).message;
      if (attempt >= 6 || /status 0/.test(msg)) throw err;
      console.log(`  … ${langkah} percobaan ${attempt} gagal (${msg.slice(0, 80)}), coba lagi 10 detik lagi`);
      await new Promise((res) => setTimeout(res, 10_000));
    }
  }
}

// 1. tiga wallet donatur sementara
const temps = [1, 2, 3].map(() => ethers.Wallet.createRandom().connect(provider));
for (const [i, w] of temps.entries()) {
  await send(`Isi wallet donatur ${i + 1} (${w.address.slice(0, 8)}…)`, () => signer.sendTransaction({ to: w.address, value: fund[i] }));
}
const donors = [signer, ...temps];

// 2. kampanye dan donasi
const iface = cf.interface;
const latest = await provider.getBlock("latest");
const now = latest!.timestamp;

for (const p of PLANS) {
  const beneficiary = ethers.Wallet.createRandom().address;
  const ops = p.feeBps > 0 ? ethers.Wallet.createRandom().address : ethers.ZeroAddress;
  const receipt = await send(
    `Buat kampanye "${p.title}"`,
    () => cf.createCampaign(beneficiary, ops, p.feeBps, e(p.target), BigInt(now + p.days * DAY), p.title, p.description),
  );
  // ID dibaca dari event, bukan dari campaignCount(), karena RPC publik bisa tertinggal satu blok
  const log = receipt.logs.map((l) => iface.parseLog(l)).find((l) => l?.name === "CampaignCreated");
  const id: bigint = log!.args[0];
  for (const [d, amount] of p.donations) {
    await send(`Donasi ${amount} ke No. ${id}`, () => cf.connect(donors[d]).donate(id, { value: e(amount) }));
  }
}

const md = [
  "# Kampanye demonstrasi di Sepolia",
  "",
  `Dibuat oleh \`scripts/kampanye-sepolia.ts\` pada ${new Date().toISOString()}. Kontrak: [${ADDRESS}](${EXPLORER}/address/${ADDRESS}).`,
  "",
  "Kampanye ini hanya untuk memperlihatkan aplikasi dengan isi yang wajar dibaca. Semua dana adalah ETH testnet dan tidak ada lembaga nyata yang diwakili. Kampanye bukti pengujian Bab 4 tetap ID 1–3 (lihat `sepolia-transaksi.md`).",
  "",
  "| Langkah | Hash transaksi | Blok |",
  "|---|---|---|",
  ...rows.map((r) => `| ${r.langkah} | [${r.hash.slice(0, 12)}…](${EXPLORER}/tx/${r.hash}) | ${r.blok} |`),
  "",
].join("\n");
writeFileSync("docs/bukti-uji/sepolia-kampanye-demo.md", md);
console.log("\nSelesai. Ringkasan: docs/bukti-uji/sepolia-kampanye-demo.md");
console.log(`Sisa saldo: ${ethers.formatEther(await provider.getBalance(signer.address))} SepoliaETH`);
