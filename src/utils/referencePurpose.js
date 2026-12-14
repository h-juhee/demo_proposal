
export const REFERENCE_PURPOSE_OPTIONS = [
  { value: 'exactMatch', label: '최대한 동일하게 제작' },
  { value: 'layoutOnly', label: '레이아웃만 참고' },
  { value: 'colorOnly', label: '컬러만 참고' },
  { value: 'moodOnly', label: '분위기·무드 참고' },
  { value: 'looseReference', label: '단순 참고용' }
];

const REFERENCE_PURPOSE_LABEL_MAP = REFERENCE_PURPOSE_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});

export const getReferencePurposeLabel = (value) => REFERENCE_PURPOSE_LABEL_MAP[value] || '';
