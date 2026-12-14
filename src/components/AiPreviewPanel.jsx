const EMPTY_MESSAGE = '아직 입력된 정보가 없습니다.';

const cleanText = (value) => String(value || '').trim();

const splitTextItems = (value) => {
  if (Array.isArray(value)) return value.flatMap(splitTextItems);
  return cleanText(value)
    .split(/[\n,;|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

const uniqueItems = (...groups) =>
  Array.from(
    new Set(
      groups
        .flatMap((group) => (Array.isArray(group) ? group : splitTextItems(group)))
        .map((item) => cleanText(item))
        .filter(Boolean)
    )
  );

const getKeywordGroupItems = (keywordGroups, groupKey) => {
  const group = keywordGroups?.[groupKey];
  if (Array.isArray(group)) return uniqueItems(group);
  if (!group || typeof group !== 'object') return [];
  return uniqueItems(group.selected, group.custom);
};

const truncate = (value, maxLength = 86) => {
  const text = cleanText(value);
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trim()}...`;
};

const PreviewCard = ({ icon, label, items, text, emptyMessage = EMPTY_MESSAGE }) => {
  const visibleItems = uniqueItems(items).slice(0, 6);
  const visibleText = truncate(text);
  const hasContent = visibleItems.length > 0 || Boolean(visibleText);

  return (
    <div className={`pb-preview-skeleton-card ${hasContent ? 'has-data' : 'is-empty'}`}>
      <span className="pb-preview-skeleton-label">
        <span className="pb-preview-skeleton-icon" aria-hidden="true">
          {icon}
        </span>
        {label}
      </span>

      {visibleItems.length > 0 && (
        <div className="pb-preview-chip-list">
          {visibleItems.map((item) => (
            <span className="pb-preview-chip" key={`${label}-${item}`}>
              {item}
            </span>
          ))}
        </div>
      )}

      {visibleText && <p className="pb-preview-text">{visibleText}</p>}

      {!hasContent && (
        <>
          <p className="pb-preview-empty-text">{emptyMessage}</p>
          <span className="pb-skeleton-line" />
          <span className="pb-skeleton-line short" />
        </>
      )}
    </div>
  );
};

function AiPreviewPanel({ formData = {}, conceptCount = 1, onGenerate, isGenerateDisabled, generationError }) {
  const [activeConcept, setActiveConcept] = useState(1);
  useEffect(() => setActiveConcept((current) => Math.min(current, conceptCount)), [conceptCount]);
  const treatmentItems = uniqueItems(formData.treatment, getKeywordGroupItems(formData.keywordGroups, 'treatmentService'));
  const purposeItems = uniqueItems(formData.designPurpose, getKeywordGroupItems(formData.keywordGroups, 'marketingGoal'));
  const brandToneItems = uniqueItems(formData.brandTone, getKeywordGroupItems(formData.keywordGroups, 'brandTone'));
  const selectedKeywordItems = uniqueItems(formData.selectedKeywords, ...Object.values(formData.keywordGroups || {}).flatMap((group) => {
    if (Array.isArray(group)) return group;
    if (!group || typeof group !== 'object') return [];
    return [...(group.selected || []), ...(group.custom || [])];
  }));

  const requiredItems = uniqueItems(formData.requiredFacts, formData.requiredNotices);
  const prohibitedItems = uniqueItems(formData.prohibitedPhrases).slice(0, 3);

  // "문구 위계"는 카피 우선순위 메시지에 가까운 값만 쓴다 — brandTone(톤 키워드,
  // 예: "전문성/신뢰감/편안함")은 아예 소스에서 제외하고, keywordGroups도 참조하지
  // 않는다. keywordGroups.treatmentService/marketingGoal은 병원 자동 반영분과
  // 이전 자유 입력 분석 결과가 무조건 합집합으로 계속 쌓이는 구조라서
  // (mergeKeywordGroupData), 여기서 읽으면 지금 입력에 없는 값(예: "투명교정")이
  // 계속 섞여 나온다. 대신 이번에 실제로 채워진 단문 필드(requiredFacts/
  // designPurpose/treatment)만 사용한다.
  const hierarchyMessageItems = uniqueItems(formData.requiredFacts);
  const hierarchyPurposeItems = uniqueItems(formData.designPurpose);
  const hierarchyTreatmentItems = uniqueItems(formData.treatment);
  const hierarchyItems = uniqueItems(hierarchyMessageItems, hierarchyPurposeItems, hierarchyTreatmentItems).slice(0, 5);

  // "디자인 방향"은 시각적 정보(colorGuide/brandTone)만 다룬다. 목적/진료
  // 키워드가 아예 소스에 없긴 하지만, purposeItems/treatmentItems(둘 다
  // keywordGroups 포함) 값과 겹치는 항목은 방어적으로 한 번 더 제외해
  // "신규 환자 유입", "투명교정" 같은 목적·진료 키워드가 어떤 경로로도
  // 디자인 방향에 섞여 들어가지 않도록 한다.
  const designExclusionSet = new Set(
    [...purposeItems, ...treatmentItems].map((item) => item.trim().toLowerCase())
  );
  const designDirectionItems = uniqueItems(formData.colorGuide, brandToneItems).filter(
    (item) => !designExclusionSet.has(item.trim().toLowerCase())
  );
  const coreMessageText = truncate(formData.meetingNotes || formData.freeformRequest || formData.designPurpose, 120);
  const targetText = truncate(formData.targetProfile, 110);
  const hasAnyData = Boolean(
    cleanText(formData.hospitalName) ||
      treatmentItems.length ||
      purposeItems.length ||
      selectedKeywordItems.length ||
      requiredItems.length ||
      designDirectionItems.length ||
      cleanText(formData.meetingNotes) ||
      cleanText(formData.freeformRequest) ||
      cleanText(formData.targetProfile)
  );

  return (
    <aside className="pb-card pb-preview-panel">
      <div className="pb-concept-tabs" style={{ gridTemplateColumns: `repeat(${conceptCount}, 1fr)` }}>
        {Array.from({ length: conceptCount }, (_, index) => index + 1).map((number) => (
          <button key={number} type="button" className={`pb-concept-tab ${activeConcept === number ? 'active' : ''}`} onClick={() => setActiveConcept(number)}>
            CONCEPT {String(number).padStart(2, '0')}
          </button>
        ))}
      </div>
      <h3 className="pb-card-title">다음 단계에서 생성될 결과</h3>
      <p className="pb-preview-subtitle">
        {hasAnyData ? '입력된 정보를 바탕으로 정리될 항목입니다.' : '병원 정보 또는 추가 요청사항을 입력하면 자동으로 정리됩니다.'}
      </p>

      <div className="pb-preview-card-grid">
        <PreviewCard
          icon="M"
          label="핵심 메시지"
          text={coreMessageText}
          emptyMessage="미팅 내용이나 추가 요청사항이 아직 없습니다."
        />
        <PreviewCard icon="T" label="타깃/대상" text={targetText} emptyMessage="타깃 정보가 아직 입력되지 않았습니다." />
        <PreviewCard
          icon="+"
          label="핵심 치료"
          items={treatmentItems}
          emptyMessage="병원 정보에서 진료과목을 가져오면 표시됩니다."
        />
        <PreviewCard
          icon="G"
          label="목적"
          items={purposeItems}
          text={!purposeItems.length ? formData.designPurpose : ''}
          emptyMessage="마케팅 목적이 아직 입력되지 않았습니다."
        />
      </div>

      <div className="pb-preview-skeleton-block">
        <span className="pb-preview-skeleton-label">
          <span aria-hidden="true">T</span> 문구 위계
        </span>
        {hierarchyItems.length > 0 ? (
          <ol className="pb-preview-hierarchy-list">
            {hierarchyItems.map((item, index) => (
              <li key={`hierarchy-${index}-${item}`}>
                <span className="pb-preview-skeleton-index">{index + 1}</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p className="pb-preview-empty-text">AI 생성 전이라 확정 문구는 아직 없습니다. 키워드나 목적이 입력되면 후보 정보로 표시됩니다.</p>
            {[1, 2, 3].map((row) => (
              <div className="pb-preview-skeleton-row" key={row}>
                <span className="pb-preview-skeleton-index">{row}</span>
                <span className="pb-skeleton-line" />
              </div>
            ))}
          </>
        )}
      </div>

      <div className="pb-preview-card-grid pb-preview-card-grid-2">
        <PreviewCard
          icon="!"
          label="필수 문구"
          items={requiredItems}
          text={requiredItems.length ? '' : ''}
          emptyMessage="입력된 필수 문구가 아직 없습니다."
        />
        <PreviewCard
          icon="D"
          label="디자인 방향"
          items={designDirectionItems}
          emptyMessage="디자인 방향이 아직 충분히 정리되지 않았습니다."
        />
      </div>

      {prohibitedItems.length > 0 && (
        <div className="pb-preview-note-block">
          <span className="pb-preview-skeleton-label">사용 금지 표현</span>
          <div className="pb-preview-chip-list">
            {prohibitedItems.map((item) => (
              <span className="pb-preview-chip" key={`prohibited-${item}`}>
                {item}
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="pb-preview-footnote">입력된 병원 정보와 요청사항을 바탕으로 AI가 다음 단계에서 기획안을 정리합니다.</p>

      {generationError && <p className="field-error">{generationError}</p>}

      {hasAnyData && (
        <button
          type="button"
          className="pb-primary-cta pb-full-width pb-preview-generate-cta"
          onClick={onGenerate}
          disabled={isGenerateDisabled}
        >
          기획안 생성하기
        </button>
      )}
    </aside>
  );
}

export default AiPreviewPanel;
import { useEffect, useState } from 'react';
