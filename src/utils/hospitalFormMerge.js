// 기존 폼의 notion 출처 표시는 이 데모에서는 가상 병원에서 채운 값이다. 직접 입력한 값과 구별한다.
import { isDirectImageUrl } from './assetLinks.js';
import {
  BRAND_TONE_ALIAS_MAP,
  createEmptyKeywordGroups,
  KEYWORD_GROUP_DEFS
} from './keywordUtils.js';
import { normalizeTreatmentName, splitTreatmentAndModifiers } from './treatmentPresetUtils.js';

const SOURCE_USER = 'user';
const SOURCE_NOTION = 'notion';
const SOURCE_MERGED = 'notion+user';

const USER_PRIORITY_FIELDS = [
  'projectType',
  'projectTypeOption',
  'customProjectType',
  'designPurpose',
  'desiredCompletionDate',
  'actualUseDate',
  'requiredFacts',
  'requiredNotices',
  'prohibitedPhrases',
  'copyPriority',
  'existingDesignRelation',
  'medicalAdReviewStatus',
  'requiredAssets'
];

const NOTION_DEFAULT_FIELDS = [
  'hospitalName',
  'treatment',
  'brandTone',
  'colorGuide',
  'hasBI',
  'logoUrl',
  'brandAssets'
];

const TRACKED_FIELDS = [
  ...USER_PRIORITY_FIELDS,
  ...NOTION_DEFAULT_FIELDS,
  'keywordGroups',
  'meetingNotes',
  'logoFileName'
];

const KEYWORD_ALIASES = {
  brandTone: BRAND_TONE_ALIAS_MAP,
  treatmentService: {
    '임플란트 치료': '임플란트',
    '투명 교정': '투명교정',
    '사랑니 발치': '사랑니발치'
  },
  marketingGoal: {
    신환유입: '신환 유입',
    상담전환: '상담 전환',
    검색유입: '검색 유입',
    지역검색: '지역 검색',
    리뷰관리: '리뷰 관리',
    '원장님전문성': '원장 전문성'
  }
};

const cleanText = (value) => String(value || '').trim();

const normalizeKeywordForMatch = (value) => cleanText(value).replace(/\s+/g, '');

const splitTextItems = (value) => {
  const values = Array.isArray(value) ? value : [value];
  return values
    .flatMap((entry) => String(entry || '').split(/[\n,、，;；/]+/))
    .map((item) => item.trim())
    .filter(Boolean);
};

export const mergeUniqueValues = (...groups) =>
  Array.from(
    new Set(
      groups
        .flatMap(splitTextItems)
        .map((item) => String(item || '').trim())
        .filter(Boolean)
    )
  );

const normalizeDateInput = (value) => {
  const match = cleanText(value).match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : '';
};

const findLogoAsset = (brandAssets = []) =>
  brandAssets.find(
    (asset) => asset?.previewable && ['image', 'svg'].includes(asset.fileType) && isDirectImageUrl(asset.previewUrl)
  );

const shouldUseNotionDefault = (field, sources = {}, currentValue = '') =>
  sources[field] !== SOURCE_USER && (!cleanText(currentValue) || sources[field] !== SOURCE_USER);

const optionLookup = (groupKey) => {
  const options = KEYWORD_GROUP_DEFS.find((group) => group.key === groupKey)?.options || [];
  return new Map(options.map((option) => [normalizeKeywordForMatch(option), option]));
};

const splitRecommendedAndCustom = (groupKey, values) => {
  const options = optionLookup(groupKey);
  const aliasMap = KEYWORD_ALIASES[groupKey] || {};
  const selected = [];
  const custom = [];

  mergeUniqueValues(values).forEach((rawValue) => {
    const aliasValue = aliasMap[rawValue] || aliasMap[normalizeKeywordForMatch(rawValue)] || rawValue;
    const recommended = options.get(normalizeKeywordForMatch(aliasValue));
    if (recommended) selected.push(recommended);
    else custom.push(rawValue);
  });

  return {
    selected: mergeUniqueValues(selected),
    custom: mergeUniqueValues(custom)
  };
};

const subtractKnownValues = (values, knownValues) => {
  const knownKeys = new Set((knownValues || []).map(normalizeKeywordForMatch));
  return (values || []).filter((value) => !knownKeys.has(normalizeKeywordForMatch(value)));
};

const mergeKeywordGroup = (currentGroup, groupKey, notionValues, previousNotionGroup) => {
  const current = currentGroup || { selected: [], custom: [] };
  const previousNotion = previousNotionGroup || { selected: [], custom: [] };
  const retainedSelected = subtractKnownValues(current.selected, previousNotion.selected);
  const retainedCustom = subtractKnownValues(current.custom, previousNotion.custom);

  const notion = splitRecommendedAndCustom(groupKey, notionValues);
  const selected = mergeUniqueValues(retainedSelected, notion.selected);
  const selectedKeys = new Set(selected.map(normalizeKeywordForMatch));
  const custom = mergeUniqueValues(retainedCustom, notion.custom).filter(
    (keyword) => !selectedKeys.has(normalizeKeywordForMatch(keyword))
  );
  return { group: { selected, custom }, notion };
};

const mergeKeywordGroups = (currentGroups, client = {}, previousNotionGroups = {}) => {
  const current = currentGroups || createEmptyKeywordGroups();
  const marketingValues = mergeUniqueValues(client.marketingGoal, client.designPurpose);

  const brandTone = mergeKeywordGroup(
    current.brandTone,
    'brandTone',
    client.brandToneKeywords || [],
    previousNotionGroups.brandTone
  );
  const treatmentService = mergeKeywordGroup(
    current.treatmentService,
    'treatmentService',
    client.treatment || [],
    previousNotionGroups.treatmentService
  );
  const marketingGoal = mergeKeywordGroup(
    current.marketingGoal,
    'marketingGoal',
    marketingValues,
    previousNotionGroups.marketingGoal
  );

  return {
    groups: {
      ...current,
      brandTone: brandTone.group,
      treatmentService: treatmentService.group,
      marketingGoal: marketingGoal.group
    },
    notionKeywordGroups: {
      brandTone: brandTone.notion,
      treatmentService: treatmentService.notion,
      marketingGoal: marketingGoal.notion
    }
  };
};

export const mergeMeetingNotes = (currentValue, notionValue, meta = {}) => {
  const current = cleanText(currentValue);
  const notion = cleanText(notionValue);
  if (!notion) return { value: currentValue || '', source: current ? SOURCE_USER : '', meta };

  const previousNotion = cleanText(meta.notionMeetingNotes);
  const userOnly = previousNotion ? current.replace(previousNotion, '').trim() : current;
  const merged = mergeUniqueValues(notion, userOnly).join('\n');

  return {
    value: merged,
    source: userOnly ? SOURCE_MERGED : SOURCE_NOTION,
    meta: { ...meta, notionMeetingNotes: notion }
  };
};

export const resolveTreatmentInputs = ({ formData = {}, clientTreatment = [] } = {}) => {
  const treatmentService = formData.keywordGroups?.treatmentService || {};
  const rawTreatments = mergeUniqueValues(
    clientTreatment,
    formData.treatment,
    treatmentService.selected,
    treatmentService.custom
  );
  const split = splitTreatmentAndModifiers(rawTreatments);
  return {
    rawTreatments,
    normalizedTreatments: split.treatments.map(normalizeTreatmentName),
    modifiers: split.modifiers,
    unknown: split.unknown
  };
};

export const createFormDataSources = () =>
  TRACKED_FIELDS.reduce((sources, field) => {
    sources[field] = '';
    return sources;
  }, {});

// 병원이 바뀌어도 유지해야 하는 필드 — 프로젝트 유형(과 거기서 파생된 규격/제작물
// 필드), 실제 사용일/희망 완료일뿐이다. requiredAssets(의료진/시설/로고 등 병원별
// 실제 업로드 이미지)를 포함해 그 외 모든 필드는 병원 종속 데이터로 간주해 병원
// 변경 시 초기화 대상이다.
const HOSPITAL_INDEPENDENT_FIELDS = [
  'projectType',
  'projectTypeOption',
  'customProjectType',
  'documentSize',
  'pageSize',
  'sizeMode',
  'dimensions',
  'displaySize',
  'productType',
  'publishMedium',
  'productWidth',
  'productHeight',
  'productUnit',
  'isPrintNeeded',
  'desiredCompletionDate',
  'actualUseDate'
];

// previousHospitalId/nextHospitalId는 병원명이 아니라 병원 ID로 비교한다 —
// 병원명은 표기가 바뀌거나 동명이인 병원이 있을 수 있어 식별자로 신뢰할 수 없다.
export const isHospitalChange = (previousHospitalId, nextHospitalId) =>
  Boolean(previousHospitalId) && Boolean(nextHospitalId) && previousHospitalId !== nextHospitalId;

export const buildHospitalChangeResetState = (current, emptyFormData) => {
  const preserved = HOSPITAL_INDEPENDENT_FIELDS.reduce((acc, field) => {
    acc[field] = current[field];
    return acc;
  }, {});

  const sources = createFormDataSources();
  if (cleanText(current.desiredCompletionDate)) sources.desiredCompletionDate = SOURCE_USER;
  if (cleanText(current.actualUseDate)) sources.actualUseDate = SOURCE_USER;

  return {
    formData: { ...emptyFormData, ...preserved },
    sources,
    meta: {}
  };
};

const valuesDiffer = (previous, next) => JSON.stringify(previous ?? null) !== JSON.stringify(next ?? null);

export const markUserEditedSources = (sources = {}, previousData = {}, nextData = {}) => {
  const nextSources = { ...sources };
  TRACKED_FIELDS.forEach((field) => {
    if (valuesDiffer(previousData[field], nextData[field])) nextSources[field] = SOURCE_USER;
  });
  if (valuesDiffer(previousData.keywordGroups, nextData.keywordGroups)) nextSources.keywordGroups = SOURCE_USER;
  return nextSources;
};

export const mergeHospitalDataIntoForm = (current, client, sources = {}, meta = {}) => {
  if (!client) return { formData: current, sources, meta, warnings: [] };

  const patch = {};
  const nextSources = { ...sources };
  let nextMeta = { ...meta, hospitalId: client.id || meta.hospitalId || '' };
  const warnings = [];

  if (client.hospitalName) {
    patch.hospitalName = client.hospitalName;
    nextSources.hospitalName = SOURCE_NOTION;
  }

  if (typeof client.hasBI === 'boolean' && sources.hasBI !== SOURCE_USER) {
    patch.hasBI = client.hasBI;
    nextSources.hasBI = SOURCE_NOTION;
  }

  if (client.designPurpose && sources.designPurpose !== SOURCE_USER) {
    patch.designPurpose = client.designPurpose;
    nextSources.designPurpose = SOURCE_NOTION;
  }

  const meetingNotes = mergeMeetingNotes(current.meetingNotes, client.meetingNotes, nextMeta);
  patch.meetingNotes = meetingNotes.value;
  nextSources.meetingNotes = meetingNotes.source;
  nextMeta = meetingNotes.meta;

  if (Array.isArray(client.treatment) && client.treatment.length && sources.treatment !== SOURCE_USER) {
    patch.treatment = mergeUniqueValues(client.treatment).join(', ');
    nextSources.treatment = SOURCE_NOTION;
  }

  if (Array.isArray(client.prohibitedPhrases) && client.prohibitedPhrases.length) {
    patch.prohibitedPhrases = mergeUniqueValues(current.prohibitedPhrases, client.prohibitedPhrases).join('\n');
    nextSources.prohibitedPhrases = sources.prohibitedPhrases === SOURCE_USER ? SOURCE_USER : SOURCE_MERGED;
  }

  if (Array.isArray(client.brandAssets)) {
    if (sources.brandAssets !== SOURCE_USER) {
      patch.brandAssets = client.brandAssets;
      nextSources.brandAssets = SOURCE_NOTION;
    }
    const logoAsset = findLogoAsset(client.brandAssets);
    if (logoAsset && sources.logoUrl !== SOURCE_USER) {
      patch.logoUrl = logoAsset.previewUrl || '';
      patch.logoFileName = '';
      nextSources.logoUrl = SOURCE_NOTION;
      nextSources.logoFileName = SOURCE_NOTION;
    }
  }

  const colorGuideText = cleanText(client.colorGuideText);
  if (colorGuideText && sources.colorGuide !== SOURCE_USER) {
    patch.colorGuide = colorGuideText;
    nextSources.colorGuide = SOURCE_NOTION;
  }

  const desiredCompletionDate = normalizeDateInput(client.desiredCompletionDate);
  const actualUseDate = normalizeDateInput(client.actualUseDate);
  if (desiredCompletionDate && sources.desiredCompletionDate !== SOURCE_USER) {
    patch.desiredCompletionDate = desiredCompletionDate;
    nextSources.desiredCompletionDate = SOURCE_NOTION;
  }
  if (actualUseDate && sources.actualUseDate !== SOURCE_USER) {
    patch.actualUseDate = actualUseDate;
    nextSources.actualUseDate = SOURCE_NOTION;
  }

  const { groups: keywordGroups, notionKeywordGroups } = mergeKeywordGroups(
    current.keywordGroups,
    client,
    nextMeta.notionKeywordGroups
  );
  patch.keywordGroups = keywordGroups;
  patch.selectedKeywords = Object.values(keywordGroups).flatMap((group) => group.selected || []);
  const notionBrandToneText = cleanText(client.brandToneText);
  if (sources.brandTone !== SOURCE_USER) {
    patch.brandTone = notionBrandToneText || mergeUniqueValues(
      keywordGroups.brandTone.selected,
      keywordGroups.brandTone.custom
    ).join(', ');
  }
  nextSources.keywordGroups = SOURCE_MERGED;
  if (sources.brandTone !== SOURCE_USER) nextSources.brandTone = notionBrandToneText ? SOURCE_NOTION : SOURCE_MERGED;
  nextMeta = { ...nextMeta, notionKeywordGroups };

  if ((current.requiredAssets || []).length > 0) {
    warnings.push('requiredAssets-preserved-for-hospital-change');
  }

  return {
    formData: { ...current, ...patch },
    sources: nextSources,
    meta: nextMeta,
    warnings
  };
};
