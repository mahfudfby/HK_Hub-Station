// Hasil semua fitur (PNG/PDF/Word) tidak langsung diunduh: <ShareSheet> menampilkan pop-up pilihan Bagikan / Simpan.
// Safari iOS tidak bisa menyimpan langsung ke Foto/Files; harus lewat lembar Share, dan navigator.share()
// wajib dipanggil dari klik user, jadi tombolnya baru muncul setelah file siap.
export const SHARE_EVENT = 'hk:share-file';

let penampung: File[] | null = null;

export function saveFile(blob: Blob, name: string) {
  const file = new File([blob], name, { type: blob.type });
  if (penampung) penampung.push(file);
  else tawarkanFile([file]);
}

// Kumpulkan file yang dibuat selama `kerja`, agar pop-up hasil baru muncul setelah semuanya selesai.
export async function tampungFile(kerja: () => unknown): Promise<File[]> {
  const isi: File[] = [];
  penampung = isi;
  try {
    await kerja();
  } finally {
    penampung = null;
  }
  return isi;
}

export function tawarkanFile(files: File[]) {
  window.dispatchEvent(new CustomEvent(SHARE_EVENT, { detail: files }));
}

export function unduhFile(file: File) {
  // blob URL (bukan data URL) agar Safari mengunduh. Selain gambar (PDF, Excel, dll.) dikirim sebagai
  // octet-stream supaya browser tidak membuka penampil PDF/Excel di halaman lain, tapi langsung mengunduh.
  const raw = file.type.startsWith('image/') ? file : new Blob([file], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(raw);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Gagal membuat gambar.'))), type, quality),
  );
}
