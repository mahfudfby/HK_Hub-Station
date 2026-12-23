import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Pop-up di tengah layar. <dialog> bawaan: fokus terkurung, Escape menutup, fokus kembali setelah ditutup (WCAG 2.1.2 & 2.4.3)
// lanjutan: menggantikan pop-up lain yang baru ditutup, jadi latar gelapnya tidak memudar ulang (berkedip)
export default function Popup({ label, onClose, tutupDiLuar, lanjutan, children }: { label: string; onClose: () => void; tutupDiLuar?: boolean; lanjutan?: boolean; children: ReactNode }) {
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
      className={`pop m-auto w-[calc(100%-2rem)] max-w-[320px] font-sans print:hidden ${lanjutan ? 'pop-lanjutan' : ''}`}>
      {children}
    </dialog>,
    document.body,
  );
}
