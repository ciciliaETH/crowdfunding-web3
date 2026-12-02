import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

// Modul deploy Hardhat Ignition. Kontrak tidak punya parameter konstruktor
// dan tidak punya pemilik/admin: setelah di-deploy, aturannya tidak bisa diubah.
export default buildModule("CrowdfundingModule", (m) => {
  const crowdfunding = m.contract("Crowdfunding");
  return { crowdfunding };
});
