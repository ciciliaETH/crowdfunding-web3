// Konfigurasi jaringan dibaca dari variabel lingkungan Vite (web/.env.local).

type ChainInfo = {
  chainIdHex: string;
  name: string;
  explorer: string | null;
  defaultRpc: string;
  currency: string;
};

const CHAINS: Record<number, ChainInfo> = {
  11155111: {
    chainIdHex: "0xaa36a7",
    name: "Sepolia",
    explorer: "https://sepolia.etherscan.io",
    defaultRpc: "https://ethereum-sepolia-rpc.publicnode.com",
    currency: "SepoliaETH",
  },
  31337: {
    chainIdHex: "0x7a69",
    name: "Hardhat lokal",
    explorer: null,
    defaultRpc: "http://127.0.0.1:8545",
    currency: "ETH",
  },
};

const env = import.meta.env;

export const CHAIN_ID = Number(env.VITE_CHAIN_ID ?? 11155111);
export const CHAIN = CHAINS[CHAIN_ID] ?? CHAINS[11155111];
export const CONTRACT_ADDRESS: string = env.VITE_CONTRACT_ADDRESS ?? "";
export const DEPLOY_BLOCK = Number(env.VITE_DEPLOY_BLOCK ?? 0);
export const RPC_URL: string = env.VITE_RPC_URL || CHAIN.defaultRpc;

export const IS_CONFIGURED = /^0x[0-9a-fA-F]{40}$/.test(CONTRACT_ADDRESS) && !/^0x0{40}$/.test(CONTRACT_ADDRESS);

export const MAX_FEE_BPS = 1000;

export function txUrl(hash: string): string | null {
  return CHAIN.explorer ? `${CHAIN.explorer}/tx/${hash}` : null;
}

export function addressUrl(address: string): string | null {
  return CHAIN.explorer ? `${CHAIN.explorer}/address/${address}` : null;
}

/**
 * Halaman hanya menampilkan satu kampanye. Urutan penentuan:
 * 1. parameter alamat `?kampanye=N` (misalnya untuk membuka kampanye No. 001–003
 *    yang dirujuk Bab 4),
 * 2. VITE_CAMPAIGN_ID,
 * 3. kampanye bawaan per kontrak (Sepolia: No. 007, taman baca RW 05),
 * 4. bila tidak ada, kampanye terbaru yang judulnya memuat "buku" atau "baca",
 *    lalu kampanye terbaru.
 */
const CAMPAIGN_BY_CONTRACT: Record<string, number> = {
  "0x0dbf067cad808c78c4554d93e223602457835cc4": 7,
};

function positiveInt(v: unknown): bigint | null {
  const n = Number(String(v ?? "").trim());
  return Number.isInteger(n) && n > 0 ? BigInt(n) : null;
}

export function chosenCampaignId(): bigint | null {
  const fromUrl = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("kampanye") : null;
  return (
    positiveInt(fromUrl) ??
    positiveInt(env.VITE_CAMPAIGN_ID) ??
    positiveInt(CAMPAIGN_BY_CONTRACT[CONTRACT_ADDRESS.toLowerCase()])
  );
}

/** Faucet ETH testnet Sepolia, urut dari yang paling mudah. */
export const FAUCETS = [
  { name: "Google Cloud Faucet", url: "https://cloud.google.com/application/web3/faucet/ethereum/sepolia", note: "masuk dengan akun Google" },
  { name: "Sepolia PoW Faucet", url: "https://sepolia-faucet.pk910.de", note: "tanpa akun, biarkan tab terbuka 15–30 menit" },
];
