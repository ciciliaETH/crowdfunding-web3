/**
 * Gambar sampul kampanye taman baca, digambar dari kode (SVG) karena kontrak hanya
 * menyimpan teks. Isinya pojok baca: rak tinggi penuh buku, rak rendah dengan pot,
 * papan nama yang digantung, dan tikar dengan buku terbuka. Susunan buku diacak
 * dengan benih tetap, jadi gambar selalu sama setiap halaman dibuka.
 */

// Warna tinta cetak yang kalem: hijau tua (aksen halaman), merah bata, oker,
// biru batu, kertas, dan tinta. Dinding plester, lantai papan kayu.
const INK = "#2a2a27";
const PAPER = "#f6f1e6";
const GREY = "#d8d1c1";
const GREEN = "#1f5a3e";
const WALL = "#e9e4d8";
const FLOOR = "#cdb894";
const COLORS = [GREEN, PAPER, "#8c3b2a", GREY, "#4a5a6a", PAPER, "#c99a3c", INK];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

type Book = { x: number; y: number; w: number; h: number; fill: string; band: boolean; tilt: number };

/** Mengisi satu papan rak dari kiri ke kanan; buku terakhir kadang dimiringkan. */
function fillRow(x0: number, x1: number, base: number, maxH: number, seed: number): Book[] {
  const r = rng(seed);
  const books: Book[] = [];
  let x = x0 + 4;
  let i = 0;
  while (x < x1 - 30) {
    const w = 14 + Math.round(r() * 12);
    const h = Math.round(maxH * (0.68 + r() * 0.28));
    books.push({ x, y: base - h, w, h, fill: COLORS[(i + Math.floor(r() * 3)) % COLORS.length], band: r() > 0.55, tilt: 0 });
    x += w + (r() > 0.85 ? 3 : 0);
    i++;
  }
  const h = Math.round(maxH * 0.8);
  books.push({ x: x + 2, y: base - h, w: 16, h, fill: COLORS[(i + 2) % COLORS.length], band: false, tilt: -14 });
  return books;
}

function Books({ books }: { books: Book[] }) {
  return (
    <>
      {books.map((b, i) => (
        <g key={i} transform={b.tilt ? `rotate(${b.tilt} ${b.x} ${b.y + b.h})` : undefined}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={2} fill={b.fill} stroke={INK} strokeWidth={2} />
          {b.band && (
            <rect x={b.x + 3} y={b.y + b.h * 0.18} width={b.w - 6} height={5} fill={b.fill === INK || b.fill === GREEN ? PAPER : INK} />
          )}
        </g>
      ))}
    </>
  );
}

const tallRows = [
  { base: 168, seed: 7 },
  { base: 258, seed: 19 },
  { base: 348, seed: 31 },
];
const lowRow = { base: 368, seed: 43 };

export function Thumbnail({ label }: { label: string }) {
  return (
    <svg className="thumb__svg" viewBox="0 0 640 520" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      {/* dinding dan lantai */}
      {/* dinding dan lantai dilebarkan melewati viewBox supaya bidang selalu penuh */}
      <rect x="-800" y="-600" width="2240" height="1020" fill={WALL} />
      <rect x="-800" y="420" width="2240" height="700" fill={FLOOR} />
      <path d="M-800 420h2240" stroke={INK} strokeWidth="2" />

      {/* rak tinggi */}
      <rect x="72" y="74" width="236" height="352" rx="4" fill={PAPER} stroke={INK} strokeWidth="2" />
      {tallRows.map((row) => (
        <g key={row.seed}>
          <Books books={fillRow(84, 296, row.base, 76, row.seed)} />
          <path d={`M78 ${row.base + 2}h224`} stroke={INK} strokeWidth="2.5" />
        </g>
      ))}
      <path d="M84 426v14M296 426v14" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />

      {/* papan nama digantung */}
      <path d="M470 70l-76 50M470 70l76 50" stroke={INK} strokeWidth="2.5" fill="none" />
      <circle cx="470" cy="68" r="5" fill={INK} />
      <g transform="rotate(-2 470 160)">
        <rect x="364" y="118" width="212" height="84" rx="3" fill={GREEN} />
        <text x="470" y="154" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600" fontSize="20" textLength="176" lengthAdjust="spacingAndGlyphs" fill={PAPER}>
          TAMAN BACA
        </text>
        <text x="470" y="184" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontWeight="500" fontSize="17" fill={PAPER}>
          RW 05
        </text>
      </g>

      {/* rak rendah dengan pot */}
      <rect x="360" y="282" width="210" height="144" rx="4" fill={PAPER} stroke={INK} strokeWidth="2" />
      <Books books={fillRow(370, 470, lowRow.base, 74, lowRow.seed)} />
      <rect x="486" y="336" width="70" height="12" rx="2" fill="#8c3b2a" stroke={INK} strokeWidth="2" />
      <rect x="490" y="324" width="62" height="12" rx="2" fill={GREY} stroke={INK} strokeWidth="2" />
      <rect x="484" y="348" width="74" height="20" rx="2" fill={INK} stroke={INK} strokeWidth="2" />
      <path d="M364 370h202" stroke={INK} strokeWidth="2.5" />
      <path d="M498 282c-6-26 2-46 16-58M512 282c4-22 18-38 34-42M505 282c-14-14-34-18-48-12" stroke={INK} strokeWidth="2" fill="none" />
      <path d="M514 224c10 4 14 14 10 24-10-2-14-12-10-24zM546 240c-2 10-12 16-22 12 2-10 12-14 22-12zM457 270c8-8 20-8 26 0-8 8-20 8-26 0z" fill={GREEN} stroke={INK} strokeWidth="2.5" />
      <path d="M488 260h46l-6 24h-34z" fill="#8c3b2a" stroke={INK} strokeWidth="2" />

      {/* tikar dan buku terbuka */}
      <path d="M150 452h340l50 58H100z" fill={PAPER} stroke={INK} strokeWidth="2.5" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <path key={i} d={`M${170 + i * 60} 452l${-14 + i * 8} 58`} stroke="#e2dccd" strokeWidth="10" />
      ))}
      <path d="M150 452h340l50 58H100z" fill="none" stroke={INK} strokeWidth="2.5" />
      <path d="M262 478c20-10 40-10 58 0 18-10 38-10 58 0v18c-20-8-40-8-58 2-18-10-38-10-58-2z" fill={PAPER} stroke={INK} strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M320 478v20M276 484c12-4 24-4 34 0M330 484c12-4 24-4 34 0M276 490c12-4 24-4 34 0" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

/**
 * Gambar sampul untuk kampanye selain taman baca (misalnya No. 001–003 yang dibuka
 * lewat ?kampanye=N): kotak donasi berlubang dengan koin yang jatuh, ditambah nomor
 * kampanye di papan kecil. Gaya garis dan warnanya sama dengan gambar taman baca.
 */
export function DonationBoxThumbnail({ label, no }: { label: string; no: string }) {
  const coins = [
    { x: 300, y: 96, r: 0 },
    { x: 346, y: 150, r: 18 },
    { x: 286, y: 188, r: -12 },
  ];
  return (
    <svg className="thumb__svg" viewBox="0 0 640 520" preserveAspectRatio="xMidYMid meet" role="img" aria-label={label}>
      <rect x="-800" y="-600" width="2240" height="1020" fill={WALL} />
      <rect x="-800" y="420" width="2240" height="700" fill={FLOOR} />
      <path d="M-800 420h2240" stroke={INK} strokeWidth="2" />

      {/* koin jatuh */}
      {coins.map((c, i) => (
        <g key={i} transform={`rotate(${c.r} ${c.x} ${c.y})`}>
          <ellipse cx={c.x} cy={c.y} rx="26" ry="26" fill="#c99a3c" stroke={INK} strokeWidth="2.5" />
          <ellipse cx={c.x} cy={c.y} rx="14" ry="14" fill="none" stroke={INK} strokeWidth="2" />
        </g>
      ))}

      {/* kotak donasi */}
      <path d="M190 250l130-36 130 36-130 36z" fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M190 250v150l130 36V286z" fill={GREY} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M450 250v150l-130 36V286z" fill={PAPER} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M290 246l60-16" stroke={INK} strokeWidth="10" strokeLinecap="round" />
      <path d="M352 330l70-19v44l-70 19z" fill={INK} />
      <path d="M362 342l50-14M362 354l34-9" stroke={PAPER} strokeWidth="2.5" strokeLinecap="round" />

      {/* papan nomor */}
      <g transform="rotate(4 520 140)">
        <rect x="462" y="108" width="128" height="62" rx="3" fill={GREEN} />
        <text x="526" y="150" textAnchor="middle" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600" fontSize="22" textLength="104" lengthAdjust="spacingAndGlyphs" fill={PAPER}>
          {no}
        </text>
      </g>
    </svg>
  );
}
