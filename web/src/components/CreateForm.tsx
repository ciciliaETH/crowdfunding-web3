import { useState } from "react";
import { isAddress, parseEther } from "ethers";
import { getContract, getSignerContract } from "../lib/chain";
import { CHAIN, MAX_FEE_BPS } from "../lib/config";
import type { WalletState } from "../lib/hooks";
import type { Run } from "./Campaigns";

type Errors = Partial<Record<"title" | "beneficiary" | "target" | "deadline" | "fee" | "opsWallet" | "description", string>>;

function defaultDeadline(): string {
  const d = new Date(Date.now() + 14 * 86400_000);
  d.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

/**
 * Halaman /buat: formulir tujuh kolom untuk memanggil createCampaign.
 * Halaman utama sengaja tidak menampilkan tombol ini; tautannya ada di kaki halaman.
 */
export function CreatePage({ wallet, run, busy }: { wallet: WalletState; run: Run; busy: boolean }) {
  const [created, setCreated] = useState<{ id: bigint; title: string } | null>(null);
  return (
    <div className="create__inner">
      <p className="create__back">
        <a className="link" href="/">
          ← Kembali ke kampanye
        </a>
      </p>
      <h1 className="create__title">Buat kampanye</h1>
      <p className="create__lead">
        Kampanye tersimpan di smart contract di testnet {CHAIN.name}. Dana hanya bisa dicairkan ke alamat penerima bila target
        penuh; bila tenggat lewat sebelum itu, setiap donatur bisa menarik kembali donasinya.
      </p>
      {created && (
        <div className="notice create__done" role="status">
          Kampanye No. {created.id.toString().padStart(3, "0")} "{created.title}" sudah terbit.{" "}
          <a className="link" href={`/?kampanye=${created.id}`}>
            Buka kampanye
          </a>
        </div>
      )}
      <CreateForm wallet={wallet} run={run} busy={busy} onCreated={(id, title) => setCreated({ id, title })} />
    </div>
  );
}

export function CreateForm({
  wallet,
  run,
  busy,
  onCreated,
}: {
  wallet: WalletState;
  run: Run;
  busy: boolean;
  onCreated?: (id: bigint, title: string) => void;
}) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [target, setTarget] = useState("");
  const [deadline, setDeadline] = useState(defaultDeadline);
  const [fee, setFee] = useState("0");
  const [opsWallet, setOpsWallet] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  const feeNum = Number(fee.replace(",", "."));
  const feeBps = Math.round(feeNum * 100);

  function validate() {
    const e: Errors = {};
    const t = title.trim();
    if (t.length === 0) e.title = "Nama kampanye wajib diisi.";
    else if (new TextEncoder().encode(t).length > 80) e.title = "Nama kampanye maksimal 80 karakter.";
    if (new TextEncoder().encode(description).length > 1000) e.description = "Cerita singkat maksimal 1.000 karakter.";
    if (!isAddress(beneficiary.trim())) e.beneficiary = "Alamat ini tidak valid. Alamat wallet diawali 0x dan diikuti 40 karakter.";
    else if (/^0x0{40}$/i.test(beneficiary.trim())) e.beneficiary = "Alamat nol tidak bisa menerima dana.";

    let targetWei = 0n;
    try {
      targetWei = parseEther(target.trim().replace(",", ".") || "0");
    } catch {
      /* ditangani di bawah */
    }
    if (targetWei <= 0n) e.target = "Target harus berupa angka lebih dari 0.";

    const deadlineTs = Math.floor(new Date(deadline).getTime() / 1000);
    const now = Math.floor(Date.now() / 1000);
    if (!deadlineTs || deadlineTs <= now + 60) e.deadline = "Tenggat harus setelah hari ini.";
    else if (deadlineTs > now + 365 * 86400) e.deadline = "Tenggat paling lama 365 hari dari sekarang.";

    if (Number.isNaN(feeNum) || feeNum < 0 || feeBps > MAX_FEE_BPS) e.fee = "Potongan operasional hanya boleh 0 sampai 10.";
    if (feeBps > 0 && !isAddress(opsWallet.trim())) e.opsWallet = "Potongan di atas 0% perlu alamat wallet operasional.";

    setErrors(e);
    return Object.keys(e).length === 0 ? { targetWei, deadlineTs } : null;
  }

  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const ok = validate();
    if (!ok) return;
    const done = await run(`Menerbitkan kampanye "${title.trim()}"`, async () =>
      (await getSignerContract()).createCampaign(
        beneficiary.trim(),
        feeBps > 0 ? opsWallet.trim() : "0x0000000000000000000000000000000000000000",
        feeBps,
        ok.targetWei,
        BigInt(ok.deadlineTs),
        title.trim(),
        description.trim(),
      ),
    );
    if (done) {
      // Nomor kampanye baru = jumlah kampanye setelah transaksi tercatat.
      const count: bigint = await getContract()
        .campaignCount()
        .catch(() => 0n);
      if (count > 0n) onCreated?.(count, title.trim());
      setTitle("");
      setDescription("");
      setTarget("");
      setFee("0");
      setOpsWallet("");
    }
  }

  const canAct = wallet.account !== null && !wallet.wrongChain && !busy;

  return (
    <form className="cform" onSubmit={submit} noValidate>
      <div className="cform__grid">
        <Field no="1" label="Nama kampanye" error={errors.title} wide>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Buku cerita untuk taman baca RW 05" />
        </Field>
        <Field no="2" label="Cerita singkat" hint="Opsional. Tulisan ini tersimpan permanen dan bisa dibaca siapa saja, jadi jangan cantumkan nama lengkap, nomor HP, atau alamat rumah." error={errors.description} wide>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={1000} />
        </Field>
        <Field no="3" label="Alamat wallet penerima" hint="Dana bersih masuk ke alamat ini. Periksa dua kali, karena alamat tidak bisa diganti setelah terbit." error={errors.beneficiary} wide>
          <input className="mono" value={beneficiary} onChange={(e) => setBeneficiary(e.target.value)} placeholder="0x…" spellCheck={false} />
        </Field>
        <Field no="4" label="Target (ETH testnet)" error={errors.target}>
          <input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="0,5" />
        </Field>
        <Field no="5" label="Tenggat" error={errors.deadline}>
          <input type="datetime-local" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </Field>
        <Field no="6" label="Potongan operasional (%)" hint="0 sampai 10. Isi 0 untuk kampanye bencana." error={errors.fee}>
          <input inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
        </Field>
        <Field no="7" label="Wallet operasional" hint="Wajib diisi bila potongan lebih dari 0%." error={errors.opsWallet}>
          <input
            className="mono"
            value={opsWallet}
            onChange={(e) => setOpsWallet(e.target.value)}
            placeholder="0x…"
            spellCheck={false}
            disabled={!(feeBps > 0)}
          />
        </Field>
      </div>
      <div className="cform__foot">
        <p className="fine">
          Setelah terbit, nama, target, tenggat, penerima, dan potongan tidak bisa diubah oleh siapa pun, termasuk Anda sebagai
          penggalang.
        </p>
        {!wallet.installed ? (
          <a className="btn btn--ink" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
            Pasang MetaMask dulu
          </a>
        ) : wallet.account === null ? (
          <button className="btn btn--ink" type="button" onClick={wallet.connect}>
            Connect account dulu
          </button>
        ) : wallet.wrongChain ? (
          <button className="btn btn--ink" type="button" onClick={wallet.switchChain}>
            Pindah ke {CHAIN.name} dulu
          </button>
        ) : (
          <button className="btn btn--ink" type="submit" disabled={!canAct}>
            {busy ? "Menunggu transaksi…" : "Terbitkan kampanye"}
          </button>
        )}
      </div>
    </form>
  );
}

function Field({
  no,
  label,
  hint,
  error,
  wide,
  children,
}: {
  no: string;
  label: string;
  hint?: string;
  error?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={`field field--numbered${wide ? " field--wide" : ""}${error ? " has-error" : ""}`}>
      <span className="field__no mono">{no}</span>
      <span className="field__label">{label}</span>
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}
