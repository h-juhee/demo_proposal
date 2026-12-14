import { useLayoutEffect, useRef } from 'react';
import { hasManualDraftContent } from '../utils/manualConceptDraft.js';
import { ADDITIONAL_COPY_ROLES, ADDITIONAL_COPY_TEXT_MAX_LENGTH, createAdditionalCopyItem } from '../utils/additionalCopyItems.js';
import { getKeywordGroupItems, uniqueTextItems } from '../utils/hospitalSummaryDisplay.js';
import AutoHospitalInfoSummary from './AutoHospitalInfoSummary.jsx';

const formatConceptNumber = (number) => String(number).padStart(2, '0');

const GUIDE_ITEMS = [
  { label: '문구 위계', text: '메인 문구를 강조하고, 서브 문구로 보완해 주세요.' },
  { label: '기획 의도', text: '카피와 디자인의 의도를 명확히 적어 주세요.' }
];

function AutoGrowTextarea(props) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    node.style.height = 'auto';
    node.style.height = `${Math.min(node.scrollHeight, 132)}px`;
  }, [props.value]);
  return <textarea {...props} ref={ref} />;
}

function ManualConceptPreviewPanel({ viewType, formData, conceptCount, activeNumber, drafts, onActiveChange, onFieldChange, onApply }) {
  const conceptNumbers = Array.from({ length: conceptCount }, (_, index) => index + 1);
  const draft = drafts?.[activeNumber] || {};
  const updateField = (field, value) => onFieldChange(activeNumber, field, value);
  const additionalCopyItems = Array.isArray(draft.additionalCopyItems) ? draft.additionalCopyItems : [];
  const updateAdditionalItems = (items) => updateField('additionalCopyItems', items);
  const addAdditionalItem = () => updateAdditionalItems([...additionalCopyItems, createAdditionalCopyItem()]);
  const patchAdditionalItem = (id, patch) => updateAdditionalItems(additionalCopyItems.map((item) => item.id === id ? { ...item, ...patch } : item));
  const removeAdditionalItem = (id) => updateAdditionalItems(additionalCopyItems.filter((item) => item.id !== id));

  const primaryTreatments = uniqueTextItems(
    formData?.treatment,
    getKeywordGroupItems(formData?.keywordGroups, 'treatmentService')
  );
  const brandTone = uniqueTextItems(formData?.brandTone, getKeywordGroupItems(formData?.keywordGroups, 'brandTone'));
  const colorGuide = uniqueTextItems(formData?.colorGuide);
  const bannedExpressions = uniqueTextItems(formData?.prohibitedPhrases);

  return (
    <aside className="pb-card pb-preview-panel pb-concept-preview-panel">
      <h3 className="pb-card-title">CONCEPT 미리보기</h3>
      <p className="pb-preview-subtitle">분배된 내용을 확인하고 수정할 수 있어요.</p>

      <div className="pb-concept-tabs" style={{ gridTemplateColumns: `repeat(${conceptNumbers.length}, 1fr)` }}>
        {conceptNumbers.map((number) => (
          <button
            key={number}
            type="button"
            className={`pb-concept-tab ${number === activeNumber ? 'active' : ''}`}
            onClick={() => onActiveChange(number)}
          >
            CONCEPT {formatConceptNumber(number)}
          </button>
        ))}
      </div>

      <AutoHospitalInfoSummary
        primaryTreatments={primaryTreatments}
        brandTone={brandTone}
        colorGuide={colorGuide}
        bannedExpressions={bannedExpressions}
      />

      <div className="pb-concept-field-list">
        <div className="pb-concept-hierarchy">
          <p className="pb-block-title">문구 위계</p>
          <label className="pb-field">
            <span className="pb-field-label">메인 문구</span>
            <AutoGrowTextarea
              className="pb-concept-autogrow"
              rows="2"
              value={draft.mainCopy || ''}
              onChange={(event) => updateField('mainCopy', event.target.value)}
            />
          </label>
          <label className="pb-field">
            <span className="pb-field-label">서브 문구 1</span>
            <AutoGrowTextarea
              className="pb-concept-autogrow"
              rows="2"
              value={draft.subCopy1 || ''}
              onChange={(event) => updateField('subCopy1', event.target.value)}
            />
          </label>
          <label className="pb-field">
            <span className="pb-field-label">서브 문구 2</span>
            <AutoGrowTextarea
              className="pb-concept-autogrow"
              rows="2"
              value={draft.subCopy2 || ''}
              onChange={(event) => updateField('subCopy2', event.target.value)}
            />
          </label>
          <p className="pb-concept-linebreak-help">Enter로 줄바꿈할 수 있어요 · 2~3줄 권장</p>
        </div>

        {viewType !== 'director' && (
        <label className="pb-field">
          <span className="pb-field-label">타깃</span>
          <AutoGrowTextarea
            className="pb-concept-autogrow"
            rows="2"
            value={draft.target || ''}
            onChange={(event) => updateField('target', event.target.value)}
            placeholder={'성장기 자녀를 둔 보호자\n치아 교정이 필요한 성장기 자녀'}
          />
        </label>
        )}

        <label className="pb-field">
          <span className="pb-field-label">카피 기획 의도</span>
          <AutoGrowTextarea
            className="pb-concept-autogrow"
            rows="2"
            value={draft.copyIntent || ''}
            onChange={(event) => updateField('copyIntent', event.target.value)}
          />
        </label>

        <label className="pb-field">
          <span className="pb-field-label">디자인 기획 의도</span>
          <AutoGrowTextarea
            className="pb-concept-autogrow"
            rows="2"
            value={draft.designIntent || ''}
            onChange={(event) => updateField('designIntent', event.target.value)}
          />
        </label>

        <section className="pb-additional-copy-section">
          <div className="pb-additional-copy-heading"><div><p className="pb-block-title">추가 반영 내용</p><p className="pb-field-help">시안에 추가로 들어가야 하는 진료 정보, 의료진, 일정, 혜택 등을 입력해 주세요.</p></div></div>
          <div className="pb-additional-copy-list">
            {additionalCopyItems.map((item) => (
              <div className="pb-additional-copy-row" key={item.id}>
                <select value={item.role || '정보'} onChange={(event) => patchAdditionalItem(item.id, { role: event.target.value })} aria-label="문구 역할">{ADDITIONAL_COPY_ROLES.map((role) => <option key={role}>{role}</option>)}</select>
                <AutoGrowTextarea rows="1" maxLength={ADDITIONAL_COPY_TEXT_MAX_LENGTH} value={item.text || ''} onChange={(event) => patchAdditionalItem(item.id, { text: event.target.value })} placeholder="추가로 반영할 문구를 입력해 주세요." />
                <button type="button" className="pb-additional-copy-delete" onClick={() => removeAdditionalItem(item.id)} aria-label="추가 내용 삭제">삭제</button>
              </div>
            ))}
          </div>
          <button type="button" className="pb-additional-copy-add" onClick={addAdditionalItem}>+ 추가 내용</button>
        </section>
      </div>

      <div className="pb-guide-box">
        <p className="pb-guide-title">입력 가이드</p>
        <ul>
          {GUIDE_ITEMS.map((item) => (
            <li key={item.label}>
              <strong>{item.label}:</strong> {item.text}
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        className="pb-primary-cta pb-full-width pb-cta-green"
        onClick={onApply}
        disabled={!hasManualDraftContent(drafts)}
      >
        ✓ 입력 문구 그대로 반영하기
      </button>
      <p className="pb-preview-footnote">반영 후 다음 단계(요청사항 작성)로 이동합니다.</p>
    </aside>
  );
}

export default ManualConceptPreviewPanel;
