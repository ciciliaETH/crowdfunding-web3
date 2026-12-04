import { useMemo } from "react";
import { CampaignPanel } from "./components/Campaigns";
import { CreatePage } from "./components/CreateForm";
import { DonationBoxThumbnail, Thumbnail } from "./components/Thumbnail";
import { Avatar, TxLink } from "./components/bits";
import type { Campaign, LedgerEntry } from "./lib/chain";
import { CHAIN, CONTRACT_ADDRESS, IS_CONFIGURED, addressUrl, chosenCampaignId, txUrl } from "./lib/config";
import { eth, shortAddr } from "./lib/format";
import { useChainData, useTx, useWallet } from "./lib/hooks";

const BOOKISH = /buku|baca|perpustakaan/i;

/** Halaman formulir pembuatan kampanye ada di alamat /buat (tanpa pustaka router). */
const IS_CREATE = typeof window !== "undefined" && /\/buat\/?$/.test(window.location.pathname);

/** Kampanye yang ditampilkan: pilihan konfigurasi, atau kampanye buku terbaru, atau kampanye terbaru. */
function pick(campaigns: Campaign[]): Campaign | null {
  if (campaigns.length === 0) return null;
  const id = chosenCampaignId();
  if (id !== null) return campaigns.find((c) => c.id === id) ?? null;
  const newest = [...campaigns].sort((a, b) => Number(b.id - a.id));
  return newest.find((c) => BOOKISH.test(c.title)) ?? newest[0];
}

export default function App() {
  const wallet = useWallet();
  const data = useChainData();
  const { tx, busy, run, dismiss } = useTx(data.refresh);

  const campaign = useMemo(() => pick(data.campaigns), [data.campaigns]);
  const entries = useMemo(
    () => (campaign ? data.ledger.filter((e) => e.campaignId === campaign.id) : []),
    [data.ledger, campaign],
  );
  const contractUrl = IS_CONFIGURED ? addressUrl(CONTRACT_ADDRESS) : null;

  return (
    <div className={IS_CREATE ? "page" : "one"}>
      <header className="bar">
        <div className="bar__inner">
          <a className="wordmark" href="/" aria-label="Buku Kas Terbuka, kembali ke kampanye">
            <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="4" fill="var(--accent)" />
              <path d="M8 9h7a3 3 0 0 1 3 3v12a2.5 2.5 0 0 0-2.5-2.5H8zM24 9h-3.5a2.5 2.5 0 0 0-2.5 2.5M24 9v12.5h-6" fill="none" stroke="var(--accent-ink)" strokeWidth="2.2" strokeLinejoin="round" />
            </svg>
            Buku Kas Terbuka
          </a>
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

      {IS_CREATE ? (
        <main className="create">
          {IS_CONFIGURED ? (
            <CreatePage wallet={wallet} run={run} busy={busy} />
          ) : (
            <Notice>
              Halaman ini belum tersambung ke kontrak. Isi <code>VITE_CONTRACT_ADDRESS</code> di <code>web/.env.local</code>.
            </Notice>
          )}
        </main>
      ) : (
      <main className="one__main">
        {!IS_CONFIGURED ? (
          <Notice>
            Halaman ini belum tersambung ke kontrak. Isi <code>VITE_CONTRACT_ADDRESS</code> di <code>web/.env.local</code>.
          </Notice>
        ) : data.error ? (
          <Notice tone="error">{data.error}</Notice>
        ) : data.loading && data.campaigns.length === 0 ? (
          <Notice>Memuat kampanye…</Notice>
        ) : !campaign ? (
          <Notice>Kampanye tidak ditemukan di kontrak ini.</Notice>
        ) : (
          <>
            <section className="one__left" aria-label="Gambar dan donasi terbaru">
              <figure className="thumb">
                {BOOKISH.test(campaign.title) ? (
                  <Thumbnail label={`Gambar ilustrasi: ${campaign.title}`} />
                ) : (
                  <DonationBoxThumbnail
                    label={`Gambar ilustrasi kotak donasi: ${campaign.title}`}
                    no={`No. ${campaign.id.toString().padStart(3, "0")}`}
                  />
                )}
              </figure>
              <Recent entries={entries} contractUrl={contractUrl} onRefresh={data.refresh} loading={data.loading} />
            </section>
            <section className="one__right">
              <CampaignPanel campaign={campaign} entries={entries} now={data.now} wallet={wallet} run={run} busy={busy} />
            </section>
          </>
        )}
      </main>
      )}

      <footer className="foot">
        <p className="fine">
          Testnet {CHAIN.name} · ETH testnet tidak bernilai uang · Kontrak{" "}
          {contractUrl ? (
            <a className="mono link" href={`${contractUrl}#code`} target="_blank" rel="noreferrer">
              {shortAddr(CONTRACT_ADDRESS)}
            </a>
          ) : (
            <span className="mono">{IS_CONFIGURED ? shortAddr(CONTRACT_ADDRESS) : "belum di-deploy"}</span>
          )}
          {" · "}
          {IS_CREATE ? (
            <a className="link" href="/">
              Kembali ke kampanye
            </a>
          ) : (
            <a className="link" href="/buat">
              Buat kampanye
            </a>
          )}
        </p>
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

const whenFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Tiga transaksi terbaru kampanye ini; daftar lengkap ada di Etherscan. */
function Recent({
  entries,
  contractUrl,
  onRefresh,
  loading,
}: {
  entries: LedgerEntry[];
  contractUrl: string | null;
  onRefresh: () => void;
  loading: boolean;
}) {
  const rows = entries.slice(0, 3);
  return (
    <div className="recent">
      <div className="recent__head">
        <h2>Donasi terbaru</h2>
        <span className="recent__tools">
          <button className="link-btn" type="button" onClick={onRefresh} disabled={loading}>
            Muat ulang
          </button>
          {contractUrl && (
            <a className="link" href={contractUrl} target="_blank" rel="noreferrer">
              Semua di Etherscan
            </a>
          )}
        </span>
      </div>
      {rows.length === 0 ? (
        <p className="muted recent__empty">Belum ada transaksi.</p>
      ) : (
        <ul>
          {rows.map((e) => (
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
                <span className="hrow__tx">
                  {e.kind} · {e.timestamp ? whenFmt.format(new Date(e.timestamp * 1000)) : `blok ${e.blockNumber}`} · <TxLink hash={e.txHash} />
                </span>
              </span>
              <span className="hrow__amt">
                {e.kind === "Dibuka" ? (
                  <small>target {eth(e.amount)}</small>
                ) : (
                  <>
                    {KIND_SIGN[e.kind]}
                    {eth(e.amount, 6)}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return <div className={`notice${tone ? ` notice--${tone}` : ""}`}>{children}</div>;
}
