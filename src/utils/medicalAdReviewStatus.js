export const MEDICAL_AD_REVIEW_STATUS_OPTIONS = ['필요', '불필요', '확인 필요'];

const OPTION_SET = new Set(MEDICAL_AD_REVIEW_STATUS_OPTIONS);

const normalizeText = (value) => String(value || '').replace(/\s+/g, '').toLowerCase();

const CLASSIFICATION_RULES = [
  {
    value: '필요',
    patterns: ['의료광고 검수가 필요합니다', '의료광고 검수를 받아야 합니다', '법적 검토 후 사용해야 합니다']
  },
  {
    value: '불필요',
    patterns: ['의료광고 심의 대상이 아닙니다', '별도 검수는 필요하지 않습니다']
  },
  {
    value: '확인 필요',
    patterns: ['심의 여부를 확인해야 합니다', '의료광고 검수 대상인지 확인이 필요합니다']
  }
];

export const normalizeMedicalAdReviewStatus = (value) => (OPTION_SET.has(value) ? value : '');

export const classifyMedicalAdReviewStatus = (text) => {
  const normalized = normalizeText(text);
  if (!normalized) return '';

  const matches = CLASSIFICATION_RULES.filter((rule) =>
    rule.patterns.some((pattern) => normalized.includes(normalizeText(pattern)))
  );

  return matches.length === 1 ? matches[0].value : '';
};
