import { useEffect, useRef, useState } from 'react';
import ChevronIcon from './ChevronIcon.jsx';
import checkBadgeIcon from '../assets/check-badge-icon.png';
import { normalizeCopyConstraints } from '../utils/copyConstraints.js';
import { buildGenerationReviewAssetDetails } from '../utils/generationReviewDetails.js';
import { buildBasicInfoSummaryFields } from '../utils/basicInfoSummary.js';

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const SCHEDULE_NEED_CHECK_KEYWORDS = ['완료일', '사용일', '일정', '날짜', '연도', '기한', '납기', '원데이', '당일'];

const isScheduleRelatedNeedCheckItem = (text) => {
  const lower = text.toLowerCase();
  return SCHEDULE_NEED_CHECK_KEYWORDS.some((keyword) => lower.includes(keyword.toLowerCase()));
};

// isFallback을 함께 반환해, 실제 입력값과 "미입력/미선택" 플레이스홀더를
// 시각적으로(더 연한 색) 구분할 수 있게 한다. ManualConceptReviewModal의
// withFallback과 같은 패턴이나, 파일 간 결합을 피하려고 이 파일에서 별도로 둔다.
const withFallback = (value, fallback) => {
  const text = String(value ?? '').trim();
  return text ? { text, isFallback: false } : { text: fallback, isFallback: true };
};

const buildTreatmentLabel = (formData) => {
  const treatments = String(formData.treatment || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (!treatments.length) return { text: '주력 진료 미입력', isFallback: true };
  const text = treatments.length === 1 ? treatments[0] : `${treatments[0]} 외 ${treatments.length - 1}개`;
  return { text, isFallback: false };
};

// 우선순위: 1) 일정(희망 완료일/실제 사용일)이 둘 다 비어 있으면 전용 카드 항목 +
// "일정 입력하기" 액션 버튼, 2) analysisNeedCheck의 나머지 문장(일정 카드와 겹치는
// 문장은 중복 노출 방지 차원에서 제외)을 그대로 나열한다.
// keepScheduleItem: 사용자가 인라인 편집기를 이미 열어 둔 상태라면, 날짜 하나만
// 채워 scheduleEmpty가 false로 바뀌는 순간 카드 전체(와 입력 중이던 두 번째
// 날짜 필드)가 사라지지 않도록 항목 자체는 계속 표시한다.
const buildCheckItems = (formData, analysisNeedCheck, keepScheduleItem) => {
  const scheduleEmpty =
    !String(formData.desiredCompletionDate || '').trim() && !String(formData.actualUseDate || '').trim();
  const items = [];

  if (scheduleEmpty || keepScheduleItem) {
    items.push({
      id: 'schedule',
      title: scheduleEmpty ? '일정이 비어 있어요' : '일정을 입력했어요',
      description: scheduleEmpty ? '희망 완료일과 실제 사용일을 입력하지 않았습니다.' : '',
      hasAction: true
    });
  }

  (Array.isArray(analysisNeedCheck) ? analysisNeedCheck : []).forEach((raw, index) => {
    const text = String(raw || '').trim();
    if (!text) return;
    if (scheduleEmpty && isScheduleRelatedNeedCheckItem(text)) return;
    items.push({ id: `need-check-${index}`, title: text, description: '', hasAction: false });
  });

  return items;
};

// 대표 키워드 수집 우선순위: 브랜드 톤(선택→직접추가) → 마케팅 목적(선택→직접추가)
// → 진료/서비스(선택→직접추가). keywordGroups 배열 자체는 읽기만 하고 절대
// 수정하지 않는다.
const REPRESENTATIVE_KEYWORD_SOURCES = [
  (formData) => formData.keywordGroups?.brandTone?.selected,
  (formData) => formData.keywordGroups?.brandTone?.custom,
  (formData) => formData.keywordGroups?.marketingGoal?.selected,
  (formData) => formData.keywordGroups?.marketingGoal?.custom,
  (formData) => formData.keywordGroups?.treatmentService?.selected,
  (formData) => formData.keywordGroups?.treatmentService?.custom
];

const collectRepresentativeKeywords = (formData) => {
  const seen = new Set();
  const collected = [];
  REPRESENTATIVE_KEYWORD_SOURCES.forEach((getList) => {
    (getList(formData) || []).forEach((rawKeyword) => {
      const keyword = String(rawKeyword || '').trim();
      if (!keyword) return;
      const dedupeKey = keyword.toLowerCase();
      if (seen.has(dedupeKey)) return;
      seen.add(dedupeKey);
      collected.push(keyword);
    });
  });
  return collected;
};

const buildDetailSections = (formData) => {
  const constraints = normalizeCopyConstraints(formData);

  return {
    requestNotes: String(formData.meetingNotes || '').trim(),
    copy: {
      requiredFacts: constraints.requiredFacts,
      requiredNotices: constraints.requiredNotices,
      prohibitedPhrases: constraints.prohibitedPhrases
    },
    design: {
      keywords: collectRepresentativeKeywords(formData),
      colorGuideText: String(formData.colorGuide || '').trim()
    },
    assets: buildGenerationReviewAssetDetails(formData)
  };
};

const buildAiSummaryCards = (formData) => {
  const designKeywords = collectRepresentativeKeywords(formData);
  return [
    {
      key: 'target',
      label: '타깃',
      icon: 'target',
      text: String(formData.targetProfile || '').trim() || '타깃 정보가 아직 없어요.'
    },
    {
      key: 'purpose',
      label: '목적',
      icon: 'purpose',
      text: String(formData.designPurpose || '').trim() || '제작 목적이 아직 없어요.'
    },
    {
      key: 'design',
      label: '디자인 방향',
      icon: 'palette',
      text: designKeywords.length ? designKeywords.join(', ') : '디자인 방향 키워드가 아직 없어요.'
    }
  ];
};

// ChevronIcon과 같은 line-icon 톤(stroke=currentColor)을 공유하는 작은 아이콘
// 세트 — 새 이미지 asset을 추가하지 않고 인라인 SVG만으로 처리한다.
function LineIcon({ children, className = '' }) {
  return (
    <svg
      className={`review-modal__icon-svg ${className}`.trim()}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

// "전체 입력 내용 보기" 안에서 수정 가능한 섹션 id → 실제로 반영되는
// formData 필드 목록. "수정" 클릭 시 이 필드들의 현재 값을 스냅샷으로 저장해
// 두었다가, "취소"를 누르면 그대로 복원한다(완료는 스냅샷만 비우고 값은
// 그대로 둠 — 이미 onChange로 즉시 반영돼 있으므로).
const EDITABLE_SECTION_FIELDS = {
  requestNotes: ['meetingNotes'],
  target: ['targetProfile'],
  purpose: ['designPurpose'],
  design: ['brandTone', 'colorGuide'],
  copy: ['requiredFacts', 'prohibitedPhrases', 'requiredNotices']
};

const ICONS = {
  hospital: (
    <LineIcon>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M9 21v-4h6v4M9 8h.01M9 12h.01M15 8h.01M15 12h.01" />
    </LineIcon>
  ),
  document: (
    <LineIcon>
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path d="M6 3h8l6 6v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" />
      <path d="M9 13h6M9 17h6" />
    </LineIcon>
  ),
  crop: (
    <LineIcon>
      <path d="M6 2v14a2 2 0 0 0 2 2h14" />
      <path d="M18 22V8a2 2 0 0 0-2-2H2" />
    </LineIcon>
  ),
  tooth: (
    <LineIcon>
      <path d="M12 3c-2.5 0-4 2-4 4.5 0 1.2.4 2 .8 3 .5 1.2.9 2.3.9 4a2.3 2.3 0 0 0 4.6 0c0-1.2.3-2 .7-3 .5-1.1 1-2.1 1-3.5C16 5 14.5 3 12 3Z" />
    </LineIcon>
  ),
  warning: (
    <LineIcon>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </LineIcon>
  ),
  target: (
    <LineIcon>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" />
    </LineIcon>
  ),
  purpose: (
    <LineIcon>
      <path d="M5 22V4a1 1 0 0 1 1-1h11l-1.5 4.5L16 12H6" />
    </LineIcon>
  ),
  palette: (
    <LineIcon>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <circle cx="17.5" cy="17.5" r="3.5" />
    </LineIcon>
  ),
  image: (
    <LineIcon>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5-9 9" />
    </LineIcon>
  ),
  message: (
    <LineIcon>
      <path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
    </LineIcon>
  ),
  tag: (
    <LineIcon>
      <path d="M12.59 2.59 20 10a2 2 0 0 1 0 2.82l-6.18 6.18a2 2 0 0 1-2.82 0L3.59 11.6A2 2 0 0 1 3 10.18V4a1 1 0 0 1 1-1h6.18a2 2 0 0 1 1.41.59Z" />
      <circle cx="7.5" cy="7.5" r="1" fill="currentColor" stroke="none" />
    </LineIcon>
  ),
  info: (
    <LineIcon>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 16v-4M12 8h.01" />
    </LineIcon>
  )
};

// "전체 입력 내용 보기"의 각 행 — 평소엔 읽기 전용 요약(children)을 보여주고,
// 편집 모드일 때는 editorChildren(textarea 등)과 취소/완료 버튼을 보여준다.
// editable=false인 행(소재 및 레퍼런스)은 수정 버튼 자체를 렌더링하지 않는다.
function DetailRow({ icon, label, editable = true, isEditing, onStartEdit, onCancelEdit, onFinishEdit, sectionRef, children, editorChildren }) {
  return (
    <div
      className={`review-modal__detail-row review-modal__editable-row ${isEditing ? 'review-modal__editable-row--active' : ''}`}
      ref={sectionRef}
    >
      <span className="review-modal__detail-icon">{icon}</span>
      <div className="review-modal__detail-content">
        <div className="review-modal__detail-label-row">
          <p className="review-modal__detail-label">{label}</p>
          {editable && !isEditing && (
            <button type="button" className="review-modal__edit-button" onClick={onStartEdit}>
              수정
            </button>
          )}
        </div>
        {isEditing ? (
          <div className="review-modal__edit-field">
            {editorChildren}
            <div className="review-modal__edit-actions">
              <button type="button" className="review-modal__small-button" onClick={onCancelEdit}>
                취소
              </button>
              <button
                type="button"
                className="review-modal__small-button review-modal__small-button--primary"
                onClick={onFinishEdit}
              >
                완료
              </button>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function GenerationReviewModal({
  isOpen,
  formData,
  onChange,
  onCancel,
  onConfirm,
  isGenerating,
  generationError,
  hasExistingProposal,
  analysisNeedCheck = [],
  viewType,
  onViewTypeChange
}) {
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const scheduleInputRef = useRef(null);
  const sectionRefs = useRef({});
  // 편집 시작 시점의 필드 값 스냅샷 — "취소" 클릭 시 이 값으로 되돌린다.
  const editSnapshotRef = useRef(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isScheduleEditorOpen, setIsScheduleEditorOpen] = useState(false);
  const [editingSection, setEditingSection] = useState(null);

  const handleCancelClick = () => {
    if (isGenerating) return;
    onCancel();
  };

  // isOpen에만 의존한다 — onCancel은 App.jsx가 매 렌더마다 새로 만드는 클로저라,
  // 이 값을 의존성에 넣으면 (아래 키보드 핸들러 effect처럼) 사용자가 일정 입력이나
  // 요약 항목 편집 필드에 타이핑할 때마다 이 effect가 다시 실행되어 열어 둔 상세
  // 토글/일정 편집기/편집 중인 행이 즉시 다시 접혀버린다. 모달이 열릴 때 한 번만
  // 초기화하면 된다.
  useEffect(() => {
    if (!isOpen) return;
    setIsDetailsOpen(false);
    setIsScheduleEditorOpen(false);
    setEditingSection(null);
    editSnapshotRef.current = null;
    titleRef.current?.focus();
  }, [isOpen]);

  // AI 요약 카드의 "수정" 버튼으로 들어왔을 때, 상세 영역이 실제로 DOM에
  // 렌더링된 뒤에 해당 행으로 스크롤한다(펼침과 스크롤이 같은 렌더에서 동시에
  // 일어날 수 없으므로 editingSection이 바뀔 때마다 다시 시도).
  useEffect(() => {
    if (!editingSection) return;
    sectionRefs.current[editingSection]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [editingSection, isDetailsOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        if (isGenerating) return;
        event.preventDefault();
        handleCancelClick();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE_SELECTOR) || []).filter(
          (element) => element.offsetParent !== null
        );
        if (!focusable.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isGenerating, onCancel]);

  useEffect(() => {
    if (isScheduleEditorOpen) scheduleInputRef.current?.focus();
  }, [isScheduleEditorOpen]);

  if (!isOpen || !formData) return null;

  const updateField = (field, value) => onChange({ ...formData, [field]: value });

  const startEditingSection = (section) => {
    const fields = EDITABLE_SECTION_FIELDS[section] || [];
    editSnapshotRef.current = Object.fromEntries(fields.map((field) => [field, formData[field]]));
    setIsDetailsOpen(true);
    setEditingSection(section);
  };

  const cancelEditingSection = () => {
    if (editSnapshotRef.current) onChange({ ...formData, ...editSnapshotRef.current });
    editSnapshotRef.current = null;
    setEditingSection(null);
  };

  const finishEditingSection = () => {
    editSnapshotRef.current = null;
    setEditingSection(null);
  };

  const basicInfoFields = buildBasicInfoSummaryFields(formData);
  const checkItems = buildCheckItems(formData, analysisNeedCheck, isScheduleEditorOpen);
  const aiSummaryCards = buildAiSummaryCards(formData);
  const details = buildDetailSections(formData);
  const hasCopyDetail =
    details.copy.requiredFacts.length > 0 ||
    details.copy.requiredNotices.length > 0 ||
    details.copy.prohibitedPhrases.length > 0;
  const hasDesignDetail = details.design.keywords.length > 0 || Boolean(details.design.colorGuideText);

  return (
    <div className="review-modal-overlay" onMouseDown={handleCancelClick}>
      <div
        className="review-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
        ref={dialogRef}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="review-modal__close"
          onClick={handleCancelClick}
          disabled={isGenerating}
          aria-label="모달 닫기"
        >
          ×
        </button>

        <div className="review-modal__hero">
          <span className="review-modal__hero-icon" aria-hidden="true">
            <img src={checkBadgeIcon} alt="" />
          </span>
          <div>
            <h2 id="review-modal-title" tabIndex={-1} ref={titleRef}>
              생성 전 입력 내용 확인
            </h2>
            <p>입력한 병원 정보와 AI 정리 결과를 바탕으로 기획안을 생성합니다.</p>
          </div>
        </div>

        {hasExistingProposal && (
          <p className="review-modal-regenerate-warning">
            다시 생성하면 현재 기획서에서 직접 편집한 내용이 새 결과로 교체될 수 있습니다.
          </p>
        )}

        <div className="review-modal-body">
          <section className="review-modal__summary-card">
            <h3 className="review-modal__card-title">기본 정보 요약</h3>
            <div className="manual-review-modal__grid">
              {basicInfoFields.map((field) => (
                <div className="manual-review-modal__field" key={field.key}>
                  <span className="manual-review-modal__field-label">{field.label}</span>
                  <span className={`manual-review-modal__field-value ${field.isFallback ? 'is-fallback' : ''}`}>
                    {field.text}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {checkItems.length > 0 && (
            <section className="review-modal__check-card">
              <div className="review-modal__check-card-title">
                <span className="review-modal__check-icon">{ICONS.warning}</span>
                <h3>확인 필요한 항목</h3>
              </div>
              <ul className="review-modal__check-list">
                {checkItems.map((item) => (
                  <li className="review-modal__check-item" key={item.id}>
                    <div className="review-modal__check-item-body">
                      <p className="review-modal__check-item-title">{item.title}</p>
                      {item.description && <p className="review-modal__check-item-desc">{item.description}</p>}
                      {item.hasAction && isScheduleEditorOpen && (
                        <div className="review-modal__schedule-editor">
                          <label>
                            <span>희망 완료일</span>
                            <input
                              ref={scheduleInputRef}
                              type="date"
                              value={formData.desiredCompletionDate || ''}
                              onChange={(event) => updateField('desiredCompletionDate', event.target.value)}
                            />
                          </label>
                          <label>
                            <span>실제 사용일</span>
                            <input
                              type="date"
                              value={formData.actualUseDate || ''}
                              onChange={(event) => updateField('actualUseDate', event.target.value)}
                            />
                          </label>
                        </div>
                      )}
                    </div>
                    {item.hasAction && (
                      <button
                        type="button"
                        className="review-modal__check-action"
                        onClick={() => setIsScheduleEditorOpen((current) => !current)}
                      >
                        {isScheduleEditorOpen ? '접기' : '일정 입력하기'}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="review-modal__ai-summary">
            <h3 className="review-modal__card-title">AI 정리 결과 요약</h3>
            <div className="review-modal__ai-summary-grid">
              {aiSummaryCards.map((card) => (
                <div className="review-modal__ai-summary-card" key={card.key}>
                  <div className="review-modal__ai-summary-card-head">
                    <span className="review-modal__ai-summary-icon">{ICONS[card.icon]}</span>
                    <button
                      type="button"
                      className="review-modal__edit-button"
                      onClick={() => startEditingSection(card.key)}
                    >
                      수정
                    </button>
                  </div>
                  <p className="review-modal__ai-summary-label">{card.label}</p>
                  <p className="review-modal__ai-summary-text">{card.text}</p>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            className="review-modal__toggle"
            onClick={() => setIsDetailsOpen((current) => !current)}
            aria-expanded={isDetailsOpen}
          >
            전체 입력 내용 보기
            <span className={`review-modal__toggle-chevron ${isDetailsOpen ? 'open' : ''}`}>
              <ChevronIcon />
            </span>
          </button>

          {isDetailsOpen && (
            <section className="review-modal__details">
              <DetailRow
                icon={ICONS.message}
                label="요청 내용"
                isEditing={editingSection === 'requestNotes'}
                onStartEdit={() => startEditingSection('requestNotes')}
                onCancelEdit={cancelEditingSection}
                onFinishEdit={finishEditingSection}
                sectionRef={(node) => (sectionRefs.current.requestNotes = node)}
                editorChildren={
                  <textarea
                    className="review-modal__edit-textarea"
                    rows={4}
                    value={formData.meetingNotes || ''}
                    onChange={(event) => updateField('meetingNotes', event.target.value)}
                    placeholder="요청 내용을 입력해 주세요."
                  />
                }
              >
                <p className={`review-modal__detail-text ${details.requestNotes ? '' : 'is-empty'}`}>
                  {details.requestNotes || '요청 내용 미입력'}
                </p>
              </DetailRow>

              <DetailRow
                icon={ICONS.target}
                label="타깃 / 대상"
                isEditing={editingSection === 'target'}
                onStartEdit={() => startEditingSection('target')}
                onCancelEdit={cancelEditingSection}
                onFinishEdit={finishEditingSection}
                sectionRef={(node) => (sectionRefs.current.target = node)}
                editorChildren={
                  <textarea
                    className="review-modal__edit-textarea"
                    rows={2}
                    value={formData.targetProfile || ''}
                    onChange={(event) => updateField('targetProfile', event.target.value)}
                    placeholder="타깃/대상을 입력해 주세요."
                  />
                }
              >
                <p className={`review-modal__detail-text ${String(formData.targetProfile || '').trim() ? '' : 'is-empty'}`}>
                  {String(formData.targetProfile || '').trim() || '타깃 정보 미입력'}
                </p>
              </DetailRow>

              <DetailRow
                icon={ICONS.purpose}
                label="목적"
                isEditing={editingSection === 'purpose'}
                onStartEdit={() => startEditingSection('purpose')}
                onCancelEdit={cancelEditingSection}
                onFinishEdit={finishEditingSection}
                sectionRef={(node) => (sectionRefs.current.purpose = node)}
                editorChildren={
                  <textarea
                    className="review-modal__edit-textarea"
                    rows={2}
                    value={formData.designPurpose || ''}
                    onChange={(event) => updateField('designPurpose', event.target.value)}
                    placeholder="제작 목적을 입력해 주세요."
                  />
                }
              >
                <p className={`review-modal__detail-text ${String(formData.designPurpose || '').trim() ? '' : 'is-empty'}`}>
                  {String(formData.designPurpose || '').trim() || '목적 미입력'}
                </p>
              </DetailRow>

              <DetailRow
                icon={ICONS.palette}
                label="디자인 방향"
                isEditing={editingSection === 'design'}
                onStartEdit={() => startEditingSection('design')}
                onCancelEdit={cancelEditingSection}
                onFinishEdit={finishEditingSection}
                sectionRef={(node) => (sectionRefs.current.design = node)}
                editorChildren={
                  <>
                    <label className="review-modal__edit-label">
                      브랜드 톤 / 방향
                      <textarea
                        className="review-modal__edit-textarea"
                        rows={2}
                        value={formData.brandTone || ''}
                        onChange={(event) => updateField('brandTone', event.target.value)}
                        placeholder="예: 밝고 따뜻한 분위기, 귀여운 아이콘 느낌"
                      />
                    </label>
                    <label className="review-modal__edit-label">
                      컬러 가이드
                      <textarea
                        className="review-modal__edit-textarea"
                        rows={2}
                        value={formData.colorGuide || ''}
                        onChange={(event) => updateField('colorGuide', event.target.value)}
                        placeholder="예: 민트, 블루 계열 포인트 컬러"
                      />
                    </label>
                  </>
                }
              >
                {String(formData.brandTone || '').trim() && (
                  <p className="review-modal__detail-text">{formData.brandTone.trim()}</p>
                )}
                {hasDesignDetail ? (
                  <div className="review-modal__chips">
                    {details.design.keywords.map((keyword, index) => (
                      <span className="review-modal__chip" key={`design-${index}`}>
                        {keyword}
                      </span>
                    ))}
                    {details.design.colorGuideText && (
                      <span className="review-modal__chip">{details.design.colorGuideText}</span>
                    )}
                  </div>
                ) : (
                  !String(formData.brandTone || '').trim() && (
                    <p className="review-modal__detail-text is-empty">디자인 방향 미지정</p>
                  )
                )}
              </DetailRow>

              <DetailRow
                icon={ICONS.tag}
                label="문구 관련"
                isEditing={editingSection === 'copy'}
                onStartEdit={() => startEditingSection('copy')}
                onCancelEdit={cancelEditingSection}
                onFinishEdit={finishEditingSection}
                sectionRef={(node) => (sectionRefs.current.copy = node)}
                editorChildren={
                  <>
                    <label className="review-modal__edit-label">
                      필수 요청 사항
                      <textarea
                        className="review-modal__edit-textarea"
                        rows={3}
                        value={formData.requiredFacts || ''}
                        onChange={(event) => updateField('requiredFacts', event.target.value)}
                        placeholder="줄바꿈으로 여러 개를 구분해 입력해 주세요."
                      />
                    </label>
                    <label className="review-modal__edit-label">
                      금지 표현
                      <textarea
                        className="review-modal__edit-textarea"
                        rows={3}
                        value={formData.prohibitedPhrases || ''}
                        onChange={(event) => updateField('prohibitedPhrases', event.target.value)}
                        placeholder="줄바꿈 또는 쉼표로 여러 개를 구분해 입력해 주세요."
                      />
                    </label>
                    <label className="review-modal__edit-label">
                      고지 문구
                      <textarea
                        className="review-modal__edit-textarea"
                        rows={2}
                        value={formData.requiredNotices || ''}
                        onChange={(event) => updateField('requiredNotices', event.target.value)}
                        placeholder="줄바꿈으로 여러 개를 구분해 입력해 주세요."
                      />
                    </label>
                  </>
                }
              >
                {hasCopyDetail ? (
                  <div className="review-modal__chip-groups">
                    {details.copy.requiredFacts.length > 0 && (
                      <div className="review-modal__chip-group">
                        <span className="review-modal__chip-group-label">필수 요청 사항</span>
                        <div className="review-modal__chips">
                          {details.copy.requiredFacts.map((text, index) => (
                            <span className="review-modal__chip" key={`fact-${index}`}>
                              {text}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {details.copy.prohibitedPhrases.length > 0 && (
                      <div className="review-modal__chip-group">
                        <span className="review-modal__chip-group-label">금지 표현</span>
                        <div className="review-modal__chips">
                          {details.copy.prohibitedPhrases.map((text, index) => (
                            <span className="review-modal__chip" key={`prohibited-${index}`}>
                              {text}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {details.copy.requiredNotices.length > 0 && (
                      <div className="review-modal__chip-group">
                        <span className="review-modal__chip-group-label">고지 문구</span>
                        <div className="review-modal__chips">
                          {details.copy.requiredNotices.map((text, index) => (
                            <span className="review-modal__chip" key={`notice-${index}`}>
                              {text}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="review-modal__detail-text is-empty">문구 관련 입력 없음</p>
                )}
              </DetailRow>

              <DetailRow icon={ICONS.image} label="작업물 및 브랜드 자료" editable={false}>
                <div className="review-modal__chips">
                  <span className="review-modal__chip">{details.assets.relationLabel}</span>
                  <span className="review-modal__chip">{details.assets.brandAvailabilityLabel}</span>
                  {details.assets.requiredAssetLabel && (
                    <span className="review-modal__chip is-muted">{details.assets.requiredAssetLabel}</span>
                  )}
                  {details.assets.brandAssetLabel && (
                    <span className="review-modal__chip is-muted">{details.assets.brandAssetLabel}</span>
                  )}
                </div>
              </DetailRow>
            </section>
          )}

          <div className="review-modal__footer-note">
            <span aria-hidden="true">{ICONS.info}</span>
            <p>생성 후에도 결과 화면에서 문구와 기획 정보를 수정할 수 있어요.</p>
          </div>
        </div>

        {generationError && <p className="field-error review-modal-error">{generationError}</p>}

        <div className="review-modal-footer">
          <button type="button" className="neutral-button" onClick={handleCancelClick} disabled={isGenerating}>
            취소
          </button>
          <button type="button" className="primary-button" onClick={onConfirm} disabled={isGenerating}>
            {isGenerating ? '기획안 생성 중입니다...' : '이 내용으로 생성하기'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default GenerationReviewModal;
