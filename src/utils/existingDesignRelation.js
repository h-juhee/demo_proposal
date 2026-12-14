export const EXISTING_DESIGN_RELATION_OPTIONS = [
  '있음',
  '없음'
];

const OPTION_SET = new Set(EXISTING_DESIGN_RELATION_OPTIONS);

const normalizeText = (value) => String(value || '').replace(/\s+/g, '').toLowerCase();

const CLASSIFICATION_RULES = [
  {
    value: '있음',
    patterns: ['기존 디자인', '기존 작업물', '동일한 톤앤매너', '일부 요소 유지']
  },
  {
    value: '없음',
    patterns: ['신규 디자인', '새롭게 제작', '기존 작업물 참고하지 않음']
  }
];

export const normalizeExistingDesignRelation = (value) => (OPTION_SET.has(value) ? value : '');

export const classifyExistingDesignRelation = (text) => {
  const normalized = normalizeText(text);
  if (!normalized) return '';

  const matches = CLASSIFICATION_RULES.filter((rule) =>
    rule.patterns.some((pattern) => normalized.includes(normalizeText(pattern)))
  );

  return matches.length === 1 ? matches[0].value : '';
};
