export const PRINT_STATUS_ONLINE_ONLY = 'onlineOnly';
export const PRINT_STATUS_PRINT_NEEDED = 'printNeeded';
export const PRINT_STATUS_ONLINE_AND_PRINT = 'onlineAndPrint';

export const PRINT_STATUS_OPTIONS = [
  { value: PRINT_STATUS_ONLINE_ONLY, label: '온라인' },
  { value: PRINT_STATUS_PRINT_NEEDED, label: '인쇄물' },
  { value: PRINT_STATUS_ONLINE_AND_PRINT, label: '모두 사용' }
];

export const PRINT_STATUS_VALUES = new Set(PRINT_STATUS_OPTIONS.map((option) => option.value));

export const DEFAULT_PRINT_STATUS = PRINT_STATUS_ONLINE_ONLY;

const PRINT_STATUS_LABEL_MAP = PRINT_STATUS_OPTIONS.reduce((acc, option) => {
  acc[option.value] = option.label;
  return acc;
}, {});

export const normalizePrintStatus = (value) => {
  if (PRINT_STATUS_VALUES.has(value)) return value;
  if (value === true) return PRINT_STATUS_PRINT_NEEDED;
  if (value === '온라인 전용') return PRINT_STATUS_ONLINE_ONLY;
  return DEFAULT_PRINT_STATUS;
};

export const getPrintStatusLabel = (value) => PRINT_STATUS_LABEL_MAP[normalizePrintStatus(value)];

export const isPrintConsiderationNeeded = (value) => {
  const status = normalizePrintStatus(value);
  return status === PRINT_STATUS_PRINT_NEEDED || status === PRINT_STATUS_ONLINE_AND_PRINT;
};
