// Menyalin ABI kontrak hasil kompilasi ke frontend (web/src/lib/abi.json).
// Jalankan setelah `npx hardhat compile` setiap kali kontrak berubah.
import { readFileSync, writeFileSync } from "node:fs";

const artifact = JSON.parse(
  readFileSync(new URL("../artifacts/contracts/Crowdfunding.sol/Crowdfunding.json", import.meta.url), "utf8"),
);
const out = new URL("../web/src/lib/abi.json", import.meta.url);
writeFileSync(out, JSON.stringify(artifact.abi, null, 2) + "\n");
console.log(`ABI (${artifact.abi.length} entri) ditulis ke web/src/lib/abi.json`);
