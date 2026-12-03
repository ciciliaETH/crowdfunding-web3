import { useEffect, useMemo, useState } from "react";
import { ArchiveList, CampaignCards, Featured } from "./components/Campaigns";
import { CreateForm } from "./components/CreateForm";
import { Avatar, Fold, TxLink } from "./components/bits";
import { Phase, type LedgerEntry } from "./lib/chain";
import { ARCHIVED_IDS, CHAIN, FAUCETS, CONTRACT_ADDRESS, IS_CONFIGURED, addressUrl, txUrl } from "./lib/config";
import { eth, shortAddr } from "./lib/format";
import { useChainData, useTx, useWallet } from "./lib/hooks";

export default function App() {
  const wallet = useWallet();
  const data = useChainData();
  const { tx, busy, run, dismiss } = useTx(data.refresh);
  const [openId, setOpenId] = useState<bigint | null>(null);
  const [query, setQuery] = useState("");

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
  const others = useMemo(() => {
    const q = query.trim().toLowerCase();
    return active
      .filter((c) => c.id !== openId)
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
  }, [active, openId, query]);

  const totals = useMemo(() => {
    let raised = 0n;
    let disbursed = 0n;
    let refunded = 0n;
    for (const c of active) {
      raised += c.raised;
      refunded += c.refunded;
      if (c.phase === Phase.Withdrawn) disbursed += c.raised;
    }
    const donors = new Set(activeLedger.filter((e) => e.kind === "Donasi").map((e) => e.actor.toLowerCase())).size;
    return { raised, disbursed, refunded, held: raised - disbursed - refunded, donors };
  }, [active, activeLedger]);

  function open(id: bigint) {
    setOpenId(id);
    document.getElementById("kampanye")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="page">
      <header className="bar">
        <div className="bar__inner">
          <a className="wordmark" href="#kampanye">
            <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
              <rect x="2" y="5" width="22" height="17" rx="3" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <path d="M2 11h22" stroke="currentColor" strokeWidth="2.4" />
              <circle cx="13" cy="16.5" r="2.4" fill="currentColor" />
            </svg>
            Buku Kas Terbuka
          </a>
          <label className="search">
            <span className="sr-only">Cari kampanye</span>
            <input type="search" placeholder="Cari kampanye" value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <nav className="bar__nav" aria-label="Bagian halaman">
            <a href="#kampanye">Kampanye</a>
            <a href="#riwayat">Riwayat</a>
            <a href="#buka">Mulai kampanye</a>
          </nav>
          <div className="bar__wallet">
            <span className={`net${wallet.wrongChain ? " net--warn" : ""}`} title="Network yang dipakai halaman ini">
              {wallet.wrongChain ? "Network lain" : CHAIN.name}
            </span>
            {!wallet.installed ? (
              <a className="btn btn--ink" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                Pasang MetaMask
              </a>
            ) : wallet.account === null ? (
              <button className="btn btn--ink" type="button" onClick={wallet.connect}>
                Sambungkan wallet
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

      <main className="layout">
        <div className="layout__main" id="kampanye">
          <div className="intro">
            <h1>Kampanye</h1>
            <p>
              Donasi yang catatannya tidak bisa dihapus, bahkan oleh pengelolanya. Target, tenggat, penerima, dan potongan biaya
              dikunci di smart contract sejak kampanye dimulai, dan setiap angka di halaman ini bisa Anda cocokkan sendiri di
              Etherscan.
            </p>
            <details className="howto">
              <summary>Baru pertama kali pakai wallet? Lihat caranya</summary>
              <ol>
                <li>
                  Pasang{" "}
                  <a className="link" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                    MetaMask
                  </a>{" "}
                  di Chrome, lalu buat wallet. Simpan frasa pemulihannya di kertas.
                </li>
                <li>
                  Ambil ETH testnet gratis dari{" "}
                  <a className="link" href={FAUCETS[0].url} target="_blank" rel="noreferrer">
                    {FAUCETS[0].name}
                  </a>{" "}
                  atau{" "}
                  <a className="link" href={FAUCETS[1].url} target="_blank" rel="noreferrer">
                    {FAUCETS[1].name}
                  </a>
                  . ETH testnet tidak bernilai uang.
                </li>
                <li>Pilih kampanye, tekan Sambungkan wallet, isi jumlah, lalu tekan Konfirmasi di MetaMask.</li>
                <li>Setelah tercatat, donasi Anda muncul di Riwayat transaksi lengkap dengan tautan bukti ke Etherscan.</li>
              </ol>
            </details>
          </div>

          {!IS_CONFIGURED ? (
            <Notice>
              Halaman ini belum tersambung ke kontrak. Isi <code>VITE_CONTRACT_ADDRESS</code> di <code>web/.env.local</code>{" "}
              setelah kontrak di-deploy, lalu jalankan ulang <code>npm run dev</code>.
            </Notice>
          ) : data.error ? (
            <Notice tone="error">{data.error}</Notice>
          ) : data.loading && data.campaigns.length === 0 ? (
            <Notice>Membaca data kampanye dari jaringan…</Notice>
          ) : !featured ? (
            <Notice>Belum ada kampanye yang tercatat. Kampanye pertama bisa dimulai lewat formulir di bawah.</Notice>
          ) : (
            <Featured
              key={featured.id.toString()}
              campaign={featured}
              entries={data.ledger.filter((e) => e.campaignId === featured.id)}
              now={data.now}
              wallet={wallet}
              run={run}
              busy={busy}
            />
          )}

          {(active.length > 1 || (featured !== null && ARCHIVED_IDS.has(featured.id) && active.length > 0)) && (
            <section className="more" aria-labelledby="lain">
              <div className="more__head">
                <h2 id="lain">Kampanye lain</h2>
                <span className="muted">{query ? `${others.length} cocok dengan "${query}"` : `${others.length} kampanye`}</span>
              </div>
              {others.length === 0 ? (
                <p className="muted">Tidak ada kampanye lain yang judulnya cocok.</p>
              ) : (
                <CampaignCards campaigns={others} now={data.now} onOpen={open} />
              )}
            </section>
          )}

          {archived.length > 0 && <ArchiveList campaigns={archived} openId={openId} onOpen={open} />}
        </div>

        <aside className="layout__side">
          <Fold title="Riwayat transaksi" defaultOpen>
            <History ledger={featured && ARCHIVED_IDS.has(featured.id) ? data.ledger : activeLedger} titles={new Map(data.campaigns.map((c) => [c.id, c.title]))} currentId={openId} onRefresh={data.refresh} loading={data.loading} />
          </Fold>
          <Fold title="Statistik">
            <dl className="stats">
              <Stat label="Kampanye" value={active.length.toString()} />
              <Stat label="Donatur" value={totals.donors.toString()} />
              <Stat label="Donasi masuk" value={eth(totals.raised)} unit="ETH" />
              <Stat label="Sudah cair" value={eth(totals.disbursed)} unit="ETH" />
              <Stat label="Dikembalikan" value={eth(totals.refunded)} unit="ETH" />
              <Stat label="Masih di kontrak" value={eth(totals.held)} unit="ETH" />
            </dl>
          </Fold>
          <Fold title="Aturan kontrak">
            <ol className="rules">
              <li>
                <b>Dana langsung ke penerima.</b> Penggalang hanya menekan tombol cair. Kontrak mengirim ETH ke alamat penerima yang
                dicatat sejak awal, bukan ke wallet penggalang.
              </li>
              <li>
                <b>Potongan biaya paling banyak 10%.</b> Besarnya ditetapkan saat kampanye dimulai dan dipotong kontrak ketika dana
                cair. Angka di atas 10% langsung ditolak.
              </li>
              <li>
                <b>Target tidak penuh, uang kembali.</b> Bila tenggat lewat dan target belum terpenuhi, dana tidak bisa dicairkan.
                Setiap donatur menarik kembali donasinya sendiri.
              </li>
              <li>
                <b>Setiap gerak dana punya bukti.</b> Kampanye baru, donasi, pencairan, dan pengembalian dana masing-masing punya hash
                transaksi yang bisa dibuka siapa saja.
              </li>
            </ol>
          </Fold>
        </aside>
      </main>

      <section className="create" id="buka" aria-labelledby="buka-judul">
        <div className="create__inner">
          <div className="create__intro">
            <h2 id="buka-judul">Mulai kampanye</h2>
            <p>
              Isi tujuh kolom, lalu konfirmasi di MetaMask. Begitu terbit, kampanye tercatat di testnet {CHAIN.name} dan tidak bisa
              diubah lagi.
            </p>
          </div>
          <CreateForm wallet={wallet} run={run} busy={busy} />
        </div>
      </section>

      <footer className="foot">
        <div className="foot__inner">
          <div>
            <p className="foot__label">Kontrak</p>
            {IS_CONFIGURED ? (
              addressUrl(CONTRACT_ADDRESS) ? (
                <a className="mono link" href={`${addressUrl(CONTRACT_ADDRESS)}#code`} target="_blank" rel="noreferrer">
                  {CONTRACT_ADDRESS}
                </a>
              ) : (
                <span className="mono">{CONTRACT_ADDRESS}</span>
              )
            ) : (
              <span className="muted">belum di-deploy</span>
            )}
          </div>
          <p className="fine">
            Prototipe skripsi Program Studi Sistem Informasi, Universitas Singaperbangsa Karawang. Halaman ini berjalan di testnet{" "}
            {CHAIN.name}. ETH testnet tidak bernilai uang dan bukan alat pembayaran. Semua yang tercatat di sini bisa dibaca publik,
            jadi jangan menulis data pribadi di kampanye.
          </p>
        </div>
      </footer>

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

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {value}
        {unit && <em> {unit}</em>}
      </dd>
    </div>
  );
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return <div className={`notice${tone ? ` notice--${tone}` : ""}`}>{children}</div>;
}
