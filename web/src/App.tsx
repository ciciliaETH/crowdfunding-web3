import { useEffect, useMemo, useState } from "react";
import { ArchiveList, CampaignList, Featured } from "./components/Campaigns";
import { CreateForm } from "./components/CreateForm";
import { Avatar, TxLink } from "./components/bits";
import { Phase, type LedgerEntry } from "./lib/chain";
import { ARCHIVED_IDS, CHAIN, CONTRACT_ADDRESS, IS_CONFIGURED, addressUrl, txUrl } from "./lib/config";
import { eth, shortAddr } from "./lib/format";
import { useChainData, useTx, useWallet } from "./lib/hooks";

export default function App() {
  const wallet = useWallet();
  const data = useChainData();
  const { tx, busy, run, dismiss } = useTx(data.refresh);
  const [openId, setOpenId] = useState<bigint | null>(null);
  const [creating, setCreating] = useState(false);

  // Kampanye arsip (pemeriksaan alur di awal) dipisah dari daftar utama.
  const active = useMemo(() => data.campaigns.filter((c) => !ARCHIVED_IDS.has(c.id)), [data.campaigns]);
  const archived = useMemo(() => data.campaigns.filter((c) => ARCHIVED_IDS.has(c.id)), [data.campaigns]);
  const activeLedger = useMemo(() => data.ledger.filter((e) => !ARCHIVED_IDS.has(e.campaignId)), [data.ledger]);

  // Kampanye yang dibuka lebih dulu: yang masih berjalan dan sudah punya donasi
  // (terbaru dulu). Bila tidak ada, kampanye dengan dana terkumpul terbesar.
  // Kampanye kosong dan kampanye arsip tidak dijadikan sorotan kecuali hanya itu yang ada.
  useEffect(() => {
    if (openId !== null || data.campaigns.length === 0) return;
    const pool = active.length > 0 ? active : data.campaigns;
    const running = pool.find((c) => (c.phase === Phase.Open || c.phase === Phase.Funded) && c.raised > 0n);
    const biggest = pool.reduce((a, c) => (c.raised > a.raised ? c : a), pool[0]);
    setOpenId((running ?? biggest).id);
  }, [data.campaigns, active, openId]);

  const featured = data.campaigns.find((c) => c.id === openId) ?? null;

  function open(id: bigint) {
    setOpenId(id);
    if (window.matchMedia("(max-width: 860px)").matches) {
      document.getElementById("detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  return (
    <div className="page">
      <header className="bar">
        <div className="bar__inner">
          <span className="wordmark">
            <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
              <rect x="2" y="5" width="22" height="17" rx="3" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <path d="M2 11h22" stroke="currentColor" strokeWidth="2.4" />
              <circle cx="13" cy="16.5" r="2.4" fill="currentColor" />
            </svg>
            Buku Kas Terbuka
          </span>
          <div className="bar__wallet">
            <button className="btn btn--line-ink" type="button" onClick={() => setCreating(true)}>
              + Buat kampanye
            </button>
            <span className={`net${wallet.wrongChain ? " net--warn" : ""}`} title="Network yang dipakai halaman ini">
              {wallet.wrongChain ? "Network lain" : CHAIN.name}
            </span>
            {!wallet.installed ? (
              <a className="btn btn--ink" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                Pasang MetaMask
              </a>
            ) : wallet.account === null ? (
              <button className="btn btn--ink" type="button" onClick={wallet.connect}>
                Connect account
              </button>
            ) : wallet.wrongChain ? (
              <button className="btn btn--ink" type="button" onClick={wallet.switchChain}>
                Pindah ke {CHAIN.name}
              </button>
            ) : (
              <span className="account" title={wallet.account}>
                <Avatar address={wallet.account} size={22} />
                <span className="mono">{shortAddr(wallet.account)}</span>
              </span>
            )}
          </div>
        </div>
        {wallet.error && <p className="banner banner--error">{wallet.error}</p>}
      </header>

      <main className="dash">
        {!IS_CONFIGURED ? (
          <Notice>
            Halaman ini belum tersambung ke kontrak. Isi <code>VITE_CONTRACT_ADDRESS</code> di <code>web/.env.local</code>.
          </Notice>
        ) : data.error ? (
          <Notice tone="error">{data.error}</Notice>
        ) : data.loading && data.campaigns.length === 0 ? (
          <Notice>Memuat kampanye…</Notice>
        ) : (
          <>
            <section className="dash__list" aria-labelledby="judul-daftar">
              <h2 id="judul-daftar" className="dash__h">
                Kampanye <span className="muted">{active.length}</span>
              </h2>
              {active.length === 0 ? (
                <p className="muted">Belum ada kampanye.</p>
              ) : (
                <CampaignList campaigns={active} openId={openId} now={data.now} onOpen={open} />
              )}
              {archived.length > 0 && <ArchiveList campaigns={archived} openId={openId} onOpen={open} />}
            </section>

            <section className="dash__main" id="detail" aria-label="Kampanye terpilih">
              {featured ? (
                <Featured
                  key={featured.id.toString()}
                  campaign={featured}
                  entries={data.ledger.filter((e) => e.campaignId === featured.id)}
                  now={data.now}
                  wallet={wallet}
                  run={run}
                  busy={busy}
                />
              ) : (
                <Notice>Pilih kampanye di daftar.</Notice>
              )}
            </section>

            <aside className="dash__side" aria-labelledby="judul-riwayat">
              <h2 id="judul-riwayat" className="dash__h">
                Riwayat transaksi
              </h2>
              <History
                ledger={featured && ARCHIVED_IDS.has(featured.id) ? data.ledger : activeLedger}
                titles={new Map(data.campaigns.map((c) => [c.id, c.title]))}
                currentId={openId}
                onRefresh={data.refresh}
                loading={data.loading}
              />
            </aside>
          </>
        )}
      </main>

      <footer className="foot">
        <p className="fine">
          Testnet {CHAIN.name} · ETH testnet tidak bernilai uang · Kontrak{" "}
          {IS_CONFIGURED && addressUrl(CONTRACT_ADDRESS) ? (
            <a className="mono link" href={`${addressUrl(CONTRACT_ADDRESS)}#code`} target="_blank" rel="noreferrer">
              {shortAddr(CONTRACT_ADDRESS)}
            </a>
          ) : (
            <span className="mono">{IS_CONFIGURED ? shortAddr(CONTRACT_ADDRESS) : "belum di-deploy"}</span>
          )}
        </p>
      </footer>

      {creating && (
        <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="buka-judul" onClick={(e) => e.target === e.currentTarget && setCreating(false)}>
          <div className="sheet__panel">
            <div className="sheet__head">
              <h2 id="buka-judul">Buat kampanye</h2>
              <button className="tx__close" type="button" onClick={() => setCreating(false)} aria-label="Tutup">
                ×
              </button>
            </div>
            <CreateForm wallet={wallet} run={run} busy={busy} onDone={() => setCreating(false)} />
          </div>
        </div>
      )}

      {tx && (
        <div className={`tx tx--${tx.stage}`} role="status" aria-live="polite">
          <div className="tx__body">
            <p className="tx__label">{tx.label}</p>
            <ol className="tx__steps" aria-hidden="true">
              <li className={tx.stage === "sign" ? "is-now" : tx.stage === "error" && !tx.hash ? "is-bad" : "is-done"}>Konfirmasi</li>
              <li className={tx.stage === "pending" ? "is-now" : tx.stage === "done" ? "is-done" : tx.stage === "error" && tx.hash ? "is-bad" : ""}>Diproses jaringan</li>
              <li className={tx.stage === "done" ? "is-done" : ""}>Tercatat</li>
            </ol>
            <p className="tx__stage">
              {tx.stage === "sign" && "Buka jendela MetaMask, periksa jumlahnya, lalu tekan Konfirmasi."}
              {tx.stage === "pending" && "Terkirim. Biasanya tercatat dalam 10 sampai 30 detik; halaman ini akan memperbarui sendiri."}
              {tx.stage === "done" && `Berhasil, tercatat di blok ${tx.block?.toLocaleString("id-ID") ?? ""}. Angka di halaman sudah diperbarui.`}
              {tx.stage === "error" && tx.message}
            </p>
            {tx.hash &&
              (txUrl(tx.hash) ? (
                <a className="link" href={txUrl(tx.hash)!} target="_blank" rel="noreferrer">
                  Lihat bukti transaksi di Etherscan
                </a>
              ) : (
                <span className="mono">{tx.hash.slice(0, 18)}…</span>
              ))}
          </div>
          {(tx.stage === "done" || tx.stage === "error") && (
            <button className="tx__close" type="button" onClick={dismiss} aria-label="Tutup">
              ×
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const KIND_SIGN: Record<LedgerEntry["kind"], string> = {
  Dibuka: "",
  Donasi: "+",
  Dicairkan: "−",
  Dikembalikan: "−",
};

const dayFmt = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });

function History({
  ledger,
  titles,
  currentId,
  onRefresh,
  loading,
}: {
  ledger: LedgerEntry[];
  titles: Map<bigint, string>;
  currentId: bigint | null;
  onRefresh: () => void;
  loading: boolean;
}) {
  const [onlyCurrent, setOnlyCurrent] = useState(false);
  const [all, setAll] = useState(false);
  const rows = onlyCurrent && currentId !== null ? ledger.filter((e) => e.campaignId === currentId) : ledger;
  const shown = all ? rows : rows.slice(0, 6);

  const groups: { day: string; items: LedgerEntry[] }[] = [];
  for (const e of shown) {
    const day = e.timestamp ? dayFmt.format(new Date(e.timestamp * 1000)) : "Waktu belum terbaca";
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(e);
    else groups.push({ day, items: [e] });
  }

  return (
    <div className="history" id="riwayat">
      <div className="history__tools">
        <div className="seg" role="group" aria-label="Saring riwayat">
          <button type="button" aria-pressed={!onlyCurrent} onClick={() => setOnlyCurrent(false)}>
            Semua kampanye
          </button>
          <button type="button" aria-pressed={onlyCurrent} onClick={() => setOnlyCurrent(true)} disabled={currentId === null}>
            Kampanye ini
          </button>
        </div>
        <button className="link-btn" type="button" onClick={onRefresh} disabled={loading}>
          Muat ulang
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="muted history__empty">Belum ada transaksi.</p>
      ) : (
        groups.map((g) => (
          <div key={g.day} className="history__day">
            <p className="history__date">{g.day}</p>
            <ul>
              {g.items.map((e) => (
                <li key={`${e.txHash}-${e.logIndex}`} className={`hrow hrow--${e.kind.toLowerCase()}`}>
                  <Avatar address={e.actor} />
                  <span className="hrow__who">
                    <span className="hrow__name">
                      {addressUrl(e.actor) ? (
                        <a className="mono" href={addressUrl(e.actor)!} target="_blank" rel="noreferrer" title={e.actor}>
                          {shortAddr(e.actor)}
                        </a>
                      ) : (
                        <span className="mono" title={e.actor}>
                          {shortAddr(e.actor)}
                        </span>
                      )}
                    </span>
                    <span className="hrow__what">
                      {e.kind} · No. {e.campaignId.toString().padStart(3, "0")} {titles.get(e.campaignId) ?? ""}
                    </span>
                    <span className="hrow__tx">
                      {e.timestamp ? timeFmt.format(new Date(e.timestamp * 1000)) : `blok ${e.blockNumber}`} · <TxLink hash={e.txHash} />
                    </span>
                  </span>
                  <span className="hrow__amt">
                    {e.kind === "Dibuka" ? (
                      <small>target {eth(e.amount)}</small>
                    ) : (
                      <>
                        {KIND_SIGN[e.kind]}
                        {eth(e.amount, 6)}
                        {e.fee !== undefined && e.fee > 0n && <small>biaya {eth(e.fee, 6)}</small>}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
      {rows.length > 6 && (
        <button className="btn btn--line btn--block" type="button" onClick={() => setAll(!all)}>
          {all ? "Tampilkan lebih sedikit" : `Lihat semua (${rows.length})`}
        </button>
      )}
    </div>
  );
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return <div className={`notice${tone ? ` notice--${tone}` : ""}`}>{children}</div>;
}
