// Mengisi jaringan LOKAL (npx hardhat node) dengan contoh kampanye dalam empat
// keadaan berbeda (dibuka, target tercapai, dicairkan, gagal + refund) untuk
// mencoba antarmuka. JANGAN dijalankan ke Sepolia: ini data contoh, bukan data penelitian.
import { network } from "hardhat";

const address = process.env.CONTRACT_ADDRESS;
if (!address) throw new Error("Isi CONTRACT_ADDRESS dengan alamat kontrak lokal");

const { ethers, networkHelpers } = await network.create("localhost");
const [creator, benA, ops, donorA, donorB, benB, benC, benD] = await ethers.getSigners();
const cf = await ethers.getContractAt("Crowdfunding", address);
const now = await networkHelpers.time.latest();
const day = 86400;
const e = ethers.parseEther;

async function create(ben: string, opsWallet: string, fee: number, target: string, deadline: number, title: string, desc: string) {
  await (await cf.connect(creator).createCampaign(ben, opsWallet, fee, e(target), BigInt(deadline), title, desc)).wait();
  return await cf.campaignCount();
}

// 1. gagal: tenggat pendek, target tidak tercapai, lalu satu donatur refund
const failed = await create(benD.address, ethers.ZeroAddress, 0, "2", now + 300, "Contoh: Renovasi pos ronda",
  "Kampanye contoh yang tidak mencapai target sebelum tenggat.");
await (await cf.connect(donorA).donate(failed, { value: e("0.3") })).wait();
await (await cf.connect(donorB).donate(failed, { value: e("0.15") })).wait();

// 2. dicairkan
const done = await create(benC.address, ops.address, 250, "0.8", now + 10 * day, "Contoh: Seragam sekolah anak yatim",
  "Kampanye contoh yang sudah mencapai target dan dicairkan. Biaya operasional 2,5%.");
await (await cf.connect(donorA).donate(done, { value: e("0.5") })).wait();
await (await cf.connect(donorB).donate(done, { value: e("0.35") })).wait();
await (await cf.connect(creator).withdraw(done)).wait();

// 3. target tercapai, belum dicairkan
const funded = await create(benB.address, ethers.ZeroAddress, 0, "1", now + 5 * day, "Contoh: Tanggap banjir Karawang",
  "Kampanye contoh dengan biaya operasional 0% untuk bencana.");
await (await cf.connect(donorA).donate(funded, { value: e("0.6") })).wait();
await (await cf.connect(donorB).donate(funded, { value: e("0.45") })).wait();

// 4. dibuka
const open = await create(benA.address, ops.address, 500, "3", now + 21 * day, "Contoh: Perpustakaan keliling desa",
  "Kampanye contoh. Pengadaan 300 buku bacaan anak dan rak lipat untuk motor perpustakaan keliling.");
await (await cf.connect(donorA).donate(open, { value: e("1.2") })).wait();
await (await cf.connect(donorB).donate(open, { value: e("0.4") })).wait();

// majukan waktu agar kampanye #1 melewati tenggat, lalu refund satu donatur
await networkHelpers.time.increase(600);
await (await cf.connect(donorA).refund(failed)).wait();

console.log(`Kampanye contoh #${failed}..#${open} dibuat di ${address}`);
