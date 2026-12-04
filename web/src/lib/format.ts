import { formatEther } from "ethers";

/** Memformat wei menjadi ETH dengan pemisah ribuan gaya Indonesia (koma desimal). */
export function eth(wei: bigint, maxFraction = 4): string {
  const n = Number(formatEther(wei));
  return n.toLocaleString("id-ID", { minimumFractionDigits: 0, maximumFractionDigits: maxFraction });
}

export function shortAddr(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function shortHash(hash: string): string {
  return `${hash.slice(0, 10)}…${hash.slice(-6)}`;
}

const dateFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function dateTime(unixSeconds: number | bigint): string {
  return dateFmt.format(new Date(Number(unixSeconds) * 1000));
}

const shortDate = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function dateOnly(unixSeconds: number | bigint): string {
  return shortDate.format(new Date(Number(unixSeconds) * 1000));
}

/** Sisa waktu yang mudah dibaca: "3 hari lagi", "5 jam lagi", "lewat 2 hari". */
export function remaining(deadline: bigint, now: number): string {
  const diff = Number(deadline) - now;
  const abs = Math.abs(diff);
  const unit =
    abs >= 86400 ? `${Math.floor(abs / 86400)} hari` : abs >= 3600 ? `${Math.floor(abs / 3600)} jam` : `${Math.max(1, Math.floor(abs / 60))} menit`;
  return diff >= 0 ? `${unit} lagi` : `lewat ${unit}`;
}

export function percent(raised: bigint, target: bigint): number {
  if (target === 0n) return 0;
  return Number((raised * 10000n) / target) / 100;
}

export function bpsToPercent(bps: number | bigint): string {
  return (Number(bps) / 100).toLocaleString("id-ID", { maximumFractionDigits: 2 }) + "%";
}
