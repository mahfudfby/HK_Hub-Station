import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Pop-up di tengah layar. <dialog> bawaan: fokus terkurung, Escape menutup, fokus kembali setelah ditutup (WCAG 2.1.2 & 2.4.3)
export default function Popup({ label, onClose, tutupDiLuar, children }: { label: string; onClose: () => void; tutupDiLuar?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  // layout effect: ditutup saat elemen masih di halaman, agar fokus benar-benar kembali
  useLayoutEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  return createPortal(
    <dialog ref={ref} aria-label={label} data-html2canvas-ignore onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (tutupDiLuar && e.target === ref.current) onClose(); }}
      className="m-auto w-[calc(100%-2rem)] max-w-[300px] rounded-2xl bg-transparent p-0 font-sans backdrop:bg-black/70 print:hidden">
      <div className="rounded-2xl bg-white p-4 text-center text-gray-800 shadow-2xl [text-shadow:none]">{children}</div>
    </dialog>,
    document.body,
  );
}
