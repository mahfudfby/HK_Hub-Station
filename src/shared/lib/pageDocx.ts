// Ekspor Word (.docx) untuk SEMUA menu (selain CV yang memakai buildCvDocx): tampilan sama dengan preview, teks bisa diedit.
// Tiap halaman = gambar latar (kop, garis, tabel, logo, TTD, stempel; tanpa teks) + satu Text Box per baris teks di posisi aslinya.
// Posisi dibaca di dokumen klon html2canvas (skala preview sudah dilepas), jadi berlaku untuk semua template tanpa aturan khusus.
// shortcut: teks miring/tegak lurus, transparan, SVG, huruf Arab, dan font kaligrafi (cursive) tetap menjadi gambar; satu Text Box = satu baris (bukan satu paragraf).
import { unfitPreview } from '../components/FitPreview';
import { Doc, FONT_MAP, emu, esc, packDocx, parseColor } from './cvDocx';
import { fontsReady } from './fonts';
import { SHY } from './hyphenId';
import { saveFile } from './saveFile';

type Baris = { text: string; x: number; y: number; w: number; h: number; rpr: string };

const MAX_MM = 558; // batas ukuran halaman Word: 22 inci
const GENERIC: Record<string, string> = { serif: 'Times New Roman', 'sans-serif': 'Arial', monospace: 'Courier New', 'ui-monospace': 'Consolas', 'ui-serif': 'Georgia', 'ui-sans-serif': 'Segoe UI', 'system-ui': 'Arial', cursive: 'Comic Sans MS' };
const ARAB = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFC]/; // dipecah per baris/jarak huruf, sambungan hurufnya rusak di Word

function wordFont(family: string): string {
  const all = family.split(',').map((f) => f.replace(/["']/g, '').trim());
  const first = all[0].toLowerCase();
  // Font web tidak ada di Word: pakai padanan sejenis (monospace/serif/sans) dari akhir daftar, bukan pilihan acak Word
  return FONT_MAP[first]?.name ?? GENERIC[first] ?? GENERIC[all[all.length - 1].toLowerCase()] ?? all[0];
}

// Skala teks relatif terhadap halaman (ScaleBox memakai transform: scale). null = biarkan jadi gambar.
function textScale(el: Element, page: Element, win: Window): number | null {
  let s = 1;
  for (let e: Element | null = el; e && e !== page; e = e.parentElement) {
    const cs = win.getComputedStyle(e);
    if (e instanceof (win as any).SVGElement || cs.visibility === 'hidden' || cs.writingMode !== 'horizontal-tb' || parseFloat(cs.opacity) < 1) return null;
    if (cs.transform !== 'none') {
      const m = cs.transform.match(/^matrix\(([^)]+)\)$/)?.[1].split(',').map(Number);
      if (!m || Math.abs(m[1]) > 0.001 || Math.abs(m[2]) > 0.001) return null;
      s *= m[0];
    }
  }
  return s;
}

const underlined = (el: Element, page: Element, win: Window) => {
  for (let e: Element | null = el; e && e !== page; e = e.parentElement) if (win.getComputedStyle(e).textDecorationLine.includes('underline')) return true;
  return false;
};

function transformText(s: string, mode: string) {
  if (mode === 'uppercase') return s.toUpperCase();
  if (mode === 'lowercase') return s.toLowerCase();
  if (mode === 'capitalize') return s.replace(/(^|\s)\S/g, (c) => c.toUpperCase());
  return s;
}

const ctx = document.createElement('canvas').getContext('2d')!;

// Ambil semua baris teks dari halaman klon, lalu buat teksnya transparan supaya tidak ikut tercetak di gambar latar.
// z/zy: px halaman -> px kertas, mendatar/tegak (gambar latar mengisi penuh kertas, sama seperti PDF).
function takeText(page: HTMLElement, z: number, zy: number): Baris[] {
  const doc = page.ownerDocument;
  const win = doc.defaultView!;
  const pr = page.getBoundingClientRect();
  const walker = doc.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue!.trim()) nodes.push(n as Text);

  const out: Baris[] = [];
  const taken: Text[] = [];
  const range = doc.createRange();
  for (const t of nodes) {
    const el = t.parentElement!;
    const s = textScale(el, page, win);
    const cs = win.getComputedStyle(el);
    const color = parseColor(cs.color);
    if (s === null || !color || color.a < 1 || ARAB.test(t.nodeValue!) || /cursive\s*$/.test(cs.fontFamily)) continue;
    const lines: { text: string; l: number; r: number; t: number; b: number }[] = [];
    const v = t.nodeValue!;
    for (let i = 0; i < v.length; i++) {
      range.setStart(t, i);
      range.setEnd(t, i + 1);
      const q = range.getClientRects()[0];
      if (!q || !q.width || v[i] === SHY) continue; // spasi yang dilipat browser & titik penggal tersembunyi
      const c = /\s/.test(v[i]) ? ' ' : v[i];
      const cur = lines[lines.length - 1];
      if (cur && q.top < cur.b - q.height / 2 && q.left >= cur.r - q.width) {
        cur.text += c;
        if (c !== ' ') cur.r = q.right;
      } else if (c !== ' ') lines.push({ text: c, l: q.left, r: q.right, t: q.top, b: q.bottom });
    }
    if (!lines.length) continue;
    taken.push(t);

    const px = parseFloat(cs.fontSize) * s * z;
    const half = Math.max(2, Math.round(px * 1.5)); // Word hanya mengenal setengah-poin
    const font = wordFont(cs.fontFamily);
    const bold = parseInt(cs.fontWeight, 10) >= 600;
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${half / 1.5}px "${font}", ${cs.fontFamily}`;
    const underline = underlined(el, page, win);
    for (const ln of lines) {
      const text = transformText(ln.text.trimEnd(), cs.textTransform);
      // Selisih lebar (rata kiri-kanan, letter-spacing, pembulatan ukuran huruf) dibagi rata ke jarak antarhuruf
      const gap = Math.round((((ln.r - ln.l) * z - ctx.measureText(text).width) / text.length) * 15);
      out.push({
        text, x: (ln.l - pr.left) * z, y: (ln.t - pr.top) * zy, w: (ln.r - ln.l) * z, h: (ln.b - ln.t) * zy,
        rpr: `<w:rPr><w:rFonts w:ascii="${esc(font)}" w:hAnsi="${esc(font)}" w:cs="${esc(font)}"/>${bold ? '<w:b/>' : ''}${cs.fontStyle !== 'normal' ? '<w:i/>' : ''}<w:color w:val="${color.hex}"/>${gap ? `<w:spacing w:val="${gap}"/>` : ''}<w:sz w:val="${half}"/><w:szCs w:val="${half}"/>${underline ? '<w:u w:val="single"/>' : ''}</w:rPr>`,
      });
    }
  }
  // Dibungkus span (bukan mengubah warna induk) agar garis tepi currentColor & nomor daftar tetap tergambar
  for (const t of taken) {
    const span = doc.createElement('span');
    span.style.cssText = 'color:transparent;text-shadow:none';
    t.replaceWith(span);
    span.appendChild(t);
  }
  return out;
}

export async function buildPageDocx(pages: HTMLElement[], paper: { w: number; h: number }): Promise<Blob> {
  if (Math.max(paper.w, paper.h) > MAX_MM) throw new Error(`dokumen lebih panjang dari batas halaman Word (${MAX_MM / 10} cm). Kurangi isinya atau unduh PDF.`);
  await fontsReady();
  const { default: html2canvas } = await import('html2canvas');
  const d = new Doc();
  const W = (paper.w * 96) / 25.4;
  const H = (paper.h * 96) / 25.4;
  const body: string[] = [];
  for (const [i, page] of pages.entries()) {
    const width = page.offsetWidth;
    const height = page.offsetHeight;
    if (page.scrollHeight > height + 1) throw new Error(`isi${pages.length > 1 ? ` halaman ${i + 1}` : ''} melebihi kertas. Kurangi isinya atau pilih kertas lebih besar.`);
    let lines: Baris[] = [];
    const canvas = await html2canvas(page, {
      scale: 3, width, height, windowWidth: 1280, backgroundColor: '#fff', useCORS: true, logging: false,
      onclone: (doc, el) => { unfitPreview(doc); lines = takeText(el, W / width, H / height); },
    });
    const pic = await d.picture(canvas.toDataURL('image/png'));
    const full = { x: 0, y: 0, w: W, h: H };
    let shapes = d.anchor(full, 'shape', d.spPr(full, 'rect', '', `<a:blipFill><a:blip r:embed="${pic.rid}"/><a:stretch><a:fillRect/></a:stretch></a:blipFill>`, '<a:ln><a:noFill/></a:ln>'), '<wps:bodyPr/>', true); // di belakang teks: tanpa ini Word menutupi semua Text Box dengan gambar
    for (const ln of lines) {
      const box = { x: ln.x, y: ln.y, w: ln.w + Math.max(24, ln.w * 0.25), h: ln.h * 1.5 }; // cadangan agar beda font tidak memecah baris
      const para = `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r>${ln.rpr}<w:t xml:space="preserve">${esc(ln.text)}</w:t></w:r></w:p>`;
      shapes += d.anchor(box, 'text', d.spPr(box, 'rect', '', '<a:noFill/>', '<a:ln><a:noFill/></a:ln>'),
        `<wps:txbx><w:txbxContent>${para}</w:txbxContent></wps:txbx><wps:bodyPr rot="0" vert="horz" wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t" anchorCtr="0"><a:noAutofit/></wps:bodyPr>`);
    }
    body.push(shapes);
  }
  return packDocx(d, body, W, H, 'id-ID');
}

export async function savePageDocx(pages: HTMLElement[], paper: { w: number; h: number }, fileName: string) {
  saveFile(await buildPageDocx(pages, paper), `${fileName}.docx`);
}

console.assert(wordFont('Helvetica, Arimo') === 'Arial' && wordFont('"Courier Prime", monospace') === 'Courier New' && wordFont('monospace') === 'Courier New' && transformText('budi santoso', 'capitalize') === 'Budi Santoso' && emu(1) === 9525, 'pageDocx util');
