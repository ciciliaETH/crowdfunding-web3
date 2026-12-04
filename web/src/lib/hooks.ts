import { useCallback, useEffect, useRef, useState } from "react";
import type { ContractTransactionResponse } from "ethers";
import { CHAIN_ID, IS_CONFIGURED } from "./config";
import {
  currentChainId,
  explainError,
  fetchCampaigns,
  fetchLedger,
  hasWallet,
  readProvider,
  requestAccounts,
  switchToTargetChain,
  type Campaign,
  type LedgerEntry,
} from "./chain";

export function useWallet() {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    // pulihkan sambungan tanpa memunculkan popup
    eth.request({ method: "eth_accounts" }).then((a) => setAccount(((a as string[])[0] ?? null)?.toLowerCase() ?? null));
    currentChainId().then(setChainId);
    const onAccounts = (a: unknown) => setAccount(((a as string[])[0] ?? null)?.toLowerCase() ?? null);
    const onChain = (id: unknown) => setChainId(Number(id));
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => {
      eth.removeListener?.("accountsChanged", onAccounts);
      eth.removeListener?.("chainChanged", onChain);
    };
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    try {
      const accounts = await requestAccounts();
      setAccount(accounts[0]?.toLowerCase() ?? null);
      setChainId(await currentChainId());
    } catch (err) {
      setError(explainError(err));
    }
  }, []);

  const switchChain = useCallback(async () => {
    setError(null);
    try {
      await switchToTargetChain();
      setChainId(await currentChainId());
    } catch (err) {
      setError(explainError(err));
    }
  }, []);

  // Saldo ETH testnet wallet yang tersambung, dibaca lewat wallet itu sendiri.
  const [balance, setBalance] = useState<bigint | null>(null);
  const wrongChain = account !== null && chainId !== CHAIN_ID;
  const refreshBalance = useCallback(async () => {
    const eth = window.ethereum;
    if (!eth || !account || wrongChain) return setBalance(null);
    try {
      const hex = (await eth.request({ method: "eth_getBalance", params: [account, "latest"] })) as string;
      setBalance(BigInt(hex));
    } catch {
      setBalance(null);
    }
  }, [account, wrongChain]);
  useEffect(() => {
    refreshBalance();
  }, [refreshBalance]);

  return {
    installed: hasWallet(),
    account,
    chainId,
    wrongChain,
    balance,
    refreshBalance,
    error,
    connect,
    switchChain,
  };
}

export type WalletState = ReturnType<typeof useWallet>;

export function useChainData() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(IS_CONFIGURED);
  const [error, setError] = useState<string | null>(null);
  // Waktu acuan = timestamp blok terakhir (waktu menurut kontrak), dimajukan
  // sesuai jam perangkat sejak blok itu dibaca.
  const chainTime = useRef<{ chain: number; wall: number } | null>(null);
  const chainNow = () =>
    chainTime.current
      ? chainTime.current.chain + Math.floor((Date.now() - chainTime.current.wall) / 1000)
      : Math.floor(Date.now() / 1000);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  const refresh = useCallback(async () => {
    if (!IS_CONFIGURED) return;
    try {
      const [c, l, block] = await Promise.all([fetchCampaigns(), fetchLedger(), readProvider.getBlock("latest")]);
      setCampaigns(c);
      setLedger(l);
      if (block) chainTime.current = { chain: block.timestamp, wall: Date.now() };
      setError(null);
    } catch (err) {
      setError(`Buku kas belum bisa dibaca dari jaringan. ${explainError(err)}`);
    } finally {
      setLoading(false);
      setNow(chainNow());
    }
  }, []);

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 20_000);
    return () => clearInterval(t);
  }, [refresh]);

  return { campaigns, ledger, loading, error, refresh, now };
}

export type TxState = {
  label: string;
  stage: "sign" | "pending" | "done" | "error";
  hash?: string;
  block?: number;
  message?: string;
};

export function useTx(onConfirmed: () => void) {
  const [tx, setTx] = useState<TxState | null>(null);
  const busy = tx?.stage === "sign" || tx?.stage === "pending";
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const run = useCallback(
    async (label: string, send: () => Promise<ContractTransactionResponse>): Promise<boolean> => {
      clearTimeout(timer.current);
      setTx({ label, stage: "sign" });
      try {
        const response = await send();
        setTx({ label, stage: "pending", hash: response.hash });
        const receipt = await response.wait();
        setTx({ label, stage: "done", hash: response.hash, block: receipt?.blockNumber });
        onConfirmed();
        timer.current = setTimeout(() => setTx(null), 12_000);
        return true;
      } catch (err) {
        setTx({ label, stage: "error", message: explainError(err) });
        return false;
      }
    },
    [onConfirmed],
  );

  return { tx, busy, run, dismiss: () => setTx(null) };
}
