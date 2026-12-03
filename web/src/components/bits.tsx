import { useState, type ReactNode } from "react";
import { Phase } from "../lib/chain";
import { addressUrl, txUrl } from "../lib/config";
import { percent, shortAddr, shortHash } from "../lib/format";

const STATUS: Record<Phase, { text: string; tone: string }> = {
  [Phase.Open]: { text: "Berjalan", tone: "open" },
  [Phase.Funded]: { text: "Target penuh", tone: "funded" },
  [Phase.Withdrawn]: { text: "Sudah cair", tone: "done" },
  [Phase.Failed]: { text: "Gagal", tone: "failed" },
};

/** Status kampanye dalam bentuk label kecil. */
export function Status({ phase }: { phase: Phase }) {
  const s = STATUS[phase];
  return <span className={`status status--${s.tone}`}>{s.text}</span>;
}

/** Bilah kemajuan dana. Bila melebihi target, kelebihannya ditandai garis di ujung. */
export function Progress({ raised, target, thin = false }: { raised: bigint; target: bigint; thin?: boolean }) {
  const p = percent(raised, target);
  return (
    <div className={`progress${thin ? " progress--thin" : ""}`} role="img" aria-label={`${p.toFixed(1)}% dari target`}>
      <div className="progress__fill" style={{ width: `${Math.min(100, p)}%` }} />
    </div>
  );
}

/* ---------- identikon alamat ---------- */

function hashBytes(hex: string): number[] {
  const h = hex.toLowerCase().replace(/^0x/, "");
  const out: number[] = [];
  for (let i = 0; i < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16) || 0);
  return out;
}

const AVATAR_BG = ["#d9f24a", "#b5c95a", "#e6e6df", "#c9d98a", "#f0f5c8"];

/**
 * Gambar 5×5 simetris yang diturunkan dari alamat wallet, pengganti foto profil.
 * Alamat yang sama selalu menghasilkan gambar yang sama, jadi donatur bisa dikenali
 * tanpa nama.
 */
export function Avatar({ address, size = 36 }: { address: string; size?: number }) {
  const b = hashBytes(address);
  const bg = AVATAR_BG[b[0] % AVATAR_BG.length];
  const cells: ReactNode[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      if (b[1 + y * 3 + x] % 2 === 0) continue;
      cells.push(<rect key={`${x}-${y}`} x={1 + x * 2} y={1 + y * 2} width="2" height="2" />);
      if (x < 2) cells.push(<rect key={`m${x}-${y}`} x={1 + (4 - x) * 2} y={1 + y * 2} width="2" height="2" />);
    }
  }
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 12 12" aria-hidden="true">
      <rect width="12" height="12" rx="2.5" fill={bg} />
      <g fill="#111">{cells}</g>
    </svg>
  );
}

export function Addr({ value, label }: { value: string; label?: string }) {
  const url = addressUrl(value);
  const text = label ?? shortAddr(value);
  return url ? (
    <a className="mono link" href={url} target="_blank" rel="noreferrer" title={value}>
      {text}
    </a>
  ) : (
    <span className="mono" title={value}>
      {text}
    </span>
  );
}

export function TxLink({ hash }: { hash: string }) {
  const url = txUrl(hash);
  return url ? (
    <a className="mono link" href={url} target="_blank" rel="noreferrer" title={hash}>
      {shortHash(hash)}
    </a>
  ) : (
    <span className="mono" title={hash}>
      {shortHash(hash)}
    </span>
  );
}

/** Panel lipat di kolom kanan (riwayat, statistik, aturan). */
export function Fold({ title, defaultOpen = false, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`fold${open ? " is-open" : ""}`}>
      <button type="button" className="fold__head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <h2>{title}</h2>
        <svg className="fold__chev" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M4 7l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && <div className="fold__body">{children}</div>}
    </section>
  );
}
