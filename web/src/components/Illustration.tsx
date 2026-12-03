/**
 * Ilustrasi kampanye yang digambar dari kode, bukan foto.
 *
 * Kontrak hanya menyimpan teks, jadi setiap kampanye diberi gambar "stiker"
 * yang dipilih dari kata di judulnya (buku, rumah, air, baju, atau hati) dan
 * disusun dengan pengacak berbenih nomor kampanye. Kampanye yang sama selalu
 * mendapat gambar yang sama.
 */

type Motif = "book" | "house" | "drop" | "shirt" | "heart" | "sprout";

const KEYWORDS: [RegExp, Motif][] = [
  [/buku|baca|perpus|pustaka|sekolah.*buku|literasi/i, "book"],
  [/rumah|ronda|renovasi|masjid|musala|bangun|atap|panti/i, "house"],
  [/banjir|air|sumur|bencana|longsor|kekeringan/i, "drop"],
  [/seragam|baju|pakaian|sekolah|selimut/i, "shirt"],
  [/pohon|tanam|hijau|kebun|sayur|pangan/i, "sprout"],
];

export function motifFor(title: string): Motif {
  for (const [re, m] of KEYWORDS) if (re.test(title)) return m;
  return "heart";
}

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SHAPES: Record<Motif, string> = {
  book: "M-86 -38 Q-44 -58 -2 -40 L-2 54 Q-44 36 -86 56 Z M2 -40 Q44 -58 86 -38 L86 56 Q44 36 2 54 Z",
  house: "M-62 -6 L0 -70 L62 -6 L52 -6 L52 62 L-52 62 L-52 -6 Z",
  drop: "M0 -80 C30 -38 62 -8 62 14 A62 62 0 0 1 -62 14 C-62 -8 -30 -38 0 -80 Z",
  shirt: "M-30 -62 Q0 -44 30 -62 L78 -36 L62 -2 L44 -10 L44 64 L-44 64 L-44 -10 L-62 -2 L-78 -36 Z",
  heart: "M0 62 C-40 34 -80 8 -80 -24 C-80 -52 -58 -68 -38 -68 C-20 -68 -6 -58 0 -44 C6 -58 20 -68 38 -68 C58 -68 80 -52 80 -24 C80 8 40 34 0 62 Z",
  sprout: "M-5 12 L-5 -14 C-46 -14 -70 -40 -70 -74 C-34 -74 -8 -52 -5 -20 C-3 -58 24 -80 66 -80 C66 -44 40 -16 5 -16 L5 12 Z M-46 8 L46 8 L36 66 L-36 66 Z",
};

/** Titik tengah wajah tiap bentuk (posisi mata). */
const FACE: Record<Motif, [number, number]> = {
  book: [-44, 2],
  house: [0, 2],
  drop: [0, 8],
  shirt: [0, 14],
  heart: [0, -14],
  sprout: [0, 30],
};

function Character({
  motif,
  x,
  y,
  scale,
  fill,
  look,
  sleepy,
}: {
  motif: Motif;
  x: number;
  y: number;
  scale: number;
  fill: string;
  look: number;
  sleepy?: boolean;
}) {
  const [fx, fy] = FACE[motif];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d={SHAPES[motif]} fill={fill} stroke="var(--ill-sticker)" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke" />
      <path d={SHAPES[motif]} fill="url(#grain-0)" opacity="0.5" />
      {motif === "house" && <rect x="-14" y="34" width="28" height="28" rx="4" fill="var(--ill-ink)" opacity="0.85" />}
      {motif === "book" && <path d="M0 -40 L0 54" stroke="var(--ill-ink)" strokeWidth="3" opacity="0.5" />}
      {sleepy ? (
        <g stroke="var(--ill-ink)" strokeWidth="3.5" fill="none" strokeLinecap="round">
          <path d={`M${fx - 22} ${fy} q8 7 16 0`} />
          <path d={`M${fx + 6} ${fy} q8 7 16 0`} />
        </g>
      ) : (
        <g>
          <ellipse cx={fx - 16} cy={fy} rx="13" ry="15" fill="#fff" />
          <ellipse cx={fx + 16} cy={fy} rx="13" ry="15" fill="#fff" />
          <ellipse cx={fx - 16 + look * 5} cy={fy + 3} rx="6.5" ry="8" fill="var(--ill-ink)" />
          <ellipse cx={fx + 16 + look * 5} cy={fy + 3} rx="6.5" ry="8" fill="var(--ill-ink)" />
        </g>
      )}
      <path d={`M${fx - 8} ${fy + 24} q8 6 16 0`} stroke="var(--ill-ink)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </g>
  );
}

function Coin({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} fill="var(--ill-lime)" stroke="var(--ill-sticker)" strokeWidth="7" paintOrder="stroke" />
      <circle r={r - 7} fill="none" stroke="var(--ill-olive)" strokeWidth="3" />
      <g stroke="var(--ill-ink)" strokeWidth="3" fill="none" strokeLinecap="round">
        <path d={`M${-r * 0.42} -2 q5 5 10 0`} />
        <path d={`M${r * 0.42 - 10} -2 q5 5 10 0`} />
        <path d={`M-4 ${r * 0.3} q4 4 8 0`} />
      </g>
    </g>
  );
}

export function Illustration({ id, title, compact = false }: { id: bigint; title: string; compact?: boolean }) {
  let h = 2166136261 ^ Number(id);
  for (let i = 0; i < title.length; i++) h = Math.imul(h ^ title.charCodeAt(i), 16777619);
  const r = rng(h);
  r();
  r();
  const motif = motifFor(title);
  const others = (Object.keys(SHAPES) as Motif[]).filter((m) => m !== motif);
  const second = others[Math.floor(r() * others.length)];
  const flip = r() > 0.5;
  const W = 620;
  const H = 230;
  const mainX = flip ? 430 : 190;
  const secX = flip ? 150 : 470;
  const coinX = flip ? 300 : 330;

  const decor = Array.from({ length: 9 }, (_, i) => {
    const kind = i % 3;
    const x = 30 + r() * (W - 60);
    const y = 24 + r() * (H - 48);
    if (Math.abs(x - mainX) < 110 && y > 40) return null;
    if (kind === 0) return <circle key={i} cx={x} cy={y} r={4} fill="var(--ill-olive)" />;
    if (kind === 1) return <circle key={i} cx={x} cy={y} r={9} fill="none" stroke="var(--ill-olive)" strokeWidth="3" />;
    return (
      <path
        key={i}
        d={i % 2 ? `M${x - 8} ${y}h16M${x} ${y - 8}v16` : `M${x - 6} ${y - 6}l12 12M${x + 6} ${y - 6}l-12 12`}
        stroke="var(--ill-olive)"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    );
  });

  return (
    <svg className={`illus${compact ? " illus--compact" : ""}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ilustrasi kampanye ${title}`}>
      <defs>
        <filter id="grain-f-0">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={3} />
          <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.35 0" />
        </filter>
        <pattern id="grain-0" width="200" height="200" patternUnits="userSpaceOnUse">
          <rect width="200" height="200" filter="url(#grain-f-0)" />
        </pattern>
      </defs>
      <rect width={W} height={H} rx="14" fill="var(--ill-bg)" />
      {decor}
      <Character motif={motif} x={mainX} y={H - 96} scale={1.12} fill="var(--ill-olive)" look={flip ? -1 : 1} />
      <Character motif={second} x={secX} y={H - 70} scale={0.82} fill="var(--ill-lime)" look={flip ? 1 : -1} sleepy={r() > 0.6} />
      <Coin x={coinX} y={H - 48} r={28} />
    </svg>
  );
}
