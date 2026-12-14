import { getProductSizePreset } from '../data/productSizeGuide.js';
import { DEFAULT_PRINT_STATUS, PRINT_STATUS_PRINT_NEEDED } from './printStatus.js';

const buildDimension = (productTypeKey, label = '기본') => {
  const preset = getProductSizePreset(productTypeKey);
  if (!preset) return null;
  return { label, width: preset.width, height: preset.height, unit: preset.unit };
};

const formatDimension = (dimension) =>
  dimension ? `${dimension.width} × ${dimension.height} ${dimension.unit}` : '';

const withProductPreset = (productTypeKey, label = '기본') => {
  const preset = getProductSizePreset(productTypeKey);
  const dimension = buildDimension(productTypeKey, label);

  if (!preset || !dimension) {
    return {
      sizeMode: 'manual',
      dimensions: [],
      displaySize: ''
    };
  }

  return {
    sizeMode: 'auto',
    dimensions: [dimension],
    displaySize: formatDimension(dimension),
    productType: productTypeKey,
    publishMedium: preset.medium,
    productWidth: preset.width,
    productHeight: preset.height,
    productUnit: preset.unit,
    isPrintNeeded: preset.isPrint ? PRINT_STATUS_PRINT_NEEDED : DEFAULT_PRINT_STATUS
  };
};

const withVariants = (variants) => {
  const [firstVariant] = variants;
  return {
    ...firstVariant.preset,
    defaultOption: firstVariant.label,
    variants
  };
};

export const PROJECT_TYPE_GROUPS = [
  {
    label: '온라인 제작물',
    options: [
      '블로그 스킨',
      '네이버 플레이스 이미지',
      '네이버 플레이스 예약 이미지',
      '오시는 길',
      '진료시간 안내',
      '카드뉴스',
      '홈페이지 팝업',
      '인스타그램 임상 전·후',
      '채용공고',
      '온라인 배너',
      'DID',
      '진료일정',
      '랜딩페이지'
    ]
  },
  {
    label: '오프라인·원내 제작물',
    options: [
      '이벤트 시안',
      '개원 인사문',
      'X배너',
      '전단지',
      '임상 증례북',
      '상담자료',
      '안내 책자',
      '체어 모니터',
      '회전형 책자',
      'POP',
      '현수막',
      '리플렛',
      '쿠폰',
      '수가표'
    ]
  }
];

export const PROJECT_TYPE_PRESETS = {
  '블로그 스킨': withProductPreset('블로그 스킨'),
  '네이버 플레이스 이미지': withProductPreset('네이버 플레이스 이미지'),
  '네이버 플레이스 예약 이미지': withProductPreset('네이버 플레이스 예약 이미지'),
  '오시는 길': withProductPreset('오시는 길'),
  '진료시간 안내': withProductPreset('진료시간 안내'),
  '카드뉴스': withVariants([
    { label: '네이버형', preset: withProductPreset('카드뉴스 네이버형', '네이버형') },
    { label: '인스타그램형', preset: withProductPreset('카드뉴스 인스타그램형', '인스타그램형') }
  ]),
  '홈페이지 팝업': withProductPreset('홈페이지 팝업'),
  '인스타그램 임상 전·후': withProductPreset('인스타그램 임상 전·후'),
  '채용공고': withProductPreset('채용공고'),
  '온라인 배너': withProductPreset('온라인 배너'),
  DID: withVariants([
    { label: '가로형', preset: withProductPreset('홈페이지 의료진 약력 가로', '가로형') },
    { label: '세로형', preset: withProductPreset('홈페이지 의료진 약력 세로', '세로형') }
  ]),
  '진료일정': withVariants([
    { label: '팝업형', preset: withProductPreset('진료일정 팝업', '팝업형') },
    { label: 'A4형', preset: withProductPreset('진료일정 A4', 'A4형') },
    { label: '가로 DID', preset: withProductPreset('진료일정 가로 DID', '가로 DID') },
    { label: '세로 DID', preset: withProductPreset('진료일정 세로 DID', '세로 DID') }
  ]),
  '랜딩페이지': withProductPreset('랜딩페이지'),

  '이벤트 시안': withProductPreset('이벤트 시안'),
  '개원 인사문': withProductPreset('개원 인사문'),
  'X배너': withProductPreset('X배너'),
  '전단지': withProductPreset('전단지'),
  '임상 증례북': withProductPreset('임상 증례북'),
  '상담자료': withProductPreset('상담자료'),
  '안내 책자': withProductPreset('안내 책자'),
  '체어 모니터': withProductPreset('체어 모니터'),
  '회전형 책자': withProductPreset('회전형 책자'),
  POP: withProductPreset('POP'),
  '현수막': withProductPreset('현수막'),
  '리플렛': withProductPreset('리플렛'),
  '쿠폰': withProductPreset('쿠폰'),
  '수가표': withProductPreset('수가표')
};

export const getProjectTypePreset = (projectType, optionLabel = '') => {
  const preset = PROJECT_TYPE_PRESETS[projectType] || null;
  if (!preset?.variants) return preset;

  const selectedVariant =
    preset.variants.find((variant) => variant.label === optionLabel) ||
    preset.variants.find((variant) => variant.label === preset.defaultOption) ||
    preset.variants[0];

  return selectedVariant?.preset || null;
};

export const getProjectTypeOptions = (projectType) => PROJECT_TYPE_PRESETS[projectType]?.variants || [];

export const getProjectTypeOptionLabels = (projectType) =>
  getProjectTypeOptions(projectType).map((variant) => variant.label);

export const getDefaultProjectTypeOption = (projectType) => PROJECT_TYPE_PRESETS[projectType]?.defaultOption || '';

export const hasAutoSizePreset = (projectType, optionLabel = '') => {
  const preset = getProjectTypePreset(projectType, optionLabel);
  return Boolean(preset && preset.sizeMode === 'auto');
};

const PRODUCTION_FIELD_KEYS = ['productType', 'publishMedium', 'productWidth', 'productHeight', 'productUnit', 'isPrintNeeded'];

export const EMPTY_PRODUCTION_FIELDS = {
  productType: '',
  publishMedium: '',
  productWidth: '',
  productHeight: '',
  productUnit: 'mm',
  isPrintNeeded: DEFAULT_PRINT_STATUS
};

export const getProjectTypeProductionFields = (projectType, optionLabel = '') => {
  const preset = getProjectTypePreset(projectType, optionLabel);
  if (!preset || !preset.productType) return null;
  return PRODUCTION_FIELD_KEYS.reduce((fields, key) => {
    fields[key] = preset[key];
    return fields;
  }, {});
};

export const DEFAULT_CONCEPT_ASPECT_RATIO = '16 / 7.2';

const toPositiveNumber = (value) => {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? num : null;
};

export const resolveConceptAspectRatio = (dimensions) => {
  const primary = Array.isArray(dimensions) ? dimensions[0] : dimensions;
  const width = toPositiveNumber(primary?.width);
  const height = toPositiveNumber(primary?.height);
  if (!width || !height) return DEFAULT_CONCEPT_ASPECT_RATIO;
  return `${width} / ${height}`;
};
