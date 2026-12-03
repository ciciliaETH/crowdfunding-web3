import { useEffect, useState } from "react";
import { parseEther, type ContractTransactionResponse } from "ethers";
import { getContract, getSignerContract, Phase, type Campaign, type LedgerEntry } from "../lib/chain";
import { CHAIN } from "../lib/config";
import { bpsToPercent, dateOnly, dateTime, eth, percent, remaining } from "../lib/format";
import { Addr, Ruler, Stamp, TxLink } from "./bits";

type Wallet = { account: string | null; wrongChain: boolean };
export type Run = (label: string, send: () => Promise<ContractTransactionResponse>) => Promise<boolean>;

export function CampaignLedger({
  campaigns,
  ledger,
  now,
  wallet,
  run,
  busy,
}: {
  campaigns: Campaign[];
  ledger: LedgerEntry[];
  now: number;
  wallet: Wallet;
  run: Run;
  busy: boolean;
}) {
  const [openId, setOpenId] = useState<bigint | null>(null);

  useEffect(() => {
    if (openId === null && campaigns.length > 0) setOpenId(campaigns[0].id);
  }, [campaigns, openId]);

  return (
    <div className="ledger" role="list">
      <div className="ledger__head" aria-hidden="true">
        <span>No.</span>
        <span>Kampanye</span>
        <span>Terkumpul / target</span>
        <span>Tenggat</span>
        <span>Status</span>
      </div>
      {campaigns.map((c) => {
        const open = openId === c.id;
        return (
          <article key={c.id.toString()} className={`ledger__row${open ? " is-open" : ""}`} role="listitem">
            <button
              type="button"
              className="ledger__summary"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : c.id)}
            >
              <span className="ledger__no mono">{c.id.toString().padStart(3, "0")}</span>
              <span className="ledger__title">
                <strong>{c.title}</strong>
                <small>
                  penerima <span className="mono">{c.beneficiary.slice(0, 6)}…{c.beneficiary.slice(-4)}</span> · potongan{" "}
                  {bpsToPercent(c.feeBps)}
                </small>
              </span>
              <span className="ledger__money">
                <span className="figure">
                  {eth(c.raised)} <em>/ {eth(c.target)} ETH</em>
                </span>
                <Ruler raised={c.raised} target={c.target} compact />
              </span>
              <span className="ledger__date">
                {dateOnly(c.deadline)}
                <small>
                  {c.phase === Phase.Withdrawn
                    ? "selesai"
                    : c.phase === Phase.Failed || Number(c.deadline) < now
                      ? "berakhir"
                      : remaining(c.deadline, now)}
                </small>
              </span>
              <span className="ledger__status">
                <Stamp phase={c.phase} />
              </span>
            </button>
            {open && (
              <CampaignDetail
                campaign={c}
                entries={ledger.filter((e) => e.campaignId === c.id)}
                now={now}
                wallet={wallet}
                run={run}
                busy={busy}
              />
            )}
          </article>
        );
      })}
    </div>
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

        <dl className="facts">
          <div>
            <dt>Terkumpul</dt>
            <dd className="figure figure--lg">
              {eth(c.raised)} <em>ETH</em>
            </dd>
          </div>
          <div>
            <dt>Target</dt>
            <dd className="figure figure--lg">
              {eth(c.target)} <em>ETH</em>
            </dd>
          </div>
          <div>
            <dt>Capaian</dt>
            <dd className="figure figure--lg">{percent(c.raised, c.target).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%</dd>
          </div>
          <div>
            <dt>Donatur</dt>
            <dd className="figure figure--lg">{donors}</dd>
          </div>
        </dl>
        <Ruler raised={c.raised} target={c.target} />

        <table className="parties">
          <caption>Pihak yang tercatat di kontrak</caption>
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

        <History entries={entries} />
      </div>

      <aside className="slip" aria-label="Tindakan">
        {c.phase === Phase.Failed ? (
          <div className="slip__section">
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
          <div className="slip__section">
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
          <form className="slip__section" onSubmit={donate} noValidate>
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
            <button className="btn btn--primary" type="submit" disabled={!canAct}>
              Kirim donasi
            </button>
            {!wallet.account && <p className="fine">Sambungkan wallet dulu untuk berdonasi.</p>}
            {wallet.wrongChain && <p className="fine">Wallet Anda masih di network lain. Pindah ke {CHAIN.name} lewat tombol di atas.</p>}
          </form>
        )}

        {c.phase === Phase.Funded && (
          <div className="slip__section">
            <h4>Pencairan</h4>
            <p className="fine">
              {isCreator
                ? "Target sudah penuh. Saat dicairkan, ETH langsung dikirim ke penerima, tidak lewat wallet Anda."
                : "Hanya penggalang kampanye ini yang bisa mencairkan dana."}
            </p>
            <button
              className="btn"
              type="button"
              disabled={!canAct || !isCreator}
              onClick={() => run(`Mencairkan dana kampanye #${c.id}`, async () => (await getSignerContract()).withdraw(c.id))}
            >
              Cairkan dana
            </button>
          </div>
        )}

        {c.phase === Phase.Failed && (
          <div className="slip__section">
            <h4>Tarik kembali donasi</h4>
            <p className="fine">
              Tenggat sudah lewat dan target tidak penuh. Donasi Anda di kampanye ini:{" "}
              <strong className="mono">{eth(myContribution, 6)} ETH</strong>
            </p>
            <button
              className="btn"
              type="button"
              disabled={!canAct || myContribution === 0n}
              onClick={() => run(`Menarik donasi dari kampanye #${c.id}`, async () => (await getSignerContract()).refund(c.id))}
            >
              Tarik donasi saya
            </button>
          </div>
        )}

        {c.phase === Phase.Withdrawn && (
          <div className="slip__section">
            <h4>Selesai</h4>
            <p className="fine">Dana sudah dikirim ke penerima. Buktinya ada di riwayat transaksi kampanye ini.</p>
          </div>
        )}

        {wallet.account && myContribution > 0n && c.phase !== Phase.Failed && (
          <p className="fine slip__mine">
            Donasi Anda di kampanye ini: <strong className="mono">{eth(myContribution, 6)} ETH</strong>
          </p>
        )}
      </aside>
    </div>
  );
}

function History({ entries }: { entries: LedgerEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="history">
      <h4>Riwayat kampanye ini</h4>
      <table className="journal">
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Jenis</th>
            <th>Alamat</th>
            <th className="num">ETH</th>
            <th>Hash transaksi</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((e) => (
            <tr key={`${e.txHash}-${e.logIndex}`}>
              <td data-label="Waktu">{e.timestamp ? dateTime(e.timestamp) : `blok ${e.blockNumber}`}</td>
              <td data-label="Jenis">
                <span className={`kind kind--${e.kind.toLowerCase()}`}>{e.kind}</span>
              </td>
              <td data-label="Alamat">
                <Addr value={e.actor} />
              </td>
              <td data-label="ETH" className="num mono">
                {e.kind === "Dibuka" ? <span className="muted">target {eth(e.amount)}</span> : eth(e.amount, 6)}
                {e.fee !== undefined && e.fee > 0n && <small className="muted"> + biaya {eth(e.fee, 6)}</small>}
              </td>
              <td data-label="Hash">
                <TxLink hash={e.txHash} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
