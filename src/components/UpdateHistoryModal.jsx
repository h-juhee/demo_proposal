import { useEffect, useRef } from 'react';
import CloseButton from './CloseButton.jsx';
import UPDATE_HISTORY from '../data/updateHistory.js';

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function UpdateHistoryModal({ isOpen, onClose }) {
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE_SELECTOR) || []);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="update-history-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="update-history-modal" role="dialog" aria-modal="true" aria-labelledby="update-history-title" ref={dialogRef} tabIndex={-1}>
        <header className="update-history-header">
          <div>
            <p className="update-history-eyebrow">WHAT'S NEW</p>
            <h2 id="update-history-title">업데이트 내역</h2>
          </div>
          <CloseButton ref={closeButtonRef} className="update-history-close" onClick={onClose} />
        </header>
        <div className="update-history-body">
          {UPDATE_HISTORY.map((release) => (
            <article className="update-history-release" key={release.version}>
              <div className="update-history-meta">
                <strong>{release.version}</strong>
                <time dateTime={release.date}>{release.date}</time>
                {release.isLatest && <span className="update-history-latest">최신</span>}
              </div>
              <h3>{release.version} {release.title}</h3>
              <ul>{release.changes.map((change) => <li key={change}>{change}</li>)}</ul>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default UpdateHistoryModal;
