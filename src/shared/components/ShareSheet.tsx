import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Share2 } from 'lucide-react';
import { SHARE_EVENT, unduhFile } from '../lib/saveFile';
import { Spinner } from './Feedback';
import Popup from './Popup';

const TOMBOL = 'flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl text-base font-bold disabled:opacity-60';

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
    <Popup label="File siap: bagikan atau simpan" onClose={tutup}>
      <CheckCircle2 size={44} className="mx-auto text-green-700" aria-hidden="true" />
      <h2 className="mt-2 text-lg font-extrabold">File Siap</h2>
      <p className="mt-1 break-all text-sm text-gray-600">{files[0].name}{files.length > 1 && ` (+${files.length - 1} file lain)`}</p>
      <div className="mt-4 space-y-2">
        {bisaBagikan && (
          <button type="button" onClick={share} disabled={status === 'sharing'} autoFocus className={`${TOMBOL} bg-green-700 text-white hover:bg-green-800`}>
            {status === 'sharing' ? <Spinner /> : <Share2 size={20} aria-hidden="true" />} Bagikan
          </button>
        )}
        <button type="button" onClick={simpan} autoFocus={!bisaBagikan} className={`${TOMBOL} border-2 border-green-700 bg-white text-green-800 hover:bg-green-50`}>
          <Download size={20} aria-hidden="true" /> Simpan
        </button>
      </div>
      {bisaBagikan && (
        <p className="mt-3 text-xs text-gray-600">
          Di iPhone: ketuk <strong>Bagikan</strong>, lalu pilih <strong>{gambar ? 'Simpan Gambar' : 'Simpan ke File'}</strong>.
        </p>
      )}
      <p role="status" className="text-sm font-medium text-green-800">{status === 'saved' && <span className="mt-2 block">File disimpan ke folder Unduhan.</span>}</p>
      {status === 'error' && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <button type="button" onClick={tutup} className="mt-2 min-h-[44px] w-full rounded-lg text-sm font-bold text-gray-700 hover:bg-gray-100">Tutup</button>
    </Popup>
  );
}
