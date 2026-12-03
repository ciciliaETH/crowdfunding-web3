import { useEffect, useState } from "react";
import { parseEther, type ContractTransactionResponse } from "ethers";
import { getContract, getSignerContract, Phase, type Campaign, type LedgerEntry } from "../lib/chain";
import { CHAIN, FAUCETS } from "../lib/config";
import type { WalletState } from "../lib/hooks";
import { bpsToPercent, dateOnly, eth, percent, remaining } from "../lib/format";
import { Progress, Status } from "./bits";

export type Run = (label: string, send: () => Promise<ContractTransactionResponse>) => Promise<boolean>;

const QUICK = ["0.001", "0.005", "0.01"];

function timeNote(c: Campaign, now: number): string {
  if (c.phase === Phase.Withdrawn) return "selesai";
  if (c.phase === Phase.Failed || Number(c.deadline) < now) return "sudah berakhir";
  return remaining(c.deadline, now);
}

/**
 * Isi kolom kanan: keterangan kampanye, angka terkumpul/target, lalu tindakan.
 * Tombol cairkan hanya tampil bagi pembuat kampanye saat target penuh, dan tombol
 * tarik kembali hanya bagi donatur saat kampanye gagal.
 */
export function CampaignPanel({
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

  const p = percent(c.raised, c.target);
  const fee = (c.raised * BigInt(c.feeBps)) / 10000n;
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

  return (
    <article className="panel" aria-labelledby="judul-kampanye">
      <p className="panel__meta">
        <span className="mono">No. {c.id.toString().padStart(3, "0")}</span>
        <Status phase={c.phase} />
        <span>
          tenggat {dateOnly(c.deadline)}, {timeNote(c, now)}
        </span>
      </p>
      <h1 id="judul-kampanye" className="panel__title">
        {c.title}
      </h1>
      {c.description && <p className="panel__desc">{c.description}</p>}

      <div className="panel__money">
        <Progress raised={c.raised} target={c.target} />
        <div className="panel__figures">
          <div>
            <span className="label">Terkumpul · {p.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</span>
            <span className="big">
              {eth(c.raised)} <em>ETH</em>
            </span>
          </div>
          <div className="panel__goal">
            <span className="label">Target</span>
            <span className="big">
              {eth(c.target)} <em>ETH</em>
            </span>
          </div>
        </div>
        <p className="panel__fine">
          {donors} donatur · biaya operasional {bpsToPercent(c.feeBps)}
          {fee > 0n ? ` (${eth(fee, 6)} ETH)` : ""} · dana hanya cair bila target penuh
          {wallet.account && myContribution > 0n && c.phase !== Phase.Failed && (
            <>
              {" "}
              · donasi Anda <strong className="mono">{eth(myContribution, 6)} ETH</strong>
            </>
          )}
        </p>
      </div>

      <div className="act" id="donasi" aria-label="Tindakan">
        {canDonate && <DonateBox campaign={c} wallet={wallet} run={run} busy={busy} />}

        {!canDonate && c.phase === Phase.Withdrawn && (
          <div className="act__section">
            <h2>Dana sudah cair</h2>
            <p className="fine">Kampanye ini selesai. Dana sudah dikirim ke penerima, buktinya ada di donasi terbaru dan Etherscan.</p>
          </div>
        )}

        {!canDonate && c.phase !== Phase.Withdrawn && c.phase !== Phase.Failed && (
          <div className="act__section">
            <h2>Donasi sudah ditutup</h2>
            <p className="fine">Tenggat kampanye ini sudah lewat.</p>
          </div>
        )}

        {c.phase === Phase.Failed && (
          <div className="act__section">
            <h2>Target tidak tercapai</h2>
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
            <h2>Cairkan dana</h2>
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
          <details className="act__section act__more" open={c.phase === Phase.Withdrawn}>
            <summary>{c.phase === Phase.Withdrawn ? "Rincian pencairan" : "Ke mana dana ini pergi?"}</summary>
            <dl className="split">
              <div>
                <dt>Ke penerima</dt>
                <dd className="mono">{eth(c.raised - fee, 6)} ETH</dd>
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
      </div>
    </article>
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
      <h2>Ikut berdonasi</h2>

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
            Donasi dikirim lewat MetaMask. Pasang ekstensinya di Chrome, buat wallet, lalu kembali ke sini.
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
          <p className="fine">Tidak ada uang yang bergerak sebelum Anda menekan Konfirmasi di MetaMask.</p>
          <button className="btn btn--ink" type="button" onClick={wallet.connect}>
            Connect account
          </button>
        </>
      )}

      {step === 3 && (
        <>
          <p className="fine">Wallet Anda masih di network lain.</p>
          <button className="btn btn--ink" type="button" onClick={wallet.switchChain}>
            Pindah ke {CHAIN.name}
          </button>
        </>
      )}

      {step === 4 && (
        <>
          <p className="fine">
            Saldo ETH testnet Anda 0. Ambil gratis di faucet:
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
