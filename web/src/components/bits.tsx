import type { ReactNode } from "react";
import { Phase } from "../lib/chain";
import { addressUrl, txUrl } from "../lib/config";
import { percent, shortAddr, shortHash } from "../lib/format";

const STAMP: Record<Phase, { text: string; tone: string }> = {
  [Phase.Open]: { text: "Dibuka", tone: "ink" },
  [Phase.Funded]: { text: "Target tercapai", tone: "green" },
  [Phase.Withdrawn]: { text: "Dicairkan", tone: "green-solid" },
  [Phase.Failed]: { text: "Gagal · refund", tone: "red" },
};

/** Status kampanye dalam bentuk cap stempel. */
export function Stamp({ phase }: { phase: Phase }) {
  const s = STAMP[phase];
  return <span className={`stamp stamp--${s.tone}`}>{s.text}</span>;
}

/** Bilah kemajuan bergaya penggaris: garis skala tiap 10%. */
export function Ruler({ raised, target, compact = false }: { raised: bigint; target: bigint; compact?: boolean }) {
  const p = percent(raised, target);
  const width = Math.min(100, p);
  return (
    <div className={`ruler${compact ? " ruler--compact" : ""}`} role="img" aria-label={`${p.toFixed(1)}% dari target`}>
      <div className="ruler__fill" style={{ width: `${width}%` }} />
      {p > 100 && <div className="ruler__over" title="Melebihi target" />}
      <div className="ruler__ticks" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => (
          <span key={i} className={i % 5 === 0 ? "major" : ""} />
        ))}
      </div>
    </div>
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

export function SectionHead({ no, title, children }: { no: string; title: string; children?: ReactNode }) {
  return (
    <header className="section-head">
      <span className="section-head__no">{no}</span>
      <h2>{title}</h2>
      {children && <div className="section-head__aside">{children}</div>}
    </header>
  );
}
