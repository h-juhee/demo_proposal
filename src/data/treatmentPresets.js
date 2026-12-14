import { TREATMENT_ALIAS_LOOKUP, normalizeTreatmentKey } from './treatmentAliases.js';
import { CATEGORY_DEFAULTS } from './treatmentCategories.js';

export const TREATMENT_SERVICE_ATTRIBUTES = {
  원데이: {
    id: 'oneDay',
    label: '원데이',
    role: 'serviceAttribute',
    caution: '병원 입력값에서 실제 가능 여부가 확인되지 않으면 당일 치료, 당일 제작, 당일 완료를 단정하지 않는다.'
  }
};

export const TREATMENT_CATEGORY_MAP = {
  교정: 'orthodontics',
  치아교정: 'orthodontics',
  일반교정: 'orthodontics',
  투명교정: 'orthodontics',
  부분교정: 'orthodontics',
  임플란트: 'implant',
  심미치료: 'aesthetic'
};

export const TREATMENT_PRESETS = {
  교정: {
    id: 'orthodontics',
    label: '교정',
    category: 'orthodontics',
    parentTreatment: null,
    mainCopyCandidates: ['나에게 맞는 교정 계획을 먼저 만납니다', '교정은 시작보다 계획이 중요합니다', '치열 고민, 정밀한 상담에서 시작하세요'],
    subCopyCandidates: [
      '치아 상태와 생활 패턴을 고려해 치료 방향을 안내합니다.',
      '상담부터 관리까지 이해하기 쉬운 교정 과정을 제안합니다.',
      '심미성과 기능을 함께 고려한 교정 상담을 진행합니다.'
    ],
    conceptDirections: ['진단 중심의 신뢰 콘셉트', '치료 과정 안내 콘셉트', '생활 변화 공감 콘셉트'],
    requiredFactKeys: ['교정 장치 종류', '교정 담당 의료진 정보', '분납 또는 비용 안내 가능 여부']
  },
  투명교정: {
    id: 'clearAligner',
    label: '투명교정',
    category: 'orthodontics',
    parentTreatment: '교정',
    targetAudience: ['교정 장치 노출이 부담스러운 환자', '직장인이나 성인 교정 관심자', '일상생활과 심미성을 함께 고려하는 환자'],
    differentiationPoints: ['심미 부담을 낮춘 교정 상담 메시지', '생활 패턴에 맞춘 장치 선택 안내', '적용 가능 여부를 먼저 확인하는 접근'],
    contentStrategy: [
      '투명교정의 장점보다 적용 가능 여부 확인을 먼저 안내한다',
      '착용 시간과 관리의 중요성을 쉽게 설명한다',
      '성인 교정 관심자의 일상 고민에 맞춘 메시지를 구성한다'
    ],
    visualDirection: ['밝고 깨끗한 인물 중심 이미지', '일상 속 자연스러운 미소와 상담 장면 사용', '장치 노출 부담을 낮추는 심플한 레이아웃'],
    toneAndManner: ['세련됨', '편안함', '명확함', '신뢰감'],
    strategyPrinciples: [
      '투명함을 과장하지 않고 생활 편의 관점으로 설명한다',
      '적용 가능 여부는 진단 후 판단한다는 점을 유지한다',
      '관리와 착용 협조의 중요성을 함께 전달한다'
    ],
    goals: ['투명교정 상담 문의 유도', '성인 교정 관심자의 진입 장벽 완화', '진단 후 장치 선택 필요성 인식 형성'],
    brandConcept: '일상과 조화를 고려한 투명교정 상담',
    mainCopyCandidates: ['티 나지 않는 교정이 궁금하다면', '내 일상에 맞는 교정 방법을 상담하세요', '투명교정, 가능 여부부터 정확히 확인하세요'],
    subCopyCandidates: [
      '치아 상태와 생활 패턴을 고려해 교정 방법을 안내합니다.',
      '심미성과 관리 가능성을 함께 살펴봅니다.',
      '진단을 통해 나에게 맞는 교정 방향을 상담합니다.'
    ],
    conceptDirections: ['성인 일상 공감 콘셉트', '심미 부담 완화 콘셉트', '진단 기반 선택 콘셉트'],
    prohibitedClaims: ['아무도 모르는 교정', '전혀 티 나지 않음', '통증 없는 교정', '빠른 교정 보장', '착용만 하면 완성'],
    requiredFactKeys: ['사용 가능한 투명교정 브랜드', '구강 스캐너 보유 여부', '적용 가능한 케이스 범위', '착용 관리 안내 자료 보유 여부']
  },
  임플란트: {
    id: 'implant',
    label: '임플란트',
    category: 'implant',
    parentTreatment: null,
    mainCopyCandidates: ['임플란트, 먼저 정확히 살펴보는 것이 중요합니다', '내 구강 상태에 맞춘 임플란트 상담', '치료 전 계획부터 충분히 설명합니다'],
    subCopyCandidates: [
      '진단부터 관리까지 단계별로 안내합니다.',
      '환자의 상태를 고려해 치료 방향을 상담합니다.',
      '치료 과정과 주의사항을 이해하기 쉽게 설명합니다.'
    ],
    conceptDirections: ['진단 우선 콘셉트', '보호자 안심 콘셉트', '치료 과정 설명 콘셉트'],
    requiredFactKeys: ['임플란트 시스템 또는 재료 정보', 'CT 등 진단 장비 보유 여부', '사후 관리 프로그램']
  },
  심미치료: {
    id: 'estheticDental',
    label: '심미치료',
    category: 'aesthetic',
    parentTreatment: null,
    mainCopyCandidates: ['자연스러운 미소를 위한 심미 상담', '치아의 색과 형태, 조화롭게 살펴보세요', '내 인상에 맞는 심미치료 상담'],
    subCopyCandidates: [
      '치아 상태와 원하는 이미지를 함께 고려합니다.',
      '과하지 않은 자연스러운 변화를 상담합니다.',
      '진단을 통해 적합한 심미 치료 방향을 안내합니다.'
    ],
    conceptDirections: ['자연스러운 미소 콘셉트', '이미지 조화 콘셉트', '상담 중심 심미 콘셉트'],
    requiredFactKeys: ['제공 가능한 세부 심미 치료', '미백 가능 여부', '라미네이트 가능 여부', '사용 재료 또는 브랜드']
  }
};

export { CATEGORY_DEFAULTS, TREATMENT_ALIAS_LOOKUP, normalizeTreatmentKey };

const ARRAY_MERGE_FIELDS = [
  'targetAudience',
  'differentiationPoints',
  'contentStrategy',
  'visualDirection',
  'toneAndManner',
  'strategyPrinciples',
  'goals',
  'conceptDirections',
  'prohibitedClaims',
  'requiredFactKeys'
];

const PRESET_LOOKUP = Object.values(TREATMENT_PRESETS).reduce((lookup, preset) => {
  lookup[normalizeTreatmentKey(preset.label)] = preset.label;
  return lookup;
}, {});

const MODIFIER_LOOKUP = Object.values(TREATMENT_SERVICE_ATTRIBUTES).reduce((lookup, modifier) => {
  lookup[normalizeTreatmentKey(modifier.label)] = modifier.label;
  return lookup;
}, {});

const CATEGORY_LOOKUP = Object.entries(TREATMENT_CATEGORY_MAP).reduce((lookup, [treatment, categoryId]) => {
  lookup[normalizeTreatmentKey(treatment)] = categoryId;
  return lookup;
}, {});

const toInputList = (values) => (Array.isArray(values) ? values : [values]);

// AI/사용자 입력이 "충치 치료를 중심으로 보여주세요"처럼 진료명 뒤에 요청
// 문구를 그대로 붙여 전달하는 경우, 쉼표 분리만으로는 그 문구가 그대로 하나의
// 조각에 남는다. 알려진 연결어/종결 표현을 만나면 그 지점에서 잘라낸다.
const TREATMENT_TAIL_MARKERS = [
  '중심으로', '위주로', '중점으로', '중심의', '위주의',
  '강조하고', '강조해', '보여주세요', '보여주시',
  '표시해주세요', '표시해주시', '구성해주세요', '구성해주시',
  '해주세요', '해 주세요', '해주시', '해 주시',
  '부탁드립니다', '바랍니다', '하고 싶습니다', '하고싶습니다'
];

const TREATMENT_TRAILING_PARTICLES = ['으로', '로', '을', '를', '이', '가', '은', '는', '과', '와', '도', '만', '의'];

const stripTreatmentTrailingParticle = (value) => {
  for (const particle of TREATMENT_TRAILING_PARTICLES) {
    if (value.length > particle.length && value.endsWith(particle)) {
      return value.slice(0, -particle.length).trim();
    }
  }
  return value;
};

const stripTreatmentTail = (value) => {
  let earliestIndex = -1;
  TREATMENT_TAIL_MARKERS.forEach((marker) => {
    const idx = value.indexOf(marker);
    if (idx !== -1 && (earliestIndex === -1 || idx < earliestIndex)) earliestIndex = idx;
  });
  const cut = earliestIndex === -1 ? value : value.slice(0, earliestIndex);
  return stripTreatmentTrailingParticle(cut.trim());
};

// 진료명이 아니라 문장 조각인 경우(길이가 비정상적으로 길거나 흔한 문장
// 종결/수식 패턴을 포함) unknown 목록으로도 남기지 않고 완전히 버린다.
const TREATMENT_FRAGMENT_MAX_LENGTH = 16;
const TREATMENT_SENTENCE_FRAGMENT_PATTERN =
  /(습니다|합니다|입니다|싶습니다|해주세요|해 주세요|이라는|라는 점|하고 싶|것 같|같습니다|편한|이나요|일까요|해준다는|해 준다는)/;

const isLikelyTreatmentSentenceFragment = (value) =>
  value.length > TREATMENT_FRAGMENT_MAX_LENGTH || TREATMENT_SENTENCE_FRAGMENT_PATTERN.test(value);

const splitTreatmentValue = (value) =>
  String(value || '')
    .split(/[\n,、，;；/]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map(stripTreatmentTail)
    .filter((item) => item && !isLikelyTreatmentSentenceFragment(item));

const pushUnique = (list, value) => {
  if (value && !list.includes(value)) list.push(value);
};

const mergeUnique = (base = [], override = []) => {
  const merged = [];
  [...base, ...override].forEach((item) => pushUnique(merged, item));
  return merged;
};

const resolveCategoryId = (value) => {
  const normalized = normalizeTreatmentName(value);
  return TREATMENT_PRESETS[normalized]?.category || CATEGORY_LOOKUP[normalizeTreatmentKey(normalized)] || null;
};

export const normalizeTreatmentName = (value) => {
  const text = String(value || '').trim();
  if (!text) return '';

  const key = normalizeTreatmentKey(text);
  return TREATMENT_ALIAS_LOOKUP[key] || PRESET_LOOKUP[key] || MODIFIER_LOOKUP[key] || text;
};

export const getCategoryDefault = (categoryId) => CATEGORY_DEFAULTS[categoryId] || null;

export const getRawTreatmentPreset = (treatmentId) => {
  const normalized = normalizeTreatmentName(treatmentId);
  return TREATMENT_PRESETS[normalized] || null;
};

export const getResolvedTreatmentPreset = (treatmentId) => {
  const normalized = normalizeTreatmentName(treatmentId);
  const rawPreset = TREATMENT_PRESETS[normalized] || null;
  const categoryId = rawPreset?.category || resolveCategoryId(normalized);
  const categoryDefault = getCategoryDefault(categoryId);

  if (!rawPreset && !categoryDefault) {
    return {
      source: 'unknown',
      treatmentId: normalized || String(treatmentId || '').trim(),
      categoryId: null,
      preset: null
    };
  }

  if (!rawPreset) {
    return {
      source: 'category',
      treatmentId: normalized,
      categoryId,
      preset: categoryDefault
    };
  }

  const replaceFields = rawPreset.replaceFields || [];
  const preset = {
    ...categoryDefault,
    ...rawPreset,
    category: categoryId
  };

  ARRAY_MERGE_FIELDS.forEach((field) => {
    preset[field] = replaceFields.includes(field)
      ? [...(rawPreset[field] || [])]
      : mergeUnique(categoryDefault?.[field], rawPreset[field]);
  });

  delete preset.replaceFields;

  return {
    source: 'treatment',
    treatmentId: normalized,
    categoryId,
    preset
  };
};

export const getTreatmentPreset = (value) => getResolvedTreatmentPreset(value)?.preset || null;

export const splitTreatmentAndModifiers = (values) => {
  const treatments = [];
  const modifiers = [];
  const unknown = [];

  toInputList(values)
    .flatMap(splitTreatmentValue)
    .forEach((rawValue) => {
      const normalized = normalizeTreatmentName(rawValue);
      if (!normalized) return;

      if (TREATMENT_PRESETS[normalized] || resolveCategoryId(normalized)) {
        pushUnique(treatments, normalized);
        return;
      }

      if (TREATMENT_SERVICE_ATTRIBUTES[normalized]) {
        pushUnique(modifiers, normalized);
        return;
      }

      pushUnique(unknown, rawValue.trim());
    });

  return { treatments, modifiers, unknown };
};

export const getMissingPresetTreatments = (values) => splitTreatmentAndModifiers(values).unknown;
