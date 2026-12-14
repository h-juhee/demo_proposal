export const COPY_PRIORITY_OPTIONS = [
  { value: 'ai', label: 'AI 추천' },
  { value: 'medicalStaff', label: '의료진 전문성' },
  { value: 'treatment', label: '핵심 진료' },
  { value: 'patientExperience', label: '환자 경험' },
  { value: 'facility', label: '시설·인테리어' },
  { value: 'eventBenefit', label: '이벤트·혜택' }
];

export const COPY_PRIORITY_VALUES = new Set(COPY_PRIORITY_OPTIONS.map((option) => option.value));

// Default 의료광고 금지 표현 — set as InputForm's actual formData.prohibitedPhrases
// value (not a placeholder) so every generation is protected by default even if
// the user never touches this field. See App.jsx's createEmptyForm.
export const DEFAULT_PROHIBITED_PHRASES = [
  '최고',
  '최초',
  '유일',
  '국내 유일',
  '지역 유일',
  '1위',
  '압도적',
  '완벽',
  '완치',
  '100%',
  '반드시',
  '무조건',
  '확실한 효과',
  '부작용 없음',
  '통증 없음',
  '재발 없음',
  '실패 없음',
  '한 번에 치료',
  '즉시 치료',
  '즉시 효과',
  '누구나 효과',
  '보장된 결과',
  '평생 보장',
  '타 병원보다 우수',
  '가장 잘하는',
  '최고의 의료진',
  '명의',
  '신의 손'
];

const MAX_ITEMS = 12;
const MAX_TEXT_LENGTH = 160;

const PROHIBITED_MAX_ITEMS = 60;

const stripMarkup = (value) =>
  String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*/g, '')
    .replace(/__/g, '')
    .trim();

const dedupe = (items) => Array.from(new Set(items.map(stripMarkup).filter(Boolean)));

const splitLinesAndSemicolons = (value) =>
  dedupe(String(value || '').split(/[\n;；]+/)).slice(0, MAX_ITEMS);

const splitProhibited = (value) =>
  dedupe(String(value || '').split(/[\n,，;；]+/)).slice(0, PROHIBITED_MAX_ITEMS);

const truncateItems = (items, maxItems = MAX_ITEMS) =>
  (Array.isArray(items) ? items : [])
    .map((item) => stripMarkup(item).slice(0, MAX_TEXT_LENGTH))
    .filter(Boolean)
    .slice(0, maxItems);

export const normalizeCopyConstraints = (source = {}) => {
  const priority = COPY_PRIORITY_VALUES.has(source.copyPriority)
    ? source.copyPriority
    : COPY_PRIORITY_VALUES.has(source.priority)
      ? source.priority
      : 'ai';

  return {
    priority,
    requiredFacts: truncateItems(
      Array.isArray(source.requiredFacts) ? source.requiredFacts : splitLinesAndSemicolons(source.requiredFacts)
    ),
    requiredNotices: truncateItems(
      Array.isArray(source.requiredNotices) ? source.requiredNotices : splitLinesAndSemicolons(source.requiredNotices)
    ),
    prohibitedPhrases: truncateItems(
      Array.isArray(source.prohibitedPhrases) ? source.prohibitedPhrases : splitProhibited(source.prohibitedPhrases),
      PROHIBITED_MAX_ITEMS
    )
  };
};

const normalizeForCompare = (value) => stripMarkup(value).replace(/\s+/g, ' ').toLowerCase();

const includesText = (haystack, needle) => {
  const normalizedHaystack = normalizeForCompare(haystack);
  const normalizedNeedle = normalizeForCompare(needle);
  return Boolean(normalizedNeedle && normalizedHaystack.includes(normalizedNeedle));
};

const collectGeneratedCopyText = (copyHierarchy = {}) => [
  copyHierarchy.mainCopy?.text || '',
  copyHierarchy.subCopy?.text || '',
  ...(copyHierarchy.supportingCopy || []).map((item) => item?.text || ''),
  ...(copyHierarchy.requiredNotices || []).map((item) => item?.text || '')
];

export const validateCopyHierarchy = (copyHierarchy = {}, copyConstraints = {}) => {
  const constraints = normalizeCopyConstraints(copyConstraints);
  const generatedTexts = collectGeneratedCopyText(copyHierarchy);
  const copyOnlyTexts = generatedTexts.slice(0, 2 + (copyHierarchy.supportingCopy || []).length);
  const joinedCopy = copyOnlyTexts.join('\n');
  const joinedAll = generatedTexts.join('\n');
  const emphasisKeywords = Array.isArray(copyHierarchy.emphasisKeywords) ? copyHierarchy.emphasisKeywords : [];
  const mainText = copyHierarchy.mainCopy?.text || '';
  const subText = copyHierarchy.subCopy?.text || '';

  const missingRequiredFacts = constraints.requiredFacts.filter((item) => !includesText(joinedCopy, item));
  const missingRequiredNotices = constraints.requiredNotices.filter(
    (item) => !(copyHierarchy.requiredNotices || []).some((notice) => includesText(notice?.text || '', item))
  );
  const foundProhibitedPhrases = constraints.prohibitedPhrases.filter((item) => includesText(joinedAll, item));
  const invalidEmphasisKeywords = emphasisKeywords.filter((item) => !includesText(joinedCopy, item));
  const hasEmptyMainCopy = !stripMarkup(mainText);
  const hasDuplicateMainSub = Boolean(stripMarkup(mainText) && normalizeForCompare(mainText) === normalizeForCompare(subText));

  return {
    valid:
      missingRequiredFacts.length === 0 &&
      missingRequiredNotices.length === 0 &&
      foundProhibitedPhrases.length === 0 &&
      invalidEmphasisKeywords.length === 0 &&
      !hasEmptyMainCopy &&
      !hasDuplicateMainSub,
    missingRequiredFacts,
    missingRequiredNotices,
    foundProhibitedPhrases,
    invalidEmphasisKeywords,
    hasEmptyMainCopy,
    hasDuplicateMainSub
  };
};
