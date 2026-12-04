import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  type ContractRunner,
  type Eip1193Provider,
  type EventLog,
  type Log,
} from "ethers";
import abi from "./abi.json";
import { CHAIN, CHAIN_ID, CONTRACT_ADDRESS, DEPLOY_BLOCK, RPC_URL } from "./config";

declare global {
  interface Window {
    ethereum?: Eip1193Provider & {
      on?: (event: string, handler: (...args: unknown[]) => void) => void;
      removeListener?: (event: string, handler: (...args: unknown[]) => void) => void;
    };
  }
}

export enum Phase {
  Open = 0,
  Funded = 1,
  Withdrawn = 2,
  Failed = 3,
}

export type Campaign = {
  id: bigint;
  creator: string;
  beneficiary: string;
  opsWallet: string;
  feeBps: number;
  status: number;
  deadline: bigint;
  createdAt: bigint;
  target: bigint;
  raised: bigint;
  refunded: bigint;
  title: string;
  description: string;
  phase: Phase;
};

export type LedgerEntry = {
  kind: "Dibuka" | "Donasi" | "Dicairkan" | "Dikembalikan";
  campaignId: bigint;
  actor: string; // donatur, penerima manfaat, atau pembuat
  amount: bigint;
  fee?: bigint;
  opsWallet?: string;
  txHash: string;
  blockNumber: number;
  logIndex: number;
  timestamp?: number;
};

/** Provider baca-saja: dipakai pengunjung yang belum menyambungkan wallet. */
export const readProvider = new JsonRpcProvider(RPC_URL, CHAIN_ID, { staticNetwork: true });

export function getContract(runner: ContractRunner = readProvider): Contract {
  return new Contract(CONTRACT_ADDRESS, abi, runner);
}

export async function fetchCampaigns(): Promise<Campaign[]> {
  const c = getContract();
  const count: bigint = await c.campaignCount();
  const ids = Array.from({ length: Number(count) }, (_, i) => BigInt(i + 1));
  const rows = await Promise.all(
    ids.map(async (id) => {
      const [raw, phase] = await Promise.all([c.getCampaign(id), c.phaseOf(id)]);
      return {
        id,
        creator: raw.creator,
        beneficiary: raw.beneficiary,
        opsWallet: raw.opsWallet,
        feeBps: Number(raw.feeBps),
        status: Number(raw.status),
        deadline: raw.deadline,
        createdAt: raw.createdAt,
        target: raw.target,
        raised: raw.raised,
        refunded: raw.refunded,
        title: raw.title,
        description: raw.description,
        phase: Number(phase) as Phase,
      } satisfies Campaign;
    }),
  );
  return rows.reverse(); // kampanye terbaru di atas
}

/**
 * Membaca event kontrak dalam potongan blok, karena RPC publik membatasi
 * rentang eth_getLogs. Daftar donatur sengaja dibaca dari event `Donated`,
 * bukan dari storage kontrak.
 */
async function queryChunked(contract: Contract, filter: Parameters<Contract["queryFilter"]>[0]) {
  const latest = await readProvider.getBlockNumber();
  const out: Array<EventLog | Log> = [];
  let step = 45_000;
  let from = DEPLOY_BLOCK;
  while (from <= latest) {
    const to = Math.min(from + step - 1, latest);
    try {
      out.push(...(await contract.queryFilter(filter, from, to)));
      from = to + 1;
    } catch (err) {
      if (step <= 1_000) throw err;
      step = Math.floor(step / 5); // rentang terlalu besar untuk RPC: perkecil
    }
  }
  return out;
}

export async function fetchLedger(campaignId?: bigint): Promise<LedgerEntry[]> {
  const c = getContract();
  const f = c.filters;
  const [created, donated, withdrawn, refunded] = await Promise.all([
    queryChunked(c, f.CampaignCreated(campaignId ?? null)),
    queryChunked(c, f.Donated(campaignId ?? null)),
    queryChunked(c, f.Withdrawn(campaignId ?? null)),
    queryChunked(c, f.Refunded(campaignId ?? null)),
  ]);

  const base = (log: EventLog | Log) => ({
    txHash: log.transactionHash,
    blockNumber: log.blockNumber,
    logIndex: log.index,
  });
  const args = (log: EventLog | Log) => (log as EventLog).args;

  const entries: LedgerEntry[] = [
    ...created.map((l) => ({
      kind: "Dibuka" as const,
      campaignId: args(l).id,
      actor: args(l).creator,
      amount: args(l).target,
      ...base(l),
    })),
    ...donated.map((l) => ({
      kind: "Donasi" as const,
      campaignId: args(l).id,
      actor: args(l).donor,
      amount: args(l).amount,
      ...base(l),
    })),
    ...withdrawn.map((l) => ({
      kind: "Dicairkan" as const,
      campaignId: args(l).id,
      actor: args(l).beneficiary,
      amount: args(l).netAmount,
      fee: args(l).feeAmount,
      opsWallet: args(l).opsWallet,
      ...base(l),
    })),
    ...refunded.map((l) => ({
      kind: "Dikembalikan" as const,
      campaignId: args(l).id,
      actor: args(l).donor,
      amount: args(l).amount,
      ...base(l),
    })),
  ];

  // stempel waktu per blok (satu permintaan per blok unik)
  const blocks = [...new Set(entries.map((e) => e.blockNumber))];
  const times = new Map<number, number>();
  await Promise.all(
    blocks.map(async (n) => {
      const b = await readProvider.getBlock(n);
      if (b) times.set(n, b.timestamp);
    }),
  );
  for (const e of entries) e.timestamp = times.get(e.blockNumber);

  return entries.sort((a, b) => b.blockNumber - a.blockNumber || b.logIndex - a.logIndex);
}

// ---------------------------------------------------------------------------
// Wallet
// ---------------------------------------------------------------------------

export function hasWallet(): boolean {
  return typeof window !== "undefined" && !!window.ethereum;
}

export async function getSignerContract(): Promise<Contract> {
  if (!window.ethereum) throw new Error("Wallet tidak ditemukan. Pasang MetaMask dulu.");
  const provider = new BrowserProvider(window.ethereum);
  const signer = await provider.getSigner();
  return getContract(signer);
}

export async function requestAccounts(): Promise<string[]> {
  if (!window.ethereum) throw new Error("Wallet tidak ditemukan. Pasang MetaMask dulu.");
  return (await window.ethereum.request({ method: "eth_requestAccounts" })) as string[];
}

export async function currentChainId(): Promise<number> {
  if (!window.ethereum) return 0;
  const hex = (await window.ethereum.request({ method: "eth_chainId" })) as string;
  return Number(hex);
}

export async function switchToTargetChain(): Promise<void> {
  if (!window.ethereum) return;
  try {
    await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: CHAIN.chainIdHex }] });
  } catch (err) {
    // 4902: jaringan belum ditambahkan ke wallet
    if ((err as { code?: number }).code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: CHAIN.chainIdHex,
            chainName: CHAIN.name,
            nativeCurrency: { name: CHAIN.currency, symbol: "ETH", decimals: 18 },
            rpcUrls: [RPC_URL],
            blockExplorerUrls: CHAIN.explorer ? [CHAIN.explorer] : [],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

// ---------------------------------------------------------------------------
// Pesan kesalahan yang dapat dipahami pengguna
// ---------------------------------------------------------------------------

const ERROR_TEXT: Record<string, string> = {
  InvalidTarget: "Target harus lebih dari 0.",
  InvalidDeadline: "Tenggat harus setelah hari ini dan paling lama 365 hari dari sekarang.",
  InvalidBeneficiary: "Alamat penerima tidak boleh kosong.",
  InvalidOpsWallet: "Potongan di atas 0% perlu alamat wallet operasional.",
  FeeTooHigh: "Potongan operasional paling banyak 10%.",
  InvalidTitle: "Nama kampanye wajib diisi, maksimal 80 karakter.",
  DescriptionTooLong: "Cerita singkat maksimal 1.000 karakter.",
  CampaignNotFound: "Kampanye tidak ditemukan.",
  ZeroDonation: "Jumlah donasi harus lebih dari 0.",
  CampaignEnded: "Tenggat kampanye ini sudah lewat.",
  CampaignNotActive: "Kampanye ini sudah selesai, jadi tidak menerima transaksi lagi.",
  NotCreator: "Hanya penggalang kampanye ini yang bisa mencairkan dana.",
  TargetNotReached: "Target belum penuh, jadi dana belum bisa dicairkan.",
  RefundNotAvailable: "Donasi baru bisa ditarik kembali bila tenggat sudah lewat dan target tidak penuh.",
  NothingToRefund: "Wallet ini tidak punya donasi yang bisa ditarik di kampanye ini.",
  TransferFailed: "Kontrak gagal mengirim ETH ke alamat tujuan. Transaksi dibatalkan.",
};

export function explainError(err: unknown): string {
  const e = err as {
    code?: string | number;
    revert?: { name?: string };
    data?: string;
    info?: { error?: { code?: number; message?: string; data?: unknown } };
    shortMessage?: string;
    message?: string;
  };
  if (e.code === "ACTION_REJECTED" || e.code === 4001 || e.info?.error?.code === 4001) {
    return "Anda membatalkan transaksi di MetaMask. Tidak ada yang terkirim.";
  }
  const name = e.revert?.name ?? decodeName(e.data) ?? decodeName(e.info?.error?.data);
  if (name && ERROR_TEXT[name]) return ERROR_TEXT[name];
  if (e.code === "INSUFFICIENT_FUNDS") return "Saldo ETH testnet tidak cukup untuk jumlah ini ditambah biaya gas.";
  return e.shortMessage ?? e.message ?? "Ada kesalahan yang tidak dikenali. Coba lagi sebentar lagi.";
}

function decodeName(data: unknown): string | undefined {
  const hex = typeof data === "string" ? data : (data as { data?: string } | undefined)?.data;
  if (!hex || typeof hex !== "string") return undefined;
  try {
    return getContract().interface.parseError(hex)?.name;
  } catch {
    return undefined;
  }
}
