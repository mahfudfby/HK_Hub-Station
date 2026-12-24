import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ChevronRight, Download, FileText, FileType2, Heart, Image, Printer } from 'lucide-react';
import { tampungFile, tawarkanFile } from '../lib/saveFile';
import AnimasiProses, { GearProses } from './AnimasiProses';
import { Spinner } from './Feedback';
import type { ExportKind } from './LetterKit';
import Popup from './Popup';
import { QRIS_IMAGE_URL } from './QrisCard';

type ExportProps = { exporting: boolean | '' | ExportKind; disabled?: boolean; onRun: (k: ExportKind) => unknown }; // onRun wajib mengembalikan Promise pembuatan file

const DETIK = 4;
const PILIHAN = [
  { kind: 'PNG', label: 'Gambar', Icon: Image },
  { kind: 'PDF', label: 'PDF', Icon: FileText },
  { kind: 'Print', label: 'Print', Icon: Printer },
] as const;
const PILIHAN_MELAYANG = [
  { kind: 'PDF', label: 'PDF', ket: 'Siap cetak dan kirim', Icon: FileText },
  { kind: 'PNG', label: 'Gambar', ket: 'Foto PNG untuk chat', Icon: Image },
  { kind: 'Word', label: 'Word', ket: 'Teks bisa diedit lagi', Icon: FileType2 },
] as const;

const fokusDiam = (b: HTMLButtonElement | null) => b?.focus({ preventScroll: true }); // layar pendek: QRIS tidak tergulir keluar
const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ===== SECTION: Ajakan di bawah QRIS; setiap ketukan menerbangkan hati =====
function TerimaKasih() {
  const [ketuk, setKetuk] = useState(0);
  return (
    <button type="button" onClick={() => setKetuk((n) => n + 1)} className="pop-tombol pop-teks terima-kasih">
      <Heart size={16} strokeWidth={1.5} aria-hidden="true" /> Jangan Lupa Berterimakasih
      {ketuk > 0 && (
        <span key={ketuk} className="hati" aria-hidden="true">
          {[[-165, -30], [-100, 45], [-40, 85], [45, 80], [105, 40], [165, -25]].map(([x, y], i) => <Heart key={x} size={12 + (i % 3) * 4} style={{ '--x': `${x}px`, '--y': `${y}px`, animationDelay: `${i * 60}ms` } as CSSProperties} />)}
        </span>
      )}
    </button>
  );
}

// ===== SECTION: Alur pop-up: (pilih jenis) lalu QRIS + animasi proses; hasilnya ditampilkan <ShareSheet> =====
function useUnduh(onRun: ExportProps['onRun']) {
  const [langkah, setLangkah] = useState<'' | 'pilih' | 'proses' | 'selesai'>('');
  const sesi = useRef(0); // berubah saat dibatalkan atau halaman ditinggalkan: hasil proses lama diabaikan
  useEffect(() => () => { sesi.current++; }, []);

  const tutup = () => { sesi.current++; setLangkah(''); };
  const mulai = async (kind: ExportKind) => {
    const id = ++sesi.current;
    setLangkah('proses');
    const minimal = jeda(DETIK * 1000); // QRIS tampil minimal selama ini walau file sudah jadi
    await jeda(150); // pop-up tergambar dulu; pembuatan file menahan browser sesaat
    if (id !== sesi.current) return;
    const files = await tampungFile(() => onRun(kind));
    if (files.length) await minimal; // kosong = gagal; pesannya sudah tampil di Toast halaman
    if (id !== sesi.current) return;
    if (files.length) {
      setLangkah('selesai');
      await jeda(700); // centang sempat terlihat
      if (id !== sesi.current) return;
    }
    setLangkah('');
    if (files.length) tawarkanFile(files);
  };

  const selesai = langkah === 'selesai';
  const popup = langkah && (
    <Popup label={langkah === 'pilih' ? 'Pilih jenis download' : 'Sedang memproses unduhan'} onClose={tutup} tutupDiLuar={langkah === 'pilih'}>
      {langkah === 'pilih' ? (
        <div key="pilih" className="pop-isi">
          <h2 className="pop-judul">Pilih Jenis Download</h2>
          <div className="pop-daftar">
            {PILIHAN_MELAYANG.map(({ kind, label, ket, Icon }, i) => (
              <button key={kind} type="button" autoFocus={!i} onClick={() => mulai(kind)} className="pop-baris">
                <Icon size={22} strokeWidth={1.5} aria-hidden="true" />
                <span className="flex-1"><span className="block text-base">{label}</span> <span className="pop-redup block">{ket}</span></span>
                <ChevronRight size={18} strokeWidth={1.5} className="pop-panah" aria-hidden="true" />
              </button>
            ))}
          </div>
          <button type="button" onClick={tutup} className="pop-tombol pop-teks">Batal</button>
        </div>
      ) : (
        <AnimasiProses key="proses" selesai={selesai}>
          <div className="pop-isi">
            <img src={QRIS_IMAGE_URL} alt="Kode QRIS" className="pop-qris mx-auto max-h-[42vh] min-h-[140px] w-full rounded-xl bg-[#fff] object-contain p-2" />
            <TerimaKasih />
            <GearProses />
            <p role="status" className="proses-status">{selesai ? 'Selesai' : 'Sedang memproses…'}<span className="proses-garis" aria-hidden="true"><i /></span></p>
            <button type="button" onClick={tutup} ref={fokusDiam} className="pop-tombol pop-teks">Batal</button>
          </div>
        </AnimasiProses>
      )}
    </Popup>
  );
  return { buka: () => setLangkah('pilih'), mulai, popup };
}

// ===== SECTION: Tombol bulat melayang (kanan bawah, di atas tombol login), membuka pop-up pilihan PDF / Gambar / Word =====
// Dipasang di dalam <FitPreview> agar selalu ada di mode Isi Formulir maupun Edit Tampilan.
export function ExportFab({ exporting, disabled, onRun }: ExportProps) {
  const { buka, popup } = useUnduh(onRun);
  const sibuk = !!exporting;

  // portal: posisi fixed tidak terpengaruh transform/overflow panel induk
  return createPortal(<>
    <button type="button" onClick={buka} disabled={sibuk || disabled} aria-haspopup="dialog"
      aria-label={sibuk ? 'Memproses unduhan' : 'Unduh dokumen'} title="Unduh dokumen"
      className="fixed bottom-[4.25rem] right-3 z-30 flex h-11 w-11 items-center justify-center rounded-full border border-green-800 bg-green-700 text-white shadow-lg hover:bg-green-800 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700 print:hidden">
      {sibuk ? <Spinner /> : <ArrowDown size={22} aria-hidden="true" />}
    </button>
    {popup}
  </>, document.body);
}

// ===== SECTION: Tombol DOWNLOAD + menu pilihan =====
export function ExportMenu({ exporting, disabled, onRun }: ExportProps) {
  const [open, setOpen] = useState(false);
  const { mulai, popup } = useUnduh(onRun);
  const sibuk = !!exporting;
  const tombol = useRef<HTMLButtonElement>(null);

  const pilih = (kind: ExportKind) => {
    setOpen(false);
    tombol.current?.focus(); // fokus tidak hilang saat menu ditutup (pop-up mengembalikannya ke sini)
    // Print langsung: jendela cetak sebagian browser hanya boleh dibuka dari klik pengguna
    if (kind === 'Print') onRun(kind);
    else mulai(kind);
  };

  return (
    <div className="w-full" onKeyDown={(e) => { if (e.key === 'Escape' && open) { setOpen(false); tombol.current?.focus(); } }}>
      <button ref={tombol} type="button" onClick={() => setOpen((v) => !v)} disabled={sibuk || disabled} aria-expanded={open}
        className="unduh-menyala flex min-h-[60px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-green-700 px-3 py-4 text-lg font-extrabold text-white sm:text-xl hover:bg-green-800 disabled:opacity-60 [text-shadow:none]">
        {sibuk ? <Spinner /> : <Download size={24} aria-hidden="true" />}
        {sibuk ? 'Memproses…' : 'DOWNLOAD Here !'}
      </button>
      {/* Menu ikut alur halaman (bukan melayang) agar tidak terpotong panel di ponsel */}
      {open && !sibuk && !disabled && (
        <div className="mt-2 overflow-hidden rounded-xl border-2 border-green-700 bg-white shadow-lg">
          {PILIHAN.map(({ kind, label, Icon }) => (
            <button key={kind} type="button" onClick={() => pilih(kind)}
              className="flex min-h-[48px] w-full items-center gap-3 border-b border-gray-200 px-5 py-3 text-left text-base font-bold text-gray-800 last:border-b-0 hover:bg-green-50 [text-shadow:none]">
              <Icon size={20} className="text-green-700" aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      )}
      {popup}
    </div>
  );
}
