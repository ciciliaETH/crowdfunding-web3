import { useEffect, useState } from "react";
import { parseEther, type ContractTransactionResponse } from "ethers";
import { getContract, getSignerContract, Phase, type Campaign, type LedgerEntry } from "../lib/chain";
import { CHAIN } from "../lib/config";
import { bpsToPercent, dateOnly, dateTime, eth, percent, remaining } from "../lib/format";
import { Addr, Progress, Status } from "./bits";
import { Illustration } from "./Illustration";

type Wallet = { account: string | null; wrongChain: boolean };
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
  wallet: Wallet;
  run: Run;
  busy: boolean;
}) {
  const c = props.campaign;
  const p = percent(c.raised, c.target);
  return (
    <article className="feature" aria-labelledby={`k-${c.id}`}>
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
    </article>
  );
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

const QUICK = ["0.01", "0.05", "0.1"];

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
  wallet: Wallet;
  run: Run;
  busy: boolean;
}) {
  const [amount, setAmount] = useState("");
  const [amountError, setAmountError] = useState<string | null>(null);
  const [myContribution, setMyContribution] = useState<bigint>(0n);

  const fee = (c.raised * BigInt(c.feeBps)) / 10000n;
  const net = c.raised - fee;
  const isCreator = wallet.account !== null && wallet.account === c.creator.toLowerCase();
  const canDonate = (c.phase === Phase.Open || c.phase === Phase.Funded) && Number(c.deadline) >= now;
  const canAct = wallet.account !== null && !wallet.wrongChain && !busy;
  const donors = new Set(entries.filter((e) => e.kind === "Donasi").map((e) => e.actor.toLowerCase())).size;

  useEffect(() => {
    if (!wallet.account) return setMyContribution(0n);
    getContract()
      .contributionOf(c.id, wallet.account)
      .then(setMyContribution)
      .catch(() => setMyContribution(0n));
  }, [c.id, c.refunded, c.raised, wallet.account]);

  function validAmount(): bigint | null {
    const v = amount.trim().replace(",", ".");
    if (!/^\d*\.?\d+$/.test(v)) {
      setAmountError("Tulis jumlahnya dalam angka, misalnya 0,05.");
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
    setAmountError(null);
    return wei;
  }

  async function donate(e: React.FormEvent) {
    e.preventDefault();
    const wei = validAmount();
    if (wei === null) return;
    const ok = await run(`Mengirim donasi ${eth(wei, 6)} ETH ke kampanye #${c.id}`, async () =>
      (await getSignerContract()).donate(c.id, { value: wei }),
    );
    if (ok) setAmount("");
  }

  return (
    <div className="detail">
      <div className="detail__main">
        {c.description && <p className="detail__desc">{c.description}</p>}

        <p className="detail__donors">
          {donors} donatur · potongan operasional {bpsToPercent(c.feeBps)} · dibuka {dateOnly(c.createdAt)}
        </p>
        <table className="parties">
          <caption>Tercatat di kontrak</caption>
          <tbody>
            <tr>
              <th scope="row">Penggalang</th>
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
              <th scope="row">Wallet operasional</th>
              <td>{c.feeBps > 0 ? <Addr value={c.opsWallet} /> : <span className="muted">tidak ada (potongan 0%)</span>}</td>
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

      <aside className="act" aria-label="Tindakan">
        {c.phase === Phase.Failed ? (
          <div className="act__section">
            <h4>Rincian dana</h4>
            <dl className="split">
              <div>
                <dt>Sudah dikembalikan</dt>
                <dd className="mono">{eth(c.refunded, 6)} ETH</dd>
              </div>
              <div>
                <dt>Belum ditarik donatur</dt>
                <dd className="mono">{eth(c.raised - c.refunded, 6)} ETH</dd>
              </div>
            </dl>
            <p className="fine">Kampanye yang gagal tidak bisa dicairkan. Uangnya tetap di kontrak sampai tiap donatur menariknya sendiri.</p>
          </div>
        ) : (
          <div className="act__section">
            <h4>{c.phase === Phase.Withdrawn ? "Hasil pencairan" : "Kalau dicairkan sekarang"}</h4>
            <dl className="split">
              <div>
                <dt>Ke penerima</dt>
                <dd className="mono">{eth(net, 6)} ETH</dd>
              </div>
              <div>
                <dt>Potongan operasional ({bpsToPercent(c.feeBps)})</dt>
                <dd className="mono">{eth(fee, 6)} ETH</dd>
              </div>
            </dl>
            <p className="fine">Pembagian ini dihitung kontrak, bukan situs. Potongan lebih dari 10% tidak mungkin terjadi.</p>
          </div>
        )}

        {canDonate && (
          <form className="act__section" onSubmit={donate} noValidate>
            <h4>Ikut berdonasi</h4>
            <label className="field">
              <span>Jumlah (ETH testnet)</span>
              <input
                inputMode="decimal"
                autoComplete="off"
                placeholder="0,05"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-invalid={!!amountError}
              />
            </label>
            <div className="chips">
              {QUICK.map((q) => (
                <button type="button" key={q} onClick={() => setAmount(q)}>
                  {q.replace(".", ",")}
                </button>
              ))}
            </div>
            {amountError && <p className="field-error">{amountError}</p>}
            <button className="btn btn--ink" type="submit" disabled={!canAct}>
              Kirim donasi
            </button>
            {!wallet.account && <p className="fine">Sambungkan wallet dulu untuk berdonasi.</p>}
            {wallet.wrongChain && <p className="fine">Wallet Anda masih di network lain. Pindah ke {CHAIN.name} lewat tombol di atas.</p>}
          </form>
        )}

        {c.phase === Phase.Funded && (
          <div className="act__section">
            <h4>Pencairan</h4>
            <p className="fine">
              {isCreator
                ? "Target sudah penuh. Saat dicairkan, ETH langsung dikirim ke penerima, tidak lewat wallet Anda."
                : "Hanya penggalang kampanye ini yang bisa mencairkan dana."}
            </p>
            <button
              className="btn btn--line"
              type="button"
              disabled={!canAct || !isCreator}
              onClick={() => run(`Mencairkan dana kampanye #${c.id}`, async () => (await getSignerContract()).withdraw(c.id))}
            >
              Cairkan dana
            </button>
          </div>
        )}

        {c.phase === Phase.Failed && (
          <div className="act__section">
            <h4>Tarik kembali donasi</h4>
            <p className="fine">
              Tenggat sudah lewat dan target tidak penuh. Donasi Anda di kampanye ini:{" "}
              <strong className="mono">{eth(myContribution, 6)} ETH</strong>
            </p>
            <button
              className="btn btn--line"
              type="button"
              disabled={!canAct || myContribution === 0n}
              onClick={() => run(`Menarik donasi dari kampanye #${c.id}`, async () => (await getSignerContract()).refund(c.id))}
            >
              Tarik donasi saya
            </button>
          </div>
        )}

        {c.phase === Phase.Withdrawn && (
          <div className="act__section">
            <h4>Selesai</h4>
            <p className="fine">Dana sudah dikirim ke penerima. Buktinya ada di riwayat transaksi kampanye ini.</p>
          </div>
        )}

        {wallet.account && myContribution > 0n && c.phase !== Phase.Failed && (
          <p className="fine act__mine">
            Donasi Anda di kampanye ini: <strong className="mono">{eth(myContribution, 6)} ETH</strong>
          </p>
        )}
      </aside>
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
