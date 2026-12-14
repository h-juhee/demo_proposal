export const KEYWORD_GROUP_KEYS = ['brandTone', 'treatmentService', 'marketingGoal'];

export const KEYWORD_GROUP_DEFS = [
  { key: 'brandTone', label: '브랜드 톤', options: ['신뢰감', '프리미엄', '정직함', '편안함', '전문성'] },
  { key: 'treatmentService', label: '진료/서비스', options: ['교정', '임플란트', '투명교정', '원데이', '심미치료'] },
  {
    key: 'marketingGoal',
    label: '마케팅 목적',
    options: ['신환 유입', '상담 전환', '검색 유입', '지역 검색', '리뷰 관리', '브랜드', '차별화', '원장 전문성']
  }
];

export const BRAND_TONE_ALIAS_MAP = {
  신뢰: '신뢰감',
  신뢰감: '신뢰감',
  '신뢰할 수 있는': '신뢰감',

  전문: '전문성',
  전문적: '전문성',
  전문적인: '전문성',
  전문성: '전문성',

  고급: '프리미엄',
  고급스러운: '프리미엄',
  프리미엄: '프리미엄',
  호텔급: '프리미엄',

  정직: '정직함',
  정직한: '정직함',
  양심: '정직함',
  양심적인: '정직함',

  편안: '편안함',
  편안한: '편안함',
  따뜻한: '편안함',
  '따뜻한 톤': '편안함',
  따뜻함: '편안함'
};

export const createEmptyKeywordGroups = () =>
  KEYWORD_GROUP_KEYS.reduce((acc, key) => {
    acc[key] = { selected: [], custom: [] };
    return acc;
  }, {});

export const createEmptyCustomKeywordInputs = () =>
  KEYWORD_GROUP_KEYS.reduce((acc, key) => {
    acc[key] = '';
    return acc;
  }, {});

export const getAllGroupKeywords = (keywordGroups) => {
  const groups = keywordGroups || createEmptyKeywordGroups();
  return KEYWORD_GROUP_KEYS.flatMap((key) => [...(groups[key]?.selected || []), ...(groups[key]?.custom || [])]);
};

export const splitKeywords = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
