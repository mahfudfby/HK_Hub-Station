import { useEffect, useRef, type CSSProperties, type PointerEvent, type ReactNode } from 'react';
import { Check } from 'lucide-react';

// Animasi "sedang memproses" satu kartu penuh: keping puzzle menyusun kartu + gear berputar sampai keluar tepi.
// Tiap keping/gear = <svg> sendiri agar digerakkan compositor: tetap jalan saat pembuatan file menahan browser.

// ===== SECTION: Bentuk gear (modul 1: gear dengan `skala` sama pas saling mengait) =====
function jalurGear(gigi: number, fase = 0) {
  const r = gigi / 2, langkah = (2 * Math.PI) / gigi;
  const titik = (jari: number, sudut: number) => `${(jari * Math.cos(sudut)).toFixed(2)} ${(jari * Math.sin(sudut)).toFixed(2)}`;
  const lubang = (x: number, y: number, j: number) => `M${(x - j).toFixed(2)} ${y.toFixed(2)}a${j} ${j} 0 1 0 ${2 * j} 0a${j} ${j} 0 1 0 ${-2 * j} 0Z`;
  const tepi = Array.from({ length: gigi }, (_, i) => {
    const a = (i + fase) * langkah;
    return [titik(r - 1.1, a - langkah * 0.3), titik(r + 0.85, a - langkah * 0.13), titik(r + 0.85, a + langkah * 0.13), titik(r - 1.1, a + langkah * 0.3)].join('L');
  }).join('L');
  const jari = Array.from({ length: 5 }, (_, i) => lubang(r * 0.52 * Math.cos(i * 1.2566), r * 0.52 * Math.sin(i * 1.2566), +(r * 0.17).toFixed(2))).join('');
  return `M${tepi}Z${lubang(0, 0, +(r * 0.18).toFixed(2))}${jari}`;
}

function Gear({ gigi, skala, balik, fase, redup, style }: { gigi: number; skala: number; balik?: boolean; fase?: number; redup?: boolean; style?: CSSProperties }) {
  const r = gigi / 2 + 1;
  return (
    <svg className={`gear ${redup ? 'gear-redup' : ''}`} width={2 * r * skala} height={2 * r * skala} viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`}
      style={{ ...style, animationDuration: `${gigi * 0.45}s`, animationDirection: balik ? 'reverse' : undefined }}>
      <path d={jalurGear(gigi, fase)} fillRule="evenodd" />
    </svg>
  );
}

// Titik pusat gear di garis tepi kartu, jadi separuhnya menonjol keluar
const GEAR_TEPI = [
  { x: 0, y: 3, gigi: 16, skala: 5.5 }, { x: 24, y: -1, gigi: 9, skala: 5, balik: true, redup: true },
  { x: 100, y: 1, gigi: 12, skala: 5.5, balik: true, redup: true }, { x: 101, y: 33, gigi: 9, skala: 5 },
  { x: -1, y: 45, gigi: 10, skala: 5, balik: true, redup: true }, { x: 100, y: 72, gigi: 14, skala: 5.5, redup: true },
  { x: 0, y: 82, gigi: 12, skala: 5.5 }, { x: 16, y: 101, gigi: 10, skala: 5, balik: true, redup: true },
  { x: 97, y: 99, gigi: 16, skala: 5.5, balik: true },
];

// ===== SECTION: Bentuk keping puzzle (kotak 100×100, tonjolan sisi bersama saling pas) =====
const KOLOM = 4, BARIS = 6;
const tonjol = (a: number, b: number) => ((a * 7 + b * 5 + a * b) % 2 ? 1 : -1);

function jalurKeping(b: number, k: number) {
  // sisi searah jarum jam: titik awal, arah, arah keluar, tinggi tonjolan ke luar (0 = tepi kartu, lurus)
  const sisi = [
    { s: [0, 0], d: [1, 0], o: [0, -1], h: b === 0 ? 0 : -tonjol(b, k) },
    { s: [100, 0], d: [0, 1], o: [1, 0], h: k === KOLOM - 1 ? 0 : tonjol(k + 1, b + 9) },
    { s: [100, 100], d: [-1, 0], o: [0, 1], h: b === BARIS - 1 ? 0 : tonjol(b + 1, k) },
    { s: [0, 100], d: [0, -1], o: [-1, 0], h: k === 0 ? 0 : -tonjol(k, b + 9) },
  ];
  const sudut = sisi.map((x, i) => !x.h && !sisi[(i + 1) % 4].h); // sudut kartu ikut membulat
  return sisi.map(({ s, d, o, h }, i) => {
    const p = (t: number, n: number) => `${s[0] + d[0] * t + o[0] * n * h} ${s[1] + d[1] * t + o[1] * n * h}`;
    const awal = sudut[(i + 3) % 4] ? 24 : 0;
    return `${i ? 'L' : 'M'}${p(awal, 0)}${h ? `L${p(38, 0)}C${p(47, 4)} ${p(28, 22)} ${p(50, 22)}C${p(72, 22)} ${p(53, 4)} ${p(62, 0)}` : ''}`
      + (sudut[i] ? `L${p(76, 0)}Q${p(100, 0)} ${s[0] + d[0] * 100 - o[0] * 24} ${s[1] + d[1] * 100 - o[1] * 24}` : `L${p(100, 0)}`);
  }).join('') + 'Z';
}

const KEPING = Array.from({ length: KOLOM * BARIS }, (_, i) => {
  const b = Math.floor(i / KOLOM), k = i % KOLOM;
  return {
    d: jalurKeping(b, k), terang: (b + k) % 2 === 0,
    style: {
      left: `${(k * 100) / KOLOM}%`, top: `${(b * 100) / BARIS}%`, width: `${100 / KOLOM}%`, height: `${100 / BARIS}%`,
      '--x': `${(k - 1.5) * 95}px`, '--y': `${(b - 2.5) * 70}px`, '--r': `${i % 2 ? 130 : -110}deg`,
      animationDelay: `${((i * 7) % (KOLOM * BARIS)) * 90}ms`, // urutan acak tetap; semua terpasang sekitar detik ke-3,6
    } as CSSProperties,
  };
});

// ===== SECTION: Pembungkus kartu; ketukan mempercepat gear dan memutar keping yang disentuh =====
export default function AnimasiProses({ selesai, children }: { selesai: boolean; children: ReactNode }) {
  const kartu = useRef<HTMLDivElement>(null);
  const jeda = useRef(0);
  useEffect(() => () => clearTimeout(jeda.current), []);

  const ketuk = (e: PointerEvent) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const laju = (n: number) => kartu.current?.querySelectorAll('.gear').forEach((g) => g.getAnimations().forEach((a) => a.updatePlaybackRate(n)));
    laju(6);
    clearTimeout(jeda.current);
    jeda.current = window.setTimeout(() => laju(1), 900);
    // scale & rotate terpisah dari transform, jadi tidak memutus gerak menyusun
    (e.target as Element).closest('.keping')?.animate({ scale: [1, 1.35, 1], rotate: ['0deg', '360deg'] }, { duration: 750, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  };

  return (
    <div ref={kartu} onPointerDown={ketuk} className={`mesin ${selesai ? 'mesin-selesai' : ''}`}>
      <div className="mesin-latar" aria-hidden="true">
        {KEPING.map(({ d, terang, style }, i) => (
          <svg key={i} className={`keping ${terang ? 'keping-terang' : ''}`} viewBox="0 0 100 100" preserveAspectRatio="none" style={style}><path d={d} vectorEffect="non-scaling-stroke" /></svg>
        ))}
        {GEAR_TEPI.map(({ x, y, ...g }, i) => (
          <span key={i} className="gear-tepi" style={{ left: `${x}%`, top: `${y}%` }}><Gear {...g} /></span>
        ))}
      </div>
      {children}
    </div>
  );
}

// Tiga gear saling mengait di bawah QRIS; centang muncul di gear tengah saat file jadi
export function GearProses() {
  const S = 5, kecil = 10, besar = 14, jarak = -2 * S; // tumpang tindih 2 modul = gigi masuk ke celah
  return (
    <div className="gear-proses" aria-hidden="true">
      <Gear gigi={kecil} skala={S} fase={0.5} balik redup />
      <span className="gear-tengah" style={{ marginInline: jarak }}><Gear gigi={besar} skala={S} /><Check size={30} strokeWidth={2.5} /></span>
      <Gear gigi={kecil} skala={S} fase={0.5} balik redup />
    </div>
  );
}
