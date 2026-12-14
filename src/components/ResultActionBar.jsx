import { useEffect, useRef, useState } from 'react';

// 결과 화면에서 InputForm이 언마운트된 상태로 렌더링되는 전용 헤더.
// HTML 저장/다시 생성/초기화는 InputForm 내부 버튼에 의존하지 않고 여기서
// 직접 App의 핸들러를 호출한다.
function ResultActionBar({
  onBackToInput,
  onRegenerate,
  onExportHtml,
  onUploadToNotion,
  authorName,
  authorNameError,
  authorNameInputRef,
  onAuthorNameChange,
  onReset,
  isExportingHtml,
  isUploadingToNotion,
  isNotionUploadDisabled,
  notionUploadHint,
  notionUploadMessage,
  isRegenerateDisabled,
  generationError,
  exportWarning,
  onOpenUpdateHistory,
  onOpenProposalHistory,
  onOpenDesignerGuide,
  viewType,
  onViewTypeChange
}) {
  const [openMenu, setOpenMenu] = useState(null);
  const actionsRef = useRef(null);
  const saveButtonRef = useRef(null);
  const moreButtonRef = useRef(null);
  const saveMenuRef = useRef(null);
  const moreMenuRef = useRef(null);

  useEffect(() => {
    if (!openMenu) return undefined;

    const handlePointerDown = (event) => {
      if (!actionsRef.current?.contains(event.target)) setOpenMenu(null);
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        const trigger = openMenu === 'save' ? saveButtonRef.current : moreButtonRef.current;
        setOpenMenu(null);
        trigger?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    const menuRef = openMenu === 'save' ? saveMenuRef : openMenu === 'more' ? moreMenuRef : null;
    menuRef?.current?.querySelector('button:not(:disabled)')?.focus();
  }, [openMenu]);

  const runMenuAction = (action) => {
    setOpenMenu(null);
    action();
  };

  const handleResetClick = () => {
    if (window.confirm('현재 기획안을 초기화할까요? 입력 및 편집 내용이 모두 삭제됩니다.')) {
      runMenuAction(onReset);
    }
  };

  return (
    <>
      <div className="result-header">
        <button type="button" className="input-panel-expand-button" onClick={onBackToInput}>
          <span className="button-chevron button-chevron--left" aria-hidden="true" /> 입력 단계로 돌아가기
        </button>
        <div className="result-header-title">
          <span className="result-header-eyebrow">GENERATED PROPOSAL</span>
          <h1>기획안 생성 결과</h1>
          <p>데모에서 만든 기획안을 확인하고 저장하거나 다시 생성할 수 있어요.</p>
        </div>
        <div className="result-header-actions" ref={actionsRef}>
          <div className="result-header-action-context">
            <div className="result-author-field">
              <label htmlFor="proposal-author-name">작성자</label>
              <div className="result-author-control">
                <input
                  id="proposal-author-name"
                  ref={authorNameInputRef}
                  type="text"
                  value={authorName}
                  maxLength={50}
                  placeholder="이름을 입력해 주세요"
                  aria-invalid={Boolean(authorNameError)}
                  aria-describedby={authorNameError ? 'proposal-author-error' : undefined}
                  onChange={(event) => onAuthorNameChange(event.target.value)}
                />
              </div>
              {authorNameError && <span id="proposal-author-error" className="field-error">{authorNameError}</span>}
            </div>
          </div>
          <div className="result-header-action-commands">
            <button type="button" className="result-action-button" onClick={onOpenDesignerGuide}>
              디자이너 전달 화면
            </button>
            <div className="result-action-menu-wrap">
            <button
              type="button"
              ref={saveButtonRef}
              className="result-action-button"
              aria-expanded={openMenu === 'save'}
              aria-haspopup="menu"
              aria-controls="result-save-menu"
              onClick={() => setOpenMenu((current) => current === 'save' ? null : 'save')}
            >
              저장 <span className="result-action-caret" aria-hidden="true">▾</span>
            </button>
            {openMenu === 'save' && (
              <div id="result-save-menu" className="result-action-menu" role="menu" ref={saveMenuRef}>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isExportingHtml}
                  onClick={() => runMenuAction(onExportHtml)}
                >
                  {isExportingHtml ? 'HTML 저장 중...' : 'HTML로 저장'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  disabled={isNotionUploadDisabled}
                  title={notionUploadHint || undefined}
                  onClick={() => runMenuAction(onUploadToNotion)}
                >
                  {isUploadingToNotion ? '데모 저장 중...' : '데모 저장'}
                </button>
              </div>
            )}
            </div>
            <button
            type="button"
            className="result-action-button is-primary"
            onClick={onRegenerate}
            disabled={isRegenerateDisabled}
          >
            <span aria-hidden="true">↻</span> 다시 생성
            </button>
            <div className="result-action-menu-wrap">
            <button
              type="button"
              ref={moreButtonRef}
              className="result-action-button result-action-more-button"
              aria-label="더보기"
              title="더보기"
              aria-expanded={openMenu === 'more'}
              aria-haspopup="menu"
              aria-controls="result-more-menu"
              onClick={() => setOpenMenu((current) => current === 'more' ? null : 'more')}
            >
              <span aria-hidden="true">···</span>
            </button>
            {openMenu === 'more' && (
              <div id="result-more-menu" className="result-action-menu is-right-aligned" role="menu" ref={moreMenuRef}>
                <button type="button" role="menuitem" onClick={() => runMenuAction(onOpenProposalHistory)}>
                  내 작성 기록
                </button>
                <button type="button" role="menuitem" onClick={() => runMenuAction(onOpenUpdateHistory)}>
                  업데이트 내역
                </button>
                <button type="button" role="menuitem" className="is-destructive" onClick={handleResetClick}>
                  초기화
                </button>
              </div>
            )}
            </div>
          </div>
        </div>
      </div>
      <div className="result-info-banner">
        <span aria-hidden="true">ⓘ</span> 기획서의 각 영역은 클릭하여 편집할 수 있습니다.
      </div>
      {(generationError || exportWarning || notionUploadHint || notionUploadMessage) && (
        <div className="result-action-messages">
          {generationError && <p className="field-error">{generationError}</p>}
          {exportWarning && <p className="field-warning">{exportWarning}</p>}
          {notionUploadHint && <p className="field-warning">{notionUploadHint}</p>}
          {notionUploadMessage && (
            <p className={notionUploadMessage.type === 'success' ? 'field-success' : 'field-error'}>
              {notionUploadMessage.text}

            </p>
          )}
        </div>
      )}
    </>
  );
}

export default ResultActionBar;
