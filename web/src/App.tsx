import { useMemo } from "react";
import { CampaignLedger } from "./components/Campaigns";
import { CreateForm } from "./components/CreateForm";
import { Addr, SectionHead, TxLink } from "./components/bits";
import { Phase } from "./lib/chain";
import { CHAIN, CONTRACT_ADDRESS, IS_CONFIGURED, addressUrl, txUrl } from "./lib/config";
import { dateTime, eth, shortAddr } from "./lib/format";
import { useChainData, useTx, useWallet } from "./lib/hooks";

export default function App() {
  const wallet = useWallet();
  const data = useChainData();
  const { tx, busy, run, dismiss } = useTx(data.refresh);

  const totals = useMemo(() => {
    let raised = 0n;
    let disbursed = 0n;
    let refunded = 0n;
    for (const c of data.campaigns) {
      raised += c.raised;
      refunded += c.refunded;
      if (c.phase === Phase.Withdrawn) disbursed += c.raised;
    }
    return { raised, disbursed, refunded, held: raised - disbursed - refunded };
  }, [data.campaigns]);

  return (
    <>
      <header className="masthead">
        <div className="wrap masthead__inner">
          <a className="wordmark" href="#top" aria-label="Buku Kas Terbuka, ke atas">
            <span className="wordmark__seal" aria-hidden="true" />
            Buku Kas Terbuka
          </a>
          <div className="masthead__right">
            <span className={`net${wallet.wrongChain ? " net--warn" : ""}`}>
              <span className="net__dot" aria-hidden="true" />
              {wallet.wrongChain ? "Jaringan dompet salah" : CHAIN.name}
            </span>
            {!wallet.installed ? (
              <a className="btn btn--small" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
                Pasang MetaMask
              </a>
            ) : wallet.account === null ? (
              <button className="btn btn--small" type="button" onClick={wallet.connect}>
                Hubungkan dompet
              </button>
            ) : wallet.wrongChain ? (
              <button className="btn btn--small btn--primary" type="button" onClick={wallet.switchChain}>
                Pindah ke {CHAIN.name}
              </button>
            ) : (
              <span className="account mono" title={wallet.account}>
                {shortAddr(wallet.account)}
              </span>
            )}
          </div>
        </div>
        {wallet.error && <p className="wrap banner banner--error">{wallet.error}</p>}
      </header>

      <main id="top">
        <section className="wrap hero">
          <div className="hero__text">
            <p className="kicker">Prototipe penelitian · jaringan uji {CHAIN.name}</p>
            <h1>
              Donasi yang catatannya <span className="underline">tidak bisa dihapus</span>, bahkan oleh pengelolanya.
            </h1>
            <p className="lede">
              Setiap kampanye di halaman ini adalah data di dalam satu smart contract. Target, tenggat, penerima manfaat, dan
              besar biaya operasional dikunci sejak kampanye dibuka. Siapa pun dapat mencocokkan angka di sini dengan Etherscan.
            </p>
            <div className="hero__actions">
              <a className="btn btn--primary" href="#kampanye">
                Lihat kampanye
              </a>
              <a className="btn" href="#buka">
                Buka kampanye
              </a>
            </div>
          </div>
          <ol className="rules" aria-label="Aturan kontrak">
            <li>
              <h3>Dana langsung ke penerima manfaat</h3>
              <p>Pembuat kampanye hanya memicu pencairan. ETH dikirim ke alamat penerima manfaat yang dicatat saat kampanye dibuka.</p>
            </li>
            <li>
              <h3>Biaya operasional paling tinggi 10%</h3>
              <p>Persentase ditetapkan di awal dan dipotong otomatis saat pencairan. Kontrak menolak angka di atas 10%.</p>
            </li>
            <li>
              <h3>Target tidak tercapai, dana kembali</h3>
              <p>Bila tenggat lewat sebelum target terpenuhi, setiap donatur dapat menarik kembali donasinya sendiri.</p>
            </li>
            <li>
              <h3>Semua tercatat sebagai event</h3>
              <p>Pembuatan, donasi, pencairan, dan pengembalian dana memiliki hash transaksi yang dapat dibuka publik.</p>
            </li>
          </ol>
        </section>

        <section className="totals" aria-label="Ringkasan kas">
          <div className="wrap totals__inner">
            <Total label="Kampanye" value={data.campaigns.length.toString()} />
            <Total label="Donasi masuk" value={eth(totals.raised)} unit="ETH" />
            <Total label="Sudah dicairkan" value={eth(totals.disbursed)} unit="ETH" />
            <Total label="Dikembalikan" value={eth(totals.refunded)} unit="ETH" />
            <Total label="Tertahan di kontrak" value={eth(totals.held)} unit="ETH" />
          </div>
        </section>

        <section className="wrap section" id="kampanye">
          <SectionHead no="I" title="Daftar kampanye">
            <button className="link-btn" type="button" onClick={data.refresh} disabled={data.loading}>
              Muat ulang
            </button>
          </SectionHead>
          {!IS_CONFIGURED ? (
            <Notice>
              Alamat kontrak belum diatur. Isi <code>VITE_CONTRACT_ADDRESS</code> di <code>web/.env.local</code> setelah kontrak
              di-deploy, lalu jalankan ulang <code>npm run dev</code>.
            </Notice>
          ) : data.error ? (
            <Notice tone="error">{data.error}</Notice>
          ) : data.loading ? (
            <Notice>Membaca data dari kontrak…</Notice>
          ) : data.campaigns.length === 0 ? (
            <Notice>Belum ada kampanye. Kampanye pertama dapat dibuka lewat formulir di bawah.</Notice>
          ) : (
            <CampaignLedger
              campaigns={data.campaigns}
              ledger={data.ledger}
              now={data.now}
              wallet={wallet}
              run={run}
              busy={busy}
            />
          )}
        </section>

        <section className="wrap section" id="buka">
          <SectionHead no="II" title="Buka kampanye baru" />
          <CreateForm wallet={wallet} run={run} busy={busy} />
        </section>

        <section className="wrap section" id="jurnal">
          <SectionHead no="III" title="Jurnal transaksi">
            <span className="muted">dibaca dari event kontrak</span>
          </SectionHead>
          {data.ledger.length === 0 ? (
            <Notice>Belum ada transaksi.</Notice>
          ) : (
            <table className="journal journal--full">
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Kampanye</th>
                  <th>Jenis</th>
                  <th>Alamat</th>
                  <th className="num">ETH</th>
                  <th>Hash transaksi</th>
                </tr>
              </thead>
              <tbody>
                {data.ledger.slice(0, 50).map((e) => (
                  <tr key={`${e.txHash}-${e.logIndex}`}>
                    <td data-label="Waktu">{e.timestamp ? dateTime(e.timestamp) : `blok ${e.blockNumber}`}</td>
                    <td data-label="Kampanye" className="mono">
                      #{e.campaignId.toString().padStart(3, "0")}
                    </td>
                    <td data-label="Jenis">
                      <span className={`kind kind--${e.kind.toLowerCase()}`}>{e.kind}</span>
                    </td>
                    <td data-label="Alamat">
                      <Addr value={e.actor} />
                    </td>
                    <td data-label="ETH" className="num mono">
                      {e.kind === "Dibuat" ? <span className="muted">target {eth(e.amount)}</span> : eth(e.amount, 6)}
                    </td>
                    <td data-label="Hash">
                      <TxLink hash={e.txHash} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>

      <footer className="colophon">
        <div className="wrap colophon__inner">
          <div>
            <p className="colophon__label">Kontrak</p>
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
            Prototipe skripsi Program Studi Sistem Informasi, Universitas Singaperbangsa Karawang. Berjalan di jaringan uji {CHAIN.name};
            ETH uji tidak memiliki nilai uang dan bukan alat pembayaran. Alamat dompet bersifat publik, maka jangan menuliskan data
            pribadi di kampanye.
          </p>
        </div>
      </footer>

      {tx && (
        <div className={`tx tx--${tx.stage}`} role="status" aria-live="polite">
          <div className="tx__body">
            <p className="tx__label">{tx.label}</p>
            <p className="tx__stage">
              {tx.stage === "sign" && "Menunggu persetujuan di dompet…"}
              {tx.stage === "pending" && "Terkirim. Menunggu dimasukkan ke blok…"}
              {tx.stage === "done" && `Tercatat di blok ${tx.block?.toLocaleString("id-ID") ?? ""}.`}
              {tx.stage === "error" && tx.message}
            </p>
            {tx.hash && (txUrl(tx.hash) ? <TxLink hash={tx.hash} /> : <span className="mono">{tx.hash.slice(0, 18)}…</span>)}
          </div>
          {(tx.stage === "done" || tx.stage === "error") && (
            <button className="tx__close" type="button" onClick={dismiss} aria-label="Tutup">
              ×
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Total({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="total">
      <span className="total__label">{label}</span>
      <span className="total__value">
        {value}
        {unit && <em> {unit}</em>}
      </span>
    </div>
  );
}

function Notice({ children, tone }: { children: React.ReactNode; tone?: "error" }) {
  return <div className={`notice${tone ? ` notice--${tone}` : ""}`}>{children}</div>;
}
