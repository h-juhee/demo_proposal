import { DEFAULT_PROHIBITED_PHRASES } from './copyConstraints.js';

export const COMMON_MEDICAL_AD_STANDARD_LABEL = '의료광고법 공통 기준 적용';

const EMPTY_DISPLAY_VALUES = new Set(['', '-', '없음', '내용 없음', '해당 없음']);

const cleanText = (value) =>
  String(value || '')
    .replace(/<[^>]*>/g, '')
    .replace(/\*\*|__/g, '')
    .replace(/^\s*[-*•·]+\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();

const normalizeText = (value) => cleanText(value).toLocaleLowerCase('ko-KR');
const commonPhraseSet = new Set(DEFAULT_PROHIBITED_PHRASES.map(normalizeText).filter(Boolean));
const commonLabelKey = normalizeText(COMMON_MEDICAL_AD_STANDARD_LABEL);

const toItems = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') return value.split(/[\n,，;；]+/);
  return [];
};

// Display-only grouping. The source array remains untouched so validation,
// editing, API payloads and saved proposal data continue to carry every rule.
export const groupProhibitedForDisplay = (value) => {
  let hasCommonStandard = false;
  const seenAdditional = new Set();
  const additionalItems = [];

  toItems(value).forEach((rawItem) => {
    const item = cleanText(rawItem);
    const key = normalizeText(item);
    if (EMPTY_DISPLAY_VALUES.has(key)) return;

    if (key === commonLabelKey || commonPhraseSet.has(key)) {
      hasCommonStandard = true;
      return;
    }

    if (seenAdditional.has(key)) return;
    seenAdditional.add(key);
    additionalItems.push(item);
  });

  return { hasCommonStandard, additionalItems };
};
