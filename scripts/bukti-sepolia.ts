// Membuat transaksi bukti di Sepolia untuk Bab 4: createCampaign, donate,
// withdraw, refund. Hasilnya (hash, gasUsed, tautan Etherscan) ditulis ke
// docs/bukti-uji/sepolia-transaksi.md dan .json.
//
// Dipanggil oleh scripts/sepolia.sh setelah kontrak di-deploy. Semua transaksi
// dikirim dari akun deploy. Total ETH testnet yang dipakai sekitar 0,003 + gas.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { network } from "hardhat";

// BUKTI_NETWORK dan BUKTI_DEPLOY_DIR hanya untuk mencoba skrip ini di jaringan lokal.
const DEPLOY_DIR = process.env.BUKTI_DEPLOY_DIR ?? "ignition/deployments/chain-11155111";
const EXPLORER = "https://sepolia.etherscan.io";

const deployed = JSON.parse(readFileSync(`${DEPLOY_DIR}/deployed_addresses.json`, "utf8"));
const address: string = deployed["CrowdfundingModule#Crowdfunding"];
if (!address) throw new Error("Alamat kontrak tidak ditemukan. Jalankan deploy lebih dulu.");

const { ethers } = await network.create(process.env.BUKTI_NETWORK ?? "sepolia");
const provider = ethers.provider;
const [signer] = await ethers.getSigners();
const cf = await ethers.getContractAt("Crowdfunding", address, signer);
const e = ethers.parseEther;

type Row = {
  langkah: string;
  fungsi: string;
  hash: string;
  blok: number;
  gasUsed: string;
  hargaGasGwei: string;
  biayaEth: string;
  etherscan: string;
};
const rows: Row[] = [];

async function record(langkah: string, fungsi: string, hash: string) {
  const receipt = await provider.getTransactionReceipt(hash);
  if (!receipt) throw new Error(`Receipt ${hash} belum tersedia`);
  if (receipt.status !== 1) throw new Error(`Transaksi ${hash} gagal (status 0)`);
  const price = receipt.gasPrice ?? 0n;
  rows.push({
    langkah,
    fungsi,
    hash,
    blok: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    hargaGasGwei: ethers.formatUnits(price, "gwei"),
    biayaEth: ethers.formatEther(receipt.gasUsed * price),
    etherscan: `${EXPLORER}/tx/${hash}`,
  });
  console.log(`  ✓ ${langkah}: ${hash} (gasUsed ${receipt.gasUsed})`);
  return receipt;
}

async function send(langkah: string, fungsi: string, txPromise: Promise<{ hash: string; wait: () => Promise<unknown> }>) {
  const tx = await txPromise;
  console.log(`  … ${langkah} terkirim, menunggu blok`);
  await tx.wait();
  return record(langkah, fungsi, tx.hash);
}

console.log(`Kontrak: ${address}`);
console.log(`Akun   : ${signer.address}`);
console.log(`Saldo  : ${ethers.formatEther(await provider.getBalance(signer.address))} SepoliaETH\n`);

// 0. transaksi deploy (dibaca dari jurnal Ignition)
let deployBlock = 0;
const journal = `${DEPLOY_DIR}/journal.jsonl`;
if (existsSync(journal)) {
  const hashes = [...readFileSync(journal, "utf8").matchAll(/"hash":"(0x[0-9a-fA-F]{64})"/g)].map((m) => m[1]);
  for (const h of hashes) {
    const r = await provider.getTransactionReceipt(h);
    if (r?.contractAddress?.toLowerCase() === address.toLowerCase()) {
      await record("Deploy kontrak", "constructor", h);
      deployBlock = r.blockNumber;
      break;
    }
  }
}

// Alamat penerima manfaat dan wallet operasional dibuat acak supaya terlihat
// terpisah dari pembuat kampanye di Etherscan. ETH testnet yang terkirim ke sana
// tidak dapat ditarik kembali (jumlahnya sangat kecil dan tidak bernilai).
const beneficiary = ethers.Wallet.createRandom().address;
const ops = ethers.Wallet.createRandom().address;
const now = async () => (await provider.getBlock("latest"))!.timestamp;

// A. kampanye berhasil: buat -> donasi -> cairkan (biaya 5%)
console.log("Kampanye A (berhasil dan dicairkan)");
await send(
  "Buat kampanye A (target 0,002 ETH, biaya 5%)",
  "createCampaign",
  cf.createCampaign(beneficiary, ops, 500, e("0.002"), BigInt((await now()) + 7 * 86400), "Uji Sepolia A: kampanye berhasil", "Transaksi bukti pengujian skripsi."),
);
const idA = await cf.campaignCount();
await send("Donasi 0,002 ETH ke kampanye A", "donate", cf.donate(idA, { value: e("0.002") }));
await send("Pencairan kampanye A", "withdraw", cf.withdraw(idA));

// B. kampanye gagal: buat (tenggat 3 menit) -> donasi -> tunggu -> refund
console.log("Kampanye B (gagal dan refund)");
const deadlineB = (await now()) + Number(process.env.BUKTI_TENGGAT_DETIK ?? 180);
await send(
  "Buat kampanye B (target 0,01 ETH, tenggat 3 menit)",
  "createCampaign",
  cf.createCampaign(beneficiary, ethers.ZeroAddress, 0, e("0.01"), BigInt(deadlineB), "Uji Sepolia B: kampanye gagal", "Transaksi bukti pengujian skripsi."),
);
const idB = await cf.campaignCount();
await send("Donasi 0,001 ETH ke kampanye B", "donate", cf.donate(idB, { value: e("0.001") }));
console.log("  … menunggu tenggat kampanye B lewat (sekitar 3 menit)");
while ((await now()) <= deadlineB) await new Promise((r) => setTimeout(r, Number(process.env.BUKTI_POLL_MS ?? 12_000)));
await send("Refund donasi kampanye B", "refund", cf.refund(idB));

// tulis hasil
const out = {
  dibuat: new Date().toISOString(),
  jaringan: "Sepolia (chain ID 11155111)",
  kontrak: address,
  etherscanKontrak: `${EXPLORER}/address/${address}#code`,
  blokDeploy: deployBlock,
  akunPengirim: signer.address,
  penerimaManfaatUji: beneficiary,
  walletOperasionalUji: ops,
  kampanye: { A: idA.toString(), B: idB.toString() },
  transaksi: rows,
};
writeFileSync("docs/bukti-uji/sepolia-transaksi.json", JSON.stringify(out, null, 2) + "\n");

const md = [
  "# Transaksi bukti di Sepolia",
  "",
  `Dibuat otomatis oleh \`scripts/bukti-sepolia.ts\` pada ${out.dibuat}.`,
  "",
  `Kontrak: [${address}](${out.etherscanKontrak}) (blok deploy ${deployBlock || "lihat Etherscan"})`,
  `Pengirim semua transaksi: \`${signer.address}\``,
  `Penerima manfaat uji: \`${beneficiary}\`, wallet operasional uji: \`${ops}\``,
  "",
  "| Langkah | Fungsi | Hash transaksi | Blok | gasUsed | Harga gas (gwei) | Biaya (ETH testnet) |",
  "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.langkah} | \`${r.fungsi}\` | [${r.hash.slice(0, 12)}…](${r.etherscan}) | ${r.blok} | ${r.gasUsed} | ${r.hargaGasGwei} | ${r.biayaEth} |`),
  "",
].join("\n");
writeFileSync("docs/bukti-uji/sepolia-transaksi.md", md);

console.log("\nSelesai. Hasil: docs/bukti-uji/sepolia-transaksi.md");
console.log(`DEPLOY_BLOCK=${deployBlock}`);
