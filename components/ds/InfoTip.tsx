'use client';
import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ModalClose } from './ModalClose';

// The ⓘ button: how something works lives behind it, not on the screen (docs/chu-giai-thich.md).
// The popup is drawn on <body> (or the full-screen element), so no scrolling or clipped parent can cut it. React events still bubble
// out of a portal to the parents in the tree, so they are stopped here: closing the guide must not close the window under it.
export type Guide = { title: string; lines: ReactNode[] };

export function InfoTip({ title, lines, className = '' }: Guide & { className?: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <button type="button" className={`infoBtn ${className}`} aria-haspopup="dialog" aria-label={`Hướng dẫn: ${title}`} title="Hướng dẫn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}>i</button>
      {open && typeof document !== 'undefined' && createPortal(
        <div className="modal infoModal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => { e.stopPropagation(); close(); }}>
          <ModalClose onClose={close} />
          <div className="modalBody infoBody" onClick={(e) => e.stopPropagation()}>
            <h2>{title}</h2>
            <ul>{lines.filter(Boolean).map((l, i) => <li key={i}>{l}</li>)}</ul>
            <button type="button" className="btn" onClick={close}>Đã hiểu</button>
          </div>
        </div>,
        document.fullscreenElement || document.body,
      )}
    </>
  );
}
