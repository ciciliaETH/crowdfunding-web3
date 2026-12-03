import { useEffect, useRef, useState } from "react";
import { parseEther, type ContractTransactionResponse } from "ethers";
import { getContract, getSignerContract, Phase, type Campaign, type LedgerEntry } from "../lib/chain";
import { CHAIN, FAUCETS } from "../lib/config";
import type { WalletState } from "../lib/hooks";
import { bpsToPercent, dateOnly, dateTime, eth, percent, remaining } from "../lib/format";
import { Addr, Progress, Status } from "./bits";
import { Illustration } from "./Illustration";

export type Run = (label: string, send: () => Promise<ContractTransactionResponse>) => Promise<boolean>;

function timeNote(c: Campaign, now: number): string {
  if (c.phase === Phase.Withdrawn) return "selesai";
  if (c.phase === Phase.Failed || Number(c.deadline) < now) return "sudah berakhir";
  return remaining(c.deadline, now);
}

/** Kampanye yang sedang dibuka: ilustrasi besar, angka besar, lalu rincian dan tindakan. */
export function Featured(props: {
  campaign: Campaign;
  entries: LedgerEntry[];
  now: number;
  wallet: WalletState;
  run: Run;
  busy: boolean;
}) {
  const c = props.campaign;
  const p = percent(c.raised, c.target);
  const canDonate = (c.phase === Phase.Open || c.phase === Phase.Funded) && Number(c.deadline) >= props.now;
  const dock = useDock(canDonate);
  return (
    <article className="feature" aria-labelledby={`k-${c.id}`} ref={dock.featureRef}>
      <Illustration id={c.id} title={c.title} />
      <div className="feature__body">
        <p className="feature__meta">
          <span className="mono">No. {c.id.toString().padStart(3, "0")}</span>
          <Status phase={c.phase} />
          <span>tenggat {dateOnly(c.deadline)}, {timeNote(c, props.now)}</span>
        </p>
        <h2 id={`k-${c.id}`} className="feature__title">{c.title}</h2>
        <Progress raised={c.raised} target={c.target} />
        <div className="feature__figures">
          <div>
            <span className="label">Terkumpul</span>
            <span className="big">{eth(c.raised)} <em>ETH</em></span>
          </div>
          <div className="feature__pct">
            <span className="label">Capaian</span>
            <span className="big big--sm">{p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</span>
          </div>
          <div className="feature__goal">
            <span className="label">Target</span>
            <span className="big">{eth(c.target)} <em>ETH</em></span>
          </div>
        </div>
        <CampaignDetail {...props} />
      </div>
      {dock.show && (
        <a className="dock" href="#donasi">
          Donasi ke kampanye ini
        </a>
      )}
    </article>
  );
}

/**
 * Tombol "Donasi" yang menempel di bawah layar ponsel selama kampanye terlihat
 * tetapi kotak donasinya belum, supaya pengunjung tidak perlu mencari formulir.
 */
function useDock(enabled: boolean) {
  const featureRef = useRef<HTMLElement>(null);
  const [featureIn, setFeatureIn] = useState(false);
  const [boxIn, setBoxIn] = useState(false);
  useEffect(() => {
    if (!enabled || !featureRef.current) return;
    const box = featureRef.current.querySelector("#donasi");
    const io = new IntersectionObserver((list) => {
      for (const e of list) {
        if (e.target === featureRef.current) setFeatureIn(e.isIntersecting);
        else setBoxIn(e.isIntersecting);
      }
    });
    io.observe(featureRef.current);
    if (box) io.observe(box);
    return () => io.disconnect();
  }, [enabled]);
  return { featureRef, show: enabled && featureIn && !boxIn };
}

/** Kampanye lain dalam bentuk kartu kecil; klik untuk membukanya di atas. */
export function CampaignCards({
  campaigns,
  now,
  onOpen,
}: {
  campaigns: Campaign[];
  now: number;
  onOpen: (id: bigint) => void;
}) {
  return (
    <ul className="cards">
      {campaigns.map((c) => (
        <li key={c.id.toString()}>
          <button type="button" className="card" onClick={() => onOpen(c.id)}>
            <Illustration id={c.id} title={c.title} compact />
            <span className="card__top">
              <span className="mono">No. {c.id.toString().padStart(3, "0")}</span>
              <Status phase={c.phase} />
            </span>
            <strong className="card__title">{c.title}</strong>
            <Progress raised={c.raised} target={c.target} thin />
            <span className="card__nums">
              <span>
                <b>{eth(c.raised)}</b> dari {eth(c.target)} ETH
              </span>
              <span>{timeNote(c, now)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const QUICK = ["0.001", "0.005", "0.01"];

function CampaignDetail({
  campaign: c,
  entries,
  now,
  wallet,
  run,
  busy,
}: {
  campaign: Campaign;
  entries: LedgerEntry[];
  now: number;
  wallet: WalletState;
  run: Run;
  busy: boolean;
}) {
  const [myContribution, setMyContribution] = useState<bigint>(0n);

  const fee = (c.raised * BigInt(c.feeBps)) / 10000n;
  const net = c.raised - fee;
  const isCreator = wallet.account !== null && wallet.account === c.creator.toLowerCase();
  const canDonate = (c.phase === Phase.Open || c.phase === Phase.Funded) && Number(c.deadline) >= now;
  const ready = wallet.account !== null && !wallet.wrongChain;
  const donors = new Set(entries.filter((e) => e.kind === "Donasi").map((e) => e.actor.toLowerCase())).size;

  useEffect(() => {
    if (!wallet.account) return setMyContribution(0n);
    getContract()
      .contributionOf(c.id, wallet.account)
      .then(setMyContribution)
      .catch(() => setMyContribution(0n));
  }, [c.id, c.refunded, c.raised, wallet.account]);

  const ended = !canDonate;

  return (
    <div className="detail">
      <aside className="act" aria-label="Tindakan" id="donasi">
        {canDonate && <DonateBox campaign={c} wallet={wallet} run={run} busy={busy} />}

        {ended && c.phase === Phase.Withdrawn && (
          <div className="act__section">
            <h4>Dana sudah cair</h4>
            <p className="fine">Kampanye ini selesai. Dana sudah dikirim ke penerima, buktinya ada di riwayat transaksi.</p>
          </div>
        )}

        {ended && c.phase !== Phase.Withdrawn && c.phase !== Phase.Failed && (
          <div className="act__section">
            <h4>Donasi sudah ditutup</h4>
            <p className="fine">Tenggat kampanye ini sudah lewat.</p>
          </div>
        )}

        {c.phase === Phase.Failed && (
          <div className="act__section">
            <h4>Target tidak tercapai</h4>
            <p className="fine">
              Tenggat sudah lewat sebelum target penuh, jadi dana tidak bisa dicairkan. Setiap donatur bisa menarik kembali
              donasinya sendiri.
            </p>
            {!wallet.account ? (
              <p className="fine act__hint">Pernah berdonasi di sini? Tekan Connect account dengan wallet yang Anda pakai untuk menariknya.</p>
            ) : myContribution > 0n ? (
              <button
                className="btn btn--ink"
                type="button"
                disabled={!ready || busy}
                onClick={() => run(`Menarik kembali ${eth(myContribution, 6)} ETH dari kampanye No. ${c.id}`, async () => (await getSignerContract()).refund(c.id))}
              >
                Tarik kembali {eth(myContribution, 6)} ETH
              </button>
            ) : (
              <p className="fine act__hint">Wallet ini tidak punya donasi yang perlu ditarik di kampanye ini.</p>
            )}
          </div>
        )}

        {c.phase === Phase.Funded && isCreator && (
          <div className="act__section">
            <h4>Cairkan dana</h4>
            <p className="fine">Target sudah penuh. Saat dicairkan, ETH langsung dikirim ke penerima, tidak lewat wallet Anda.</p>
            <button
              className="btn btn--ink"
              type="button"
              disabled={!ready || busy}
              onClick={() => run(`Mencairkan dana kampanye No. ${c.id}`, async () => (await getSignerContract()).withdraw(c.id))}
            >
              Cairkan ke penerima
            </button>
          </div>
        )}

        {c.phase !== Phase.Failed && (
          <details className="act__section act__more">
            <summary>{c.phase === Phase.Withdrawn ? "Rincian pencairan" : "Ke mana dana ini pergi?"}</summary>
            <dl className="split">
              <div>
                <dt>Ke penerima</dt>
                <dd className="mono">{eth(net, 6)} ETH</dd>
              </div>
              <div>
                <dt>Biaya operasional ({bpsToPercent(c.feeBps)})</dt>
                <dd className="mono">{eth(fee, 6)} ETH</dd>
              </div>
            </dl>
            <p className="fine">
              Dihitung oleh smart contract dari dana yang terkumpul. Biaya lebih dari 10% ditolak kontrak, dan dana hanya bisa
              cair bila target penuh.
            </p>
          </details>
        )}

        {wallet.account && myContribution > 0n && c.phase !== Phase.Failed && (
          <p className="fine act__mine">
            Anda sudah berdonasi <strong className="mono">{eth(myContribution, 6)} ETH</strong> di kampanye ini.
          </p>
        )}
      </aside>

      <div className="detail__main">
        {c.description && <p className="detail__desc">{c.description}</p>}
        <p className="detail__donors">
          {donors} donatur · biaya operasional {bpsToPercent(c.feeBps)} · dibuka {dateOnly(c.createdAt)}
        </p>
        <table className="parties">
          <caption>Tercatat di kontrak</caption>
          <tbody>
            <tr>
              <th scope="row">Pembuat kampanye</th>
              <td>
                <Addr value={c.creator} />
              </td>
            </tr>
            <tr>
              <th scope="row">Penerima dana</th>
              <td>
                <Addr value={c.beneficiary} />
              </td>
            </tr>
            <tr>
              <th scope="row">Wallet biaya operasional</th>
              <td>{c.feeBps > 0 ? <Addr value={c.opsWallet} /> : <span className="muted">tidak ada (biaya 0%)</span>}</td>
            </tr>
            <tr>
              <th scope="row">Dibuka · tenggat</th>
              <td>
                {dateTime(c.createdAt)} · {dateTime(c.deadline)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * Kotak donasi yang menuntun pengguna baru langkah demi langkah:
 * pasang MetaMask, sambungkan wallet, pindah ke Sepolia, punya ETH testnet, lalu kirim.
 * Hanya langkah yang sedang dibutuhkan yang ditampilkan sebagai tombol.
 */
function DonateBox({ campaign: c, wallet, run, busy }: { campaign: Campaign; wallet: WalletState; run: Run; busy: boolean }) {
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);

  const step = !wallet.installed
    ? 1
    : wallet.account === null
      ? 2
      : wallet.wrongChain
        ? 3
        : wallet.balance !== null && wallet.balance === 0n
          ? 4
          : 5;

  const steps = ["MetaMask", "Wallet", CHAIN.name, "ETH testnet"];

  function validAmount(): bigint | null {
    const v = amount.trim().replace(",", ".");
    if (!/^\d*\.?\d+$/.test(v)) {
      setAmountError("Tulis jumlahnya dalam angka, misalnya 0,005.");
      return null;
    }
    let wei: bigint;
    try {
      wei = parseEther(v);
    } catch {
      setAmountError("Maksimal 18 angka di belakang koma.");
      return null;
    }
    if (wei === 0n) {
      setAmountError("Jumlah donasi harus lebih dari 0.");
      return null;
    }
    if (wallet.balance !== null && wei >= wallet.balance) {
      setAmountError(`Saldo Anda ${eth(wallet.balance, 6)} ETH testnet. Sisakan sedikit untuk biaya gas.`);
      return null;
    }
    setAmountError(null);
    return wei;
  }

  async function donate(e: React.FormEvent) {
    e.preventDefault();
    const wei = validAmount();
    if (wei === null) return;
    const ok = await run(`Donasi ${eth(wei, 6)} ETH ke "${c.title}"`, async () => (await getSignerContract()).donate(c.id, { value: wei }));
    if (ok) {
      setAmount("");
      wallet.refreshBalance();
    }
  }

  return (
    <div className="act__section donate">
      <h4>Ikut berdonasi</h4>

      {step < 5 && (
        <ol className="steps" aria-label="Yang perlu disiapkan">
          {steps.map((label, i) => (
            <li key={label} className={i + 1 < step ? "is-done" : i + 1 === step ? "is-now" : ""}>
              <span className="steps__n">{i + 1 < step ? "✓" : i + 1}</span>
              {label}
            </li>
          ))}
        </ol>
      )}

      {step === 1 && (
        <>
          <p className="fine">
            Donasi dikirim dari wallet kripto. Pasang ekstensi MetaMask di Chrome (gratis, sekitar 2 menit), buat wallet, lalu
            kembali ke halaman ini.
          </p>
          <a className="btn btn--ink" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
            Pasang MetaMask
          </a>
          <button className="link-btn act__sub" type="button" onClick={() => window.location.reload()}>
            Sudah terpasang? Muat ulang halaman
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <p className="fine">Tekan Connect account supaya halaman ini bisa meminta MetaMask mengirim donasi. Tidak ada uang yang bergerak sebelum Anda menekan Konfirmasi di MetaMask.</p>
          <button className="btn btn--ink" type="button" onClick={wallet.connect}>
            Connect account
          </button>
        </>
      )}

      {step === 3 && (
        <>
          <p className="fine">Wallet Anda masih di network lain. Kampanye ini ada di testnet {CHAIN.name}; MetaMask akan meminta izin untuk pindah.</p>
          <button className="btn btn--ink" type="button" onClick={wallet.switchChain}>
            Pindah ke {CHAIN.name}
          </button>
        </>
      )}

      {step === 4 && (
        <>
          <p className="fine">
            Saldo ETH testnet di wallet ini masih 0. ETH testnet gratis dan tidak bernilai uang; ambil dari salah satu faucet di
            bawah dengan menempelkan alamat wallet Anda.
          </p>
          <ul className="faucets">
            {FAUCETS.map((f) => (
              <li key={f.url}>
                <a className="link" href={f.url} target="_blank" rel="noreferrer">
                  {f.name}
                </a>{" "}
                <span className="muted">({f.note})</span>
              </li>
            ))}
          </ul>
          <button className="btn btn--line" type="button" onClick={wallet.refreshBalance}>
            Sudah dapat, cek saldo lagi
          </button>
        </>
      )}

      {step === 5 && (
        <form onSubmit={donate} noValidate>
          <label className="field">
            <span>Jumlah (ETH testnet)</span>
            <input
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,005"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setAmountError(null);
              }}
              aria-invalid={!!amountError}
            />
          </label>
          <div className="chips">
            {QUICK.map((q) => (
              <button type="button" key={q} onClick={() => setAmount(q.replace(".", ","))} aria-pressed={amount.replace(",", ".") === q}>
                {q.replace(".", ",")}
              </button>
            ))}
          </div>
          {amountError && <p className="field-error">{amountError}</p>}
          <button className="btn btn--ink" type="submit" disabled={busy}>
            {busy ? "Menunggu transaksi…" : amount ? `Kirim ${amount} ETH` : "Kirim donasi"}
          </button>
          {wallet.balance !== null && <p className="fine act__sub">Saldo wallet: {eth(wallet.balance, 6)} ETH testnet. Biaya gas dibayar terpisah, biasanya kurang dari 0,001.</p>}
        </form>
      )}
    </div>
  );
}

/** Kampanye arsip: daftar ringkas yang dilipat, tetap bisa dibuka satu per satu. */
export function ArchiveList({
  campaigns,
  openId,
  onOpen,
}: {
  campaigns: Campaign[];
  openId: bigint | null;
  onOpen: (id: bigint) => void;
}) {
  return (
    <details className="archive">
      <summary>
        <span>Arsip</span>
        <span className="muted">{campaigns.length} kampanye pertama di kontrak ini</span>
      </summary>
      <p className="fine archive__note">
        Kampanye-kampanye ini dibuat saat kontrak baru terpasang, untuk memastikan donasi, pencairan, dan pengembalian dana
        berjalan sesuai aturan. Catatannya tetap terbuka dan bisa dicocokkan di Etherscan.
      </p>
      <ul>
        {campaigns.map((c) => (
          <li key={c.id.toString()}>
            <button type="button" onClick={() => onOpen(c.id)} aria-current={openId === c.id}>
              <span className="mono">No. {c.id.toString().padStart(3, "0")}</span>
              <span className="archive__title">{c.title}</span>
              <Status phase={c.phase} />
              <span className="archive__amt">
                {eth(c.raised)} / {eth(c.target)} ETH
              </span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
