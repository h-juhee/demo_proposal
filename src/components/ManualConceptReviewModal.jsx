import { useEffect, useRef, useState } from 'react';
import checkBadgeIcon from '../assets/check-badge-icon.png';
import AutoHospitalInfoSummary from './AutoHospitalInfoSummary.jsx';
import { buildInitialManualConceptDrafts } from '../utils/manualConceptDraft.js';
import { getKeywordGroupItems, uniqueTextItems } from '../utils/hospitalSummaryDisplay.js';
import { buildBasicInfoSummaryFields } from '../utils/basicInfoSummary.js';
import { ADDITIONAL_COPY_ROLES, normalizeAdditionalCopyItems } from '../utils/additionalCopyItems.js';

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const DISPLAY_FIELDS = [
  ['mainCopy', '메인 카피'],
  ['subCopy1', '서브 카피 1'],
  ['subCopy2', '서브 카피 2'],
  ['target', '타깃'],
  ['copyIntent', '카피 의도'],
  ['designIntent', '디자인 의도'],
  ['preservedLines', '보존된 원문']
];

const LONG_TEXT_FIELDS = new Set([
  'target',
  'copyIntent',
  'designIntent',
  'preservedLines'
]);

const cloneDrafts = (drafts) =>
  Object.fromEntries(Object.entries(drafts || {}).map(([number, draft]) => [number, {
    ...draft,
    additionalCopyItems: Array.isArray(draft?.additionalCopyItems)
      ? draft.additionalCopyItems.map((item) => ({ ...item }))
      : []
  }]));

const AdditionalCopyItems = ({ items }) => {
  const normalized = normalizeAdditionalCopyItems(items);
  if (!normalized.length) return null;
  return (
    <div className="manual-review-modal__additional-copy">
      <strong>추가 반영 내용</strong>
      {normalized.map((item) => (
        <p className="manual-review-modal__concept-row" key={item.id}>
          <strong>{item.role}</strong>{' '}
          <span style={{ whiteSpace: 'pre-wrap' }}>{item.text}</span>
        </p>
      ))}
    </div>
  );
};

const MaterialsSummary = ({ formData }) => {
  const assets = Array.isArray(formData?.requiredAssets) ? formData.requiredAssets : [];
  const referenceAssets = assets.filter((asset) => asset.importance === 'reference');
  const requiredAssets = assets.filter((asset) => asset.importance !== 'reference');
  const previewAssets = [...referenceAssets, ...requiredAssets].slice(0, 4);
  return (
    <section className="manual-review-modal__section">
      <p className="manual-review-modal__section-title">제작 요청 및 자료</p>
      <div className="manual-review-modal__grid">
        <div className="manual-review-modal__field"><span className="manual-review-modal__field-label">필수 요청사항</span><span className="manual-review-modal__field-value">{String(formData?.requiredFacts || '').trim() ? '입력됨' : '없음'}</span></div>
        <div className="manual-review-modal__field"><span className="manual-review-modal__field-label">기타 요청사항</span><span className="manual-review-modal__field-value">{String(formData?.meetingNotes || '').trim() ? '입력됨' : '없음'}</span></div>
        <div className="manual-review-modal__field"><span className="manual-review-modal__field-label">참고 이미지</span><span className="manual-review-modal__field-value">{referenceAssets.length}개</span></div>
        <div className="manual-review-modal__field"><span className="manual-review-modal__field-label">사용할 자료</span><span className="manual-review-modal__field-value">{requiredAssets.length}개</span></div>
      </div>
      {previewAssets.length > 0 && <div className="manual-review-modal__material-previews">{previewAssets.map((asset, index) => <figure key={asset.id || index}>{asset.previewUrl && <img src={asset.previewUrl} alt="" />}<figcaption title={asset.name}>{asset.name || `이미지 ${index + 1}`}</figcaption></figure>)}</div>}
    </section>
  );
};

function ManualConceptReviewModal({
  isOpen,
  formData,
  proposal,
  manualConceptDrafts,
  conceptCount = 1,
  rawInput = '',
  onCancel,
  onConfirm,
  isRegeneration = false,
  isGenerating = false,
  viewType,
  onViewTypeChange
}) {
  const displayFields = DISPLAY_FIELDS.filter(([field]) => viewType !== 'director' || field !== 'target');
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const [drafts, setDrafts] = useState({});
  const [editingNumber, setEditingNumber] = useState(null);
  const [editingDraft, setEditingDraft] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const baseDrafts = buildInitialManualConceptDrafts(proposal, conceptCount);
    const initialDrafts = proposal
      ? baseDrafts
      : Object.fromEntries(
          Object.entries(baseDrafts).map(([number, draft]) => [number, { ...draft, ...(manualConceptDrafts?.[number] || {}) }])
        );
    setDrafts(cloneDrafts(initialDrafts));
    setEditingNumber(null);
    setEditingDraft(null);
  }, [isOpen, proposal, manualConceptDrafts, conceptCount]);

  useEffect(() => {
    if (!isOpen) return undefined;
    titleRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isGenerating) {
        event.preventDefault();
        onCancel();
      }
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE_SELECTOR) || []).filter(
        (element) => element.offsetParent !== null
      );
      if (!focusable.length) return;
      const [first] = focusable;
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isGenerating, onCancel]);

  if (!isOpen) return null;

  // The modal owns a deep-copied draft while it is open. Result-view edits are
  // committed to canonical proposal.concepts only after the user confirms.
  const concepts = Object.entries(drafts)
    .sort(([a], [b]) => Number(a) - Number(b))
    .map(([number, draft], index) => [number, draft, proposal?.concepts?.[index]?.id || `manual-concept-${number}`]);
  const originalInput = proposal?.manualInput ?? rawInput;
  const basicInfoFields = buildBasicInfoSummaryFields(formData);
  const primaryTreatments = uniqueTextItems(
    formData?.treatment,
    getKeywordGroupItems(formData?.keywordGroups, 'treatmentService')
  );
  const brandTone = uniqueTextItems(formData?.brandTone, getKeywordGroupItems(formData?.keywordGroups, 'brandTone'));
  const colorGuide = uniqueTextItems(formData?.colorGuide);
  const bannedExpressions = uniqueTextItems(formData?.prohibitedPhrases);

  return (
    <div className="manual-review-modal-backdrop" onMouseDown={isGenerating ? undefined : onCancel}>
      <div
        className="manual-review-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-review-modal-title"
        ref={dialogRef}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button type="button" className="manual-review-modal__close" onClick={onCancel} disabled={isGenerating} aria-label="모달 닫기">
          ×
        </button>
        <div className="manual-review-modal__header">
          <img className="manual-review-modal__icon" src={checkBadgeIcon} alt="" aria-hidden="true" />
          <h2 id="manual-review-modal-title" tabIndex={-1} ref={titleRef}>
            {isRegeneration ? '직접 입력한 내용으로 다시 생성할까요?' : '입력 문구를 그대로 반영할까요?'}
          </h2>
          <p>현재 기획안에 저장된 컨셉과 문구를 변경 없이 사용합니다.</p>
        </div>
        <div className="manual-review-modal__body">
          <section className="manual-review-modal__section">
            <p className="manual-review-modal__section-title">기본 정보 요약</p>
            <div className="manual-review-modal__grid">
              {basicInfoFields.map((field) => (
                <div className="manual-review-modal__field" key={field.label}>
                  <span className="manual-review-modal__field-label">{field.label}</span>
                  <span className={`manual-review-modal__field-value ${field.isFallback ? 'is-fallback' : ''}`}>
                    {field.text}
                  </span>
                </div>
              ))}
            </div>
          </section>
          <section className="manual-review-modal__section manual-review-modal__section--flush">
            <AutoHospitalInfoSummary
              primaryTreatments={primaryTreatments}
              brandTone={brandTone}
              colorGuide={colorGuide}
              bannedExpressions={bannedExpressions}
            />
          </section>
          <MaterialsSummary formData={formData} />
          <section className="manual-review-modal__section">
            <p className="manual-review-modal__section-title">직접 입력 컨셉</p>
            <div className="manual-review-modal__concept-list">
              {concepts.map(([number, draft, conceptId]) => {
                const isEditing = editingNumber === conceptId;
                return (
                  <article className={`manual-review-modal__concept-card ${isEditing ? 'is-editing' : ''}`} key={conceptId}>
                  <div className="manual-review-modal__concept-card-header">
                    <span>CONCEPT {String(number).padStart(2, '0')}</span>
                    {!isEditing && isRegeneration && (
                      <button
                        type="button"
                        className="manual-review-modal__concept-edit-button"
                        onClick={() => {
                          setEditingNumber(conceptId);
                          setEditingDraft({ ...draft });
                        }}
                        disabled={isGenerating || editingNumber !== null}
                      >
                        수정
                      </button>
                    )}
                  </div>
                  {isEditing ? (
                    <div className="manual-review-modal__concept-form">
                      {displayFields.map(([field, label]) => {
                        const Field = LONG_TEXT_FIELDS.has(field) ? 'textarea' : 'input';
                        return (
                          <label className="manual-review-modal__concept-control" key={field}>
                            <span>{label}</span>
                            <Field
                              value={editingDraft?.[field] ?? ''}
                              onChange={(event) =>
                                setEditingDraft((current) => ({ ...current, [field]: event.target.value }))
                              }
                              rows={LONG_TEXT_FIELDS.has(field) ? 2 : undefined}
                              disabled={isGenerating}
                            />
                          </label>
                        );
                      })}
                      {normalizeAdditionalCopyItems(editingDraft?.additionalCopyItems).length > 0 && (
                        <div className="manual-review-modal__additional-copy">
                          <strong>추가 반영 내용</strong>
                          {normalizeAdditionalCopyItems(editingDraft.additionalCopyItems).map((item, index) => (
                            <div className="manual-review-modal__additional-copy-edit" key={item.id}>
                              <select
                                value={item.role}
                                aria-label={`추가 반영 내용 ${index + 1} 역할`}
                                onChange={(event) => setEditingDraft((current) => ({
                                  ...current,
                                  additionalCopyItems: current.additionalCopyItems.map((currentItem) =>
                                    currentItem.id === item.id ? { ...currentItem, role: event.target.value } : currentItem
                                  )
                                }))}
                                disabled={isGenerating}
                              >
                                {ADDITIONAL_COPY_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                              </select>
                              <textarea
                                value={item.text}
                                aria-label={`추가 반영 내용 ${index + 1} 문구`}
                                rows={2}
                                onChange={(event) => setEditingDraft((current) => ({
                                  ...current,
                                  additionalCopyItems: current.additionalCopyItems.map((currentItem) =>
                                    currentItem.id === item.id ? { ...currentItem, text: event.target.value } : currentItem
                                  )
                                }))}
                                disabled={isGenerating}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      <div className="manual-review-modal__concept-form-actions">
                        <button type="button" onClick={() => { setEditingNumber(null); setEditingDraft(null); }} disabled={isGenerating}>
                          취소
                        </button>
                        <button
                          type="button"
                          className="is-primary"
                          onClick={() => {
                            setDrafts((current) => ({ ...current, [number]: { ...editingDraft } }));
                            setEditingNumber(null);
                            setEditingDraft(null);
                          }}
                          disabled={isGenerating}
                        >
                          수정 완료
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {displayFields.map(([field, label]) => (
                        <p className="manual-review-modal__concept-row" key={field}>
                          <strong>{label}</strong>{' '}
                          <span style={{ whiteSpace: 'pre-wrap' }}>{draft[field] ?? ''}</span>
                        </p>
                      ))}
                      <AdditionalCopyItems items={draft.additionalCopyItems} />
                      <p className="manual-review-modal__concept-row">
                        <strong>참고 이미지</strong>{' '}
                        <span>{proposal?.concepts?.[Number(number) - 1]?.imageUrl ? '등록됨' : '없음'}</span>
                      </p>
                    </>
                  )}
                  </article>
                );
              })}
            </div>
          </section>
          <section className="manual-review-modal__section">
            <p className="manual-review-modal__section-title">분배 전 전체 원문</p>
            <div className="manual-review-modal__notice" style={{ whiteSpace: 'pre-wrap' }}>
              {String(originalInput ?? '').trim() || '붙여넣기로 입력한 전체 원문이 없습니다.'}
            </div>
          </section>
        </div>
        <div className="manual-review-modal__actions">
          <button type="button" className="manual-review-modal__button manual-review-modal__button--ghost" onClick={onCancel} disabled={isGenerating}>
            계속 수정하기
          </button>
          <button type="button" className="manual-review-modal__button manual-review-modal__button--primary" onClick={() => onConfirm(cloneDrafts(drafts))} disabled={isGenerating || editingNumber !== null}>
            {isGenerating ? '생성 중…' : isRegeneration ? '이 내용으로 생성하기' : '이 내용으로 반영하기'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ManualConceptReviewModal;
