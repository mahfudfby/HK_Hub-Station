import { useEffect, useState } from 'react';
import { Check, Download, Share2 } from 'lucide-react';
import { SHARE_EVENT, unduhFile } from '../lib/saveFile';
import { Spinner } from './Feedback';
import Popup from './Popup';

// Pop-up hasil di tengah layar, muncul setelah file selesai dibuat: Bagikan (lembar Share iOS/Android) atau Simpan (unduh).
export default function ShareSheet() {
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<'' | 'sharing' | 'saved' | 'error'>('');
  const [error, setError] = useState('');

  useEffect(() => {
    const onFile = (e: Event) => {
      setFiles((e as CustomEvent<File[]>).detail);
      setStatus('');
    };
    window.addEventListener(SHARE_EVENT, onFile);
    return () => window.removeEventListener(SHARE_EVENT, onFile);
  }, []);

  if (!files.length) return null;

  const tutup = () => setFiles([]);
  const bisaBagikan = !!navigator.canShare?.({ files });
  const gambar = files[0].type.startsWith('image/');

  const share = async () => {
    setStatus('sharing');
    try {
      await navigator.share({ files, title: files[0].name });
      tutup();
    } catch (err: any) {
      if (err?.name === 'AbortError') return setStatus(''); // user menutup lembar share
      setError(err?.message || 'Gagal membagikan file.');
      setStatus('error');
    }
  };
  const simpan = () => {
    files.forEach((f, i) => setTimeout(() => unduhFile(f), i * 400)); // berjeda: browser melewatkan unduhan yang dipicu bersamaan
    setStatus('saved');
  };

  return (
    <Popup label="File siap: bagikan atau simpan" onClose={tutup} lanjutan>
      <div className="pop-isi">
        <span className="pop-centang"><Check size={26} strokeWidth={1.75} aria-hidden="true" /></span>
        <h2 className="pop-judul mt-3">File Siap</h2>
        <p className="pop-redup mt-1 break-all">{files[0].name}{files.length > 1 && ` (+${files.length - 1} file lain)`}</p>
        <div className="mt-5 space-y-2.5">
          {bisaBagikan && (
            <button type="button" onClick={share} disabled={status === 'sharing'} autoFocus className="pop-tombol pop-utama">
              {status === 'sharing' ? <Spinner /> : <Share2 size={18} strokeWidth={1.75} aria-hidden="true" />} Bagikan
            </button>
          )}
          <button type="button" onClick={simpan} autoFocus={!bisaBagikan} className={`pop-tombol ${bisaBagikan ? 'pop-garis' : 'pop-utama'}`}>
            <Download size={18} strokeWidth={1.75} aria-hidden="true" /> Simpan
          </button>
        </div>
        {bisaBagikan && (
          <p className="pop-redup mt-4">
            Di iPhone: ketuk <strong>Bagikan</strong>, lalu pilih <strong>{gambar ? 'Simpan Gambar' : 'Simpan ke File'}</strong>.
          </p>
        )}
        <p role="status" className="text-sm">{status === 'saved' && <span className="mt-3 block">File disimpan ke folder Unduhan.</span>}</p>
        {status === 'error' && <p role="alert" className="mt-3 text-sm text-[#F5B5AE]">{error}</p>}
        <button type="button" onClick={tutup} className="pop-tombol pop-teks">Tutup</button>
      </div>
    </Popup>
  );
}
