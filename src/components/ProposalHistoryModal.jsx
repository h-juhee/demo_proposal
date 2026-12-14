import { useEffect, useRef, useState } from 'react';
import CloseButton from './CloseButton.jsx';
import { loadStoredProposalHistory, removeStoredProposalHistory } from '../utils/proposalHistoryStore.js';

const formatSavedAt = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
  }).format(date);
};

const designerOnly = records => records.filter(entry => entry.builderStep === 'designer-guide');

function ProposalHistoryModal({ isOpen, onClose, onRestore }) {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    setIsLoading(true);
    setError('');
    loadStoredProposalHistory().then((records) => {
      if (active) setEntries(designerOnly(records));
    }).catch(() => {
      if (active) setError('작성 기록을 읽지 못했습니다. 브라우저의 저장소 접근 설정을 확인해 주세요.');
    }).finally(() => {
      if (active) setIsLoading(false);
    });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDelete = async (entry) => {
    if (!window.confirm(`‘${entry.title}’ 기록을 삭제할까요?`)) return;
    try {
      setEntries(designerOnly(await removeStoredProposalHistory(entry.id)));
      setError('');
    } catch {
      setError('기록을 삭제하지 못했습니다. 다시 시도해 주세요.');
    }
  };

  return (
    <div className="update-history-overlay" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="update-history-modal proposal-history-modal" role="dialog" aria-modal="true" aria-labelledby="proposal-history-title">
        <header className="update-history-header">
          <div>
            <p className="update-history-eyebrow">MY PROPOSALS</p>
            <h2 id="proposal-history-title">내 작성 기록</h2>
            <p className="proposal-history-description">데모 저장을 완료한 기획안을 이 브라우저에 최대 20개까지 보관합니다.</p>
          </div>
          <CloseButton ref={closeRef} className="update-history-close" onClick={onClose} />
        </header>
        <div className="update-history-body proposal-history-body">
          {error && <p role="alert">{error}</p>}
          {isLoading ? <p role="status">작성 기록을 불러오는 중입니다.</p> : !entries.length && !error ? (
            <div className="proposal-history-empty">
              <strong>아직 저장된 작성 기록이 없습니다.</strong>
              <p>데모 저장을 완료하면 이곳에 기록됩니다.</p>
            </div>
          ) : entries.map((entry) => (
            <article className="proposal-history-entry" key={entry.id}>
              <div className="proposal-history-entry-main">
                <time dateTime={entry.savedAt}>{formatSavedAt(entry.savedAt)}</time>
                <h3>{entry.title}</h3>
                <p>{[
                  '디자인 요청서',
                  entry.projectType,
                  entry.authorName && `작성자 ${entry.authorName}`
                ].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="proposal-history-entry-actions">
                <button type="button" className="proposal-history-restore" onClick={() => onRestore(entry)}>불러오기</button>
                <button type="button" className="proposal-history-delete" onClick={() => handleDelete(entry)}>삭제</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default ProposalHistoryModal;
