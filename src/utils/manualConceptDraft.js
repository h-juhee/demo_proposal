import { MAX_CONCEPT_COUNT } from './normalizeProposal.js';
import { normalizeAdditionalCopyItems } from './additionalCopyItems.js';

// "확정 문구 직접 입력" 모드 전용 draft 필드. CONCEPT 카드/우측 편집 패널이
// 실제로 쓰는 필드명(copyHierarchyMain 등)과 다른 이름을 쓰는
// 이유는 이 draft가 화면 표시용 짧은 이름일 뿐이고, buildManualConceptPlanItems/
// mergeManualDraftIntoConcept가 실제 concept 필드로 변환하는 지점을 한 곳으로
// 모아두기 위함이다 — 필드 매핑이 여러 곳에 흩어지지 않는다.
export const MANUAL_CONCEPT_FIELDS = [
  'mainCopy',
  'subCopy1',
  'subCopy2',
  'requiredCopy',
  'target',
  'copyIntent',
  'designIntent',
  'additionalCopyItems',
  'preservedLines'
];

// 직접 입력 필드는 사용자가 전달한 원문을 자르지 않는다.
export const MANUAL_CONCEPT_FIELD_LIMITS = {};

export const createEmptyManualConceptDraft = () => ({
  mainCopy: '',
  subCopy1: '',
  subCopy2: '',
  requiredCopy: '',
  target: '',
  copyIntent: '',
  designIntent: '',
  additionalCopyItems: [],
  preservedLines: ''
});

// 이전 버전의 저장 데이터에 남아 있는 콘셉트 title/subtitle 계열은 복원하지
// 않는다. 나머지 필드는 그대로 유지해 레거시 세션도 오류 없이 열리게 한다.
export const discardLegacyConceptTextFields = (concept) => {
  if (!concept || typeof concept !== 'object') return concept;
  const { title, titleBold, subtitle, subtitleBold, ...rest } = concept;
  return rest;
};

export const discardLegacyProposalConceptTextFields = (proposal) => {
  if (!proposal || typeof proposal !== 'object') return proposal;
  const concepts = Array.isArray(proposal.concepts)
    ? proposal.concepts.map(discardLegacyConceptTextFields)
    : proposal.concepts;
  const summaryRows = Array.isArray(proposal.summaryRows)
    ? proposal.summaryRows.map((row) => {
        const concept = concepts?.find((item) => item.number === row.number);
        return { ...row, keyCopy: concept?.copyHierarchyMain || concept?.mainCopy || '' };
      })
    : proposal.summaryRows;
  return { ...proposal, concepts, summaryRows };
};

export const discardLegacyManualDraftTextFields = (drafts) =>
  drafts && typeof drafts === 'object' ? Object.fromEntries(
    Object.entries(drafts || {}).map(([number, draft]) => {
      const { title, subtitle, ...rest } = draft || {};
      return [number, rest];
    })
  ) : null;

const isNonEmpty = (value) => Boolean(String(value ?? '').trim());

// 콘셉트 편집 패널(EditPanel.jsx)의 targets 처리 방식과 동일하게 줄바꿈/쉼표
// 기준으로 분리한다 — 타깃 데이터 구조(배열) 자체는 바꾸지 않는다.
const splitTargetLines = (value) =>
  String(value || '')
    .split(/[\n,]/)
    .map((line) => line.trim())
    .filter(Boolean);

// 직접 입력 모드에 처음 들어올 때 한 번만 호출된다(App.jsx가 draft가 아직
// 없을 때만 호출) — 이미 생성된 기획안이 있으면 그 값을 그대로 초기값으로
// 보여주고, 없으면 빈 draft로 시작한다.
export const buildInitialManualConceptDrafts = (proposal, count = MAX_CONCEPT_COUNT) => {
  const concepts = Array.isArray(proposal?.concepts) ? proposal.concepts : [];
  const conceptCount = count;
  const drafts = {};

  for (let index = 0; index < conceptCount; index += 1) {
    const number = index + 1;
    const concept = concepts[index];
    drafts[number] = concept
      ? {
          mainCopy: concept.copyHierarchyMain ?? concept.mainCopy ?? '',
          subCopy1: concept.copyHierarchySub1 ?? concept.subCopy1 ?? '',
          subCopy2: concept.copyHierarchySub2 ?? concept.subCopy2 ?? '',
          requiredCopy: concept.requiredCopy ?? '',
          target: (concept.targets || []).join('\n'),
          copyIntent: concept.copyIntent ?? '',
          designIntent: concept.designIntent ?? '',
          additionalCopyItems: normalizeAdditionalCopyItems(concept.additionalCopyItems, `concept-${number}-additional`),
          preservedLines: concept.preservedLines ?? ''
        }
      : createEmptyManualConceptDraft();
  }

  return drafts;
};

// 아직 생성된 기획안이 없을 때 draft를 normalizeProposal(plan, formData)에
// 바로 넘길 수 있는 plan.concepts 배열로 변환한다. normalizeConcepts의
// explicit 분기(plan.concepts가 있을 때의 경로)를 그대로 타므로, AI가 생성한
// 콘셉트와 동일한 필드/기본값 규칙(빈 값 폴백, bold 기본값 등)이 적용된다 —
// 이 함수는 텍스트를 요약·재작성하지 않고 필드 이름만 옮긴다.
export const buildManualConceptPlanItems = (drafts, count = MAX_CONCEPT_COUNT) => {
  const items = [];
  for (let index = 0; index < count; index += 1) {
    const number = index + 1;
    const draft = drafts?.[number] || createEmptyManualConceptDraft();
    items.push({
      number,
      targets: splitTargetLines(draft.target),
      copyIntent: draft.copyIntent || '',
      designIntent: draft.designIntent || '',
      copyHierarchyMain: draft.mainCopy || '',
      copyHierarchySub1: draft.subCopy1 || '',
      copyHierarchySub2: draft.subCopy2 || '',
      requiredCopy: draft.requiredCopy || '',
      additionalCopyItems: normalizeAdditionalCopyItems(draft.additionalCopyItems, `concept-${number}-additional`),
      preservedLines: draft.preservedLines || ''
    });
  }
  return items;
};

// 이미 존재하는 concept(이전 AI 생성 결과 또는 이전 직접 입력)의 텍스트
// 필드만 draft 값으로 덮어쓴다. copyHierarchy*Bold,
// imageUrl, backgroundColor, designCore, biCompliant 등 텍스트가 아닌 필드는
// 절대 건드리지 않는다 — 문구를 수정했다고 기존 bold 상태가 초기화되면 안
// 된다는 요구사항 때문이다. draft 필드가 비어 있으면(공백만 입력해도 빈
// 것으로 간주) 해당 필드의 기존 값을 그대로 유지한다.
export const mergeManualDraftIntoConcept = (concept, draft) => {
  const sanitizedConcept = discardLegacyConceptTextFields(concept);
  if (!draft) return sanitizedConcept;
  const next = { ...sanitizedConcept };

  if (isNonEmpty(draft.mainCopy)) next.copyHierarchyMain = draft.mainCopy;
  if (isNonEmpty(draft.subCopy1)) next.copyHierarchySub1 = draft.subCopy1;
  if (isNonEmpty(draft.subCopy2)) next.copyHierarchySub2 = draft.subCopy2;
  if (isNonEmpty(draft.requiredCopy)) next.requiredCopy = draft.requiredCopy;
  if (isNonEmpty(draft.copyIntent)) next.copyIntent = draft.copyIntent;
  if (isNonEmpty(draft.designIntent)) next.designIntent = draft.designIntent;
  if (isNonEmpty(draft.preservedLines)) next.preservedLines = draft.preservedLines;
  if (isNonEmpty(draft.target)) next.targets = splitTargetLines(draft.target);
  if (Array.isArray(draft.additionalCopyItems)) next.additionalCopyItems = normalizeAdditionalCopyItems(draft.additionalCopyItems, `concept-${concept?.number || 1}-additional`);

  return next;
};

// Result-view edits live in proposal.concepts. Regeneration must copy every
// value, including an intentional empty string, instead of applying the
// non-empty-only merge policy used by the input form.
export const replaceConceptWithManualDraft = (concept, draft) => {
  const sanitizedConcept = discardLegacyConceptTextFields(concept);
  if (!draft) return sanitizedConcept;
  const mainCopy = draft.mainCopy ?? '';
  const subCopy1 = draft.subCopy1 ?? '';
  const subCopy2 = draft.subCopy2 ?? '';
  return {
    ...sanitizedConcept,
    copyHierarchyMain: mainCopy,
    copyHierarchySub1: subCopy1,
    copyHierarchySub2: subCopy2,
    // Keep compatibility fields aligned for older consumers, while canonical
    // copyHierarchy* fields remain the source read by new code.
    mainCopy,
    subCopy1,
    subCopy2,
    requiredCopy: draft.requiredCopy ?? '',
    copyIntent: draft.copyIntent ?? '',
    designIntent: draft.designIntent ?? '',
    preservedLines: draft.preservedLines ?? '',
    additionalCopyItems: normalizeAdditionalCopyItems(draft.additionalCopyItems, `concept-${concept?.number || 1}-additional`),
    targets: splitTargetLines(draft.target ?? '')
  };
};

export const replaceConceptsWithManualDrafts = (concepts, drafts) =>
  (Array.isArray(concepts) ? concepts : []).map((concept, index) =>
    replaceConceptWithManualDraft(concept, drafts?.[index + 1])
  );

// Result-view manual regeneration is a local commit. Keeping the mode guard in
// this pure boundary prevents the AI regeneration path from sharing this logic.
export const commitManualRegenerationDrafts = (proposal, drafts) => {
  if (!proposal || proposal.generationMode !== 'manual') return proposal;
  return {
    ...proposal,
    concepts: replaceConceptsWithManualDrafts(proposal.concepts, drafts)
  };
};

export const hasManualDraftContent = (drafts) =>
  Object.values(drafts || {}).some((draft) => MANUAL_CONCEPT_FIELDS.some((field) =>
    field === 'additionalCopyItems' ? normalizeAdditionalCopyItems(draft?.[field]).length > 0 : isNonEmpty(draft?.[field])
  ));

// AI가 기획안 전체를 새로 생성하더라도, 확정된 CONCEPT 문구(manualConceptDrafts)는
// 그 결과보다 항상 우선해야 한다는 요구사항을 위한 헬퍼. concept.number 기준으로
// mergeManualDraftIntoConcept를 재사용해 concepts 배열 전체에 적용한다 — 병합
// 로직을 중복 작성하지 않고, 두 호출 지점(직접 반영/AI 생성 후 최종 병합)이 항상
// 같은 규칙을 쓰게 한다.
export const mergeManualDraftsIntoConcepts = (concepts, drafts) =>
  (Array.isArray(concepts) ? concepts : []).map((concept, index) => mergeManualDraftIntoConcept(concept, drafts?.[index + 1]));

// 로그/디버깅용으로만 쓰는 개수 집계 — 원문은 절대 포함하지 않고, 실제로 값이
// 병합된 concept 개수와 필드 개수만 센다.
export const countManualDraftMerges = (concepts, drafts) => {
  let mergedConceptCount = 0;
  let mergedFieldCount = 0;

  (Array.isArray(concepts) ? concepts : []).forEach((concept, index) => {
    const draft = drafts?.[index + 1];
    if (!draft) return;
    const fieldCount = MANUAL_CONCEPT_FIELDS.filter((field) => field === 'additionalCopyItems'
      ? normalizeAdditionalCopyItems(draft[field]).length > 0
      : isNonEmpty(draft[field])).length;
    if (fieldCount > 0) {
      mergedConceptCount += 1;
      mergedFieldCount += fieldCount;
    }
  });

  return { mergedConceptCount, mergedFieldCount };
};

export const buildLockedManualConcepts = (drafts) => {
  const locked = [];

  Object.entries(drafts || {}).forEach(([numberKey, draft]) => {
    const number = Number(numberKey);
    if (!Number.isFinite(number) || !draft) return;

    const item = { number };
    if (isNonEmpty(draft.mainCopy)) item.copyHierarchyMain = draft.mainCopy;
    if (isNonEmpty(draft.subCopy1)) item.copyHierarchySub1 = draft.subCopy1;
    if (isNonEmpty(draft.subCopy2)) item.copyHierarchySub2 = draft.subCopy2;
    if (isNonEmpty(draft.requiredCopy)) item.requiredCopy = draft.requiredCopy;
    if (isNonEmpty(draft.copyIntent)) item.copyIntent = draft.copyIntent;
    if (isNonEmpty(draft.designIntent)) item.designIntent = draft.designIntent;
    if (isNonEmpty(draft.target)) item.targets = splitTargetLines(draft.target);
    const additionalCopyItems = normalizeAdditionalCopyItems(draft.additionalCopyItems, `concept-${number}-additional`);
    if (additionalCopyItems.length) item.additionalCopyItems = additionalCopyItems;

    if (Object.keys(item).length > 1) locked.push(item);
  });

  return locked.sort((a, b) => a.number - b.number);
};

// parseManualConceptPaste가 뽑아낸 globalGuide(전체 디자인 톤/색상 가이드/
// 사용 금지 표현)를 formData의 해당 필드로 옮긴다. 기존 값을 조용히 지우지
// 않기 위해 항상 "추가"만 한다 — 필드가 비어 있으면 그대로 채우고, 이미
// 값이 있으면(예: prohibitedPhrases의 기본 금지어 목록) 줄바꿈/쉼표로
// 구분해 뒤에 이어 붙이되 이미 동일한 텍스트가 포함돼 있으면 중복 추가하지
// 않는다. 반환값은 formData에 바로 merge할 수 있는 patch 객체이고, 반영된
// 필드가 하나도 없으면 빈 객체를 돌려준다.
const appendGuideValue = (existingValue, additionValue, separator) => {
  const existing = String(existingValue || '').trim();
  const addition = String(additionValue || '').trim();
  if (!addition) return existing;
  if (!existing) return addition;
  if (existing.includes(addition)) return existing;
  return `${existing}${separator}${addition}`;
};

export const buildGlobalGuideFormDataPatch = (formData, globalGuide) => {
  const guide = globalGuide || {};
  const patch = {};

  if (isNonEmpty(guide.designTone)) {
    patch.brandTone = appendGuideValue(formData?.brandTone, guide.designTone, ', ');
  }
  if (isNonEmpty(guide.colorGuide)) {
    patch.colorGuide = appendGuideValue(formData?.colorGuide, guide.colorGuide, '\n');
  }
  if (isNonEmpty(guide.forbiddenExpressions)) {
    patch.prohibitedPhrases = appendGuideValue(formData?.prohibitedPhrases, guide.forbiddenExpressions, '\n');
  }

  return patch;
};
