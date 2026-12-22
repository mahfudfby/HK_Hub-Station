import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, Download, FileText, FileType2, Image, Printer } from 'lucide-react';
import { Spinner } from './Feedback';
import type { ExportKind } from './LetterKit';
import { QRIS_IMAGE_URL } from './QrisCard';

type ExportProps = { exporting: boolean | '' | ExportKind; disabled?: boolean; onRun: (k: ExportKind) => void };

const DETIK = 4;
const PILIHAN = [
  { kind: 'PNG', label: 'Gambar', Icon: Image },
  { kind: 'PDF', label: 'PDF', Icon: FileText },
  { kind: 'Print', label: 'Print', Icon: Printer },
] as const;
const PILIHAN_MELAYANG = [
  { kind: 'PDF', label: 'PDF', Icon: FileText },
  { kind: 'PNG', label: 'Gambar', Icon: Image },
  { kind: 'Word', label: 'Word', Icon: FileType2 },
] as const;

// ===== SECTION: Pop-up QRIS + hitung mundur 4 titik sebelum unduhan dimulai =====
function QrisTunggu({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [sisa, setSisa] = useState(DETIK);

  useEffect(() => {
    if (sisa === 0) return onDone();
    const t = setTimeout(() => setSisa(sisa - 1), 1000);
    return () => clearTimeout(t);
  }, [sisa]); // eslint-disable-line react-hooks/exhaustive-deps

  // <dialog> bawaan: fokus terkurung di pop-up, Escape membatalkan, fokus kembali setelah ditutup (WCAG 2.1.2 & 2.4.3)
  const ref = useRef<HTMLDialogElement>(null);
  // layout effect: ditutup saat elemen masih di halaman, agar fokus benar-benar kembali
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return createPortal(
    <dialog ref={ref} aria-label="Menyiapkan unduhan" onCancel={(e) => { e.preventDefault(); onCancel(); }}
      className="w-[calc(100%-2rem)] max-w-[260px] rounded-2xl bg-transparent p-0 backdrop:bg-black/70">
      <div className="rounded-2xl bg-white p-3 text-center shadow-2xl">
        <img src={QRIS_IMAGE_URL} alt="Kode QRIS" className="mx-auto max-h-[45vh] min-h-[140px] w-full rounded-lg object-contain" />
        <p className="unduh-ambang mt-3 whitespace-nowrap text-[13px] font-extrabold text-green-800 [text-shadow:none]">Jangan Lupa Ber-terimakasih</p>
        <div className="mt-2 flex justify-center gap-3" aria-hidden="true">
          {Array.from({ length: DETIK }, (_, i) => (
            <span key={i} className={`h-4 w-4 rounded-full border-2 border-green-700 ${i < sisa ? 'bg-green-700' : 'bg-transparent'}`} />
          ))}
        </div>
        {/* teks hitung mundur tidak diumumkan tiap detik; pengumuman sekali lewat label di bawah */}
        <p className="mt-2 text-sm font-medium text-gray-700 [text-shadow:none]">Unduhan dimulai dalam {sisa} detik</p>
        <p role="status" className="sr-only">Unduhan dimulai otomatis dalam {DETIK} detik</p>
        <button type="button" onClick={onCancel} autoFocus
          className="mt-2 min-h-[44px] w-full rounded-lg border border-gray-400 bg-white text-sm font-bold text-gray-800 [text-shadow:none]">
          Batal
        </button>
      </div>
    </dialog>,
    document.body,
  );
}

// ===== SECTION: Tombol bulat melayang (kanan bawah, di atas tombol login) + barisan pilihan PDF / Gambar / Word =====
// Dipasang di dalam <FitPreview> agar selalu ada di mode Isi Formulir maupun Edit Tampilan.
export function ExportFab({ exporting, disabled, onRun }: ExportProps) {
  const [open, setOpen] = useState(false);
  const [tunggu, setTunggu] = useState<'' | ExportKind>('');
  const sibuk = !!exporting;
  const wadah = useRef<HTMLDivElement>(null);
  const tombol = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const luar = (e: PointerEvent) => { if (!wadah.current?.contains(e.target as Node)) setOpen(false); };
    // di document: Safari tidak memberi fokus ke tombol yang diklik, jadi onKeyDown pada wadah tidak menerima Escape
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); tombol.current?.focus(); } };
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', luar); document.removeEventListener('keydown', esc); };
  }, [open]);

  // portal: posisi fixed tidak terpengaruh transform/overflow panel induk
  return createPortal(<>
    <div ref={wadah} className="fixed bottom-[4.25rem] right-3 z-30 flex items-center gap-2 font-sans print:hidden">
      {open && !sibuk && !disabled && (
        <div role="group" aria-label="Pilih tipe unduhan" className="flex overflow-hidden rounded-full border-2 border-green-700 bg-white shadow-lg">
          {PILIHAN_MELAYANG.map(({ kind, label, Icon }) => (
            <button key={kind} type="button" onClick={() => { setOpen(false); tombol.current?.focus(); setTunggu(kind); }}
              className="flex min-h-[44px] items-center gap-1.5 border-r border-gray-200 px-3 text-sm font-bold text-gray-800 last:border-r-0 hover:bg-green-50 [text-shadow:none]">
              <Icon size={18} className="text-green-700 dark:text-green-400" aria-hidden="true" /> {label}
            </button>
          ))}
        </div>
      )}
      <button ref={tombol} type="button" onClick={() => setOpen((v) => !v)} disabled={sibuk || disabled} aria-expanded={open}
        aria-label={sibuk ? 'Memproses unduhan' : 'Unduh dokumen'} title="Unduh dokumen"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-green-800 bg-green-700 text-white shadow-lg hover:bg-green-800 disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-700">
        {sibuk ? <Spinner /> : <ArrowDown size={22} aria-hidden="true" />}
      </button>
    </div>
    {tunggu && <QrisTunggu onDone={() => { setTunggu(''); onRun(tunggu); }} onCancel={() => setTunggu('')} />}
  </>, document.body);
}

// ===== SECTION: Tombol DOWNLOAD + menu pilihan =====
export function ExportMenu({ exporting, disabled, onRun }: ExportProps) {
  const [open, setOpen] = useState(false);
  const [tunggu, setTunggu] = useState<'' | ExportKind>('');
  const sibuk = !!exporting;
  const tombol = useRef<HTMLButtonElement>(null);

  const pilih = (kind: ExportKind) => {
    setOpen(false);
    tombol.current?.focus(); // fokus tidak hilang saat menu ditutup (pop-up mengembalikannya ke sini)
    // Print langsung: jendela cetak sebagian browser hanya boleh dibuka dari klik pengguna
    if (kind === 'Print') onRun(kind);
    else setTunggu(kind);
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
      {tunggu && <QrisTunggu onDone={() => { setTunggu(''); onRun(tunggu); }} onCancel={() => setTunggu('')} />}
    </div>
  );
}
