import { resolveProjectType, CUSTOM_PROJECT_TYPE } from './projectTypes.js';
import { DEFAULT_PROHIBITED_PHRASES, normalizeCopyConstraints } from './copyConstraints.js';
import { ASSET_MAX_COUNT, buildAssetPayloadFields, buildAssetSummary } from './requiredAssets.js';
import { isPrintConsiderationNeeded } from './printStatus.js';
import { getResolvedTreatmentPreset, splitTreatmentAndModifiers } from './treatmentPresetUtils.js';
import { normalizeConceptCount } from './conceptCount.js';
import { devLog, summarizePayload, summarizeError } from './devLog.js';
import { MAX_CONCEPT_COUNT } from './normalizeProposal.js';
import { normalizeAdditionalCopyItems } from './additionalCopyItems.js';

const MEETING_NOTES_MAX_LENGTH = 1500;
const TARGET_PROFILE_MAX_LENGTH = 400;
const COLOR_GUIDE_MAX_LENGTH = 400;
const SUPPORTED_PRODUCT_UNITS = new Set(['mm', 'px', 'pt']);
const ANALYSIS_NEED_CHECK_MAX_ITEMS = 5;
const ANALYSIS_NEED_CHECK_MAX_LENGTH = 160;

const LOCKED_CONCEPT_UNLIMITED_FIELDS = [
  'copyHierarchyMain', 'copyHierarchySub1', 'copyHierarchySub2',
  'requiredCopy', 'copyIntent', 'designIntent'
];
const LOCKED_CONCEPT_TARGET_MAX_ITEMS = 2;

const KEYWORD_LIST_MAX_ITEMS = 12;
const KEYWORD_ITEM_MAX_LENGTH = 40;
const TREATMENT_CONTEXT_ARRAY_MAX_ITEMS = 12;
const TREATMENT_CONTEXT_ITEM_MAX_LENGTH = 80;
const CAMPAIGN_BRIEF_TEXT_MAX_LENGTH = 1500;
export const SOURCE_REQUEST_TEXT_MAX_LENGTH = 4000;

const dedupeTrim = (list) => Array.from(new Set((list || []).map((item) => String(item || '').trim()).filter(Boolean)));

const capKeywordList = (list) => dedupeTrim(list).map((item) => item.slice(0, KEYWORD_ITEM_MAX_LENGTH)).slice(0, KEYWORD_LIST_MAX_ITEMS);

const capTreatmentContextList = (list) =>
  dedupeTrim(list).map((item) => item.slice(0, TREATMENT_CONTEXT_ITEM_MAX_LENGTH)).slice(0, TREATMENT_CONTEXT_ARRAY_MAX_ITEMS);

const cleanText = (value) => String(value || '').trim();

const positiveNumberOrNull = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

const compactArray = (list) => (Array.isArray(list) ? list.filter(Boolean) : []);

const cleanAnalysisNeedCheck = (value) => {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set();
  const result = [];

  for (const item of list) {
    if (result.length >= ANALYSIS_NEED_CHECK_MAX_ITEMS) break;
    if (typeof item !== 'string') continue;
    const text = item.trim().slice(0, ANALYSIS_NEED_CHECK_MAX_LENGTH);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
  }

  return result;
};

const compactObject = (source) =>
  Object.fromEntries(
    Object.entries(source).filter(([, value]) => {
      if (Array.isArray(value)) return value.length > 0;
      return value !== '' && value !== undefined;
    })
  );

const getPrimaryDimension = (dimensions) => {
  const list = Array.isArray(dimensions) ? dimensions : [];
  return (
    list.find((item) => positiveNumberOrNull(item?.width) && positiveNumberOrNull(item?.height)) || null
  );
};

const dateOrNull = (value) => {
  const text = cleanText(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
};

const buildPresetPayload = (preset = {}) =>
  compactObject({
    targetAudience: compactArray(preset.targetAudience),
    differentiationPoints: compactArray(preset.differentiationPoints),
    contentStrategy: compactArray(preset.contentStrategy),
    visualDirection: compactArray(preset.visualDirection),
    toneAndManner: compactArray(preset.toneAndManner),
    strategyPrinciples: compactArray(preset.strategyPrinciples),
    goals: compactArray(preset.goals),
    brandConcept: cleanText(preset.brandConcept),
    conceptDirections: compactArray(preset.conceptDirections),
    prohibitedClaims: compactArray(preset.prohibitedClaims),
    requiredFactKeys: compactArray(preset.requiredFactKeys)
  });

const cleanLockedManualConceptItem = (item) => {
  if (!item || typeof item !== 'object') return null;
  const number = Number(item.number);
  if (!Number.isInteger(number) || number < 1 || number > MAX_CONCEPT_COUNT) return null;

  const cleaned = { number };
  LOCKED_CONCEPT_UNLIMITED_FIELDS.forEach((field) => {
    const text = cleanText(item[field]);
    if (text) cleaned[field] = text;
  });

  if (Array.isArray(item.targets)) {
    const targets = item.targets
      .map((target) => cleanText(target))
      .filter(Boolean)
      .slice(0, LOCKED_CONCEPT_TARGET_MAX_ITEMS);
    if (targets.length > 0) cleaned.targets = targets;
  }
  const additionalCopyItems = normalizeAdditionalCopyItems(item.additionalCopyItems, `concept-${number}-additional`);
  if (additionalCopyItems.length) cleaned.additionalCopyItems = additionalCopyItems;

  return Object.keys(cleaned).length > 1 ? cleaned : null;
};

const cleanLockedManualConcepts = (value) =>
  (Array.isArray(value) ? value : []).map(cleanLockedManualConceptItem).filter(Boolean).slice(0, MAX_CONCEPT_COUNT);

export const buildTreatmentContext = (formData = {}) => {
  const treatmentService = formData.keywordGroups?.treatmentService || {};
  const values = [
    ...(Array.isArray(treatmentService.selected) ? treatmentService.selected : []),
    ...(Array.isArray(treatmentService.custom) ? treatmentService.custom : []),
    formData.treatment
  ];
  const { treatments, modifiers, unknown } = splitTreatmentAndModifiers(values);
  const cappedTreatments = capTreatmentContextList(treatments);
  const cappedModifiers = capTreatmentContextList(modifiers);
  const cappedUnknown = capTreatmentContextList(unknown);
  const resolvedPresets = cappedTreatments
    .map((treatmentId) => getResolvedTreatmentPreset(treatmentId))
    .filter((result) => result?.source === 'treatment' || result?.source === 'category')
    .map((result) => ({
      source: result.source,
      treatmentId: result.treatmentId,
      categoryId: result.categoryId,
      parentTreatment: result.preset?.parentTreatment ?? null,
      preset: buildPresetPayload(result.preset)
    }))
    .filter((result) => Object.keys(result.preset).length > 0);

  if (cappedTreatments.length === 0 && cappedModifiers.length === 0 && cappedUnknown.length === 0 && resolvedPresets.length === 0) {
    return null;
  }

  return {
    treatments: cappedTreatments,
    modifiers: cappedModifiers,
    unknown: cappedUnknown,
    resolvedPresets
  };
};

const buildCampaignBrief = (formData = {}) => {
  const source = formData.analysisCampaignBrief;
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null;
  const clean = (value, maxLength = CAMPAIGN_BRIEF_TEXT_MAX_LENGTH) => cleanText(value).slice(0, maxLength);
  const brief = {
    treatmentService: clean(source.treatmentService, 400),
    targetProfile: clean(source.targetProfile, 400),
    marketingGoal: clean(source.marketingGoal, 400),
    brandTone: clean(source.brandTone, 400),
    colorGuide: clean(source.colorGuide, 400),
    requiredInformation: clean(source.requiredInformation),
    requiredNotice: clean(source.requiredNotice),
    prohibitedExpressions: clean(source.prohibitedExpressions),
    meetingNotes: clean(source.meetingNotes)
  };
  return Object.values(brief).some(Boolean) ? brief : null;
};

export const buildPayload = (formData) => {
  const keywordGroups = formData.keywordGroups || {};
  const copyConstraints = normalizeCopyConstraints(formData);
  const brandAssetCount = Array.isArray(formData.brandAssets) ? formData.brandAssets.length : 0;
  const projectType = resolveProjectType(formData);
  const dimensions = Array.isArray(formData.dimensions) ? formData.dimensions : [];
  const primaryDimension = getPrimaryDimension(dimensions);
  const productWidth = positiveNumberOrNull(formData.productWidth);
  const productHeight = positiveNumberOrNull(formData.productHeight);
  const dimensionWidth = positiveNumberOrNull(primaryDimension?.width);
  const dimensionHeight = positiveNumberOrNull(primaryDimension?.height);
  const productionWidth = productWidth || dimensionWidth;
  const productionHeight = productHeight || dimensionHeight;
  const productUnit = cleanText(formData.productUnit);
  const dimensionUnit = cleanText(primaryDimension?.unit);
  const productionUnit =
    productWidth && productHeight && SUPPORTED_PRODUCT_UNITS.has(productUnit)
      ? productUnit
      : SUPPORTED_PRODUCT_UNITS.has(dimensionUnit)
        ? dimensionUnit
        : '';
  const groupPayload = (key) => ({
    selected: capKeywordList(keywordGroups[key]?.selected),
    custom: capKeywordList(keywordGroups[key]?.custom)
  });
  const treatmentContext = buildTreatmentContext(formData);
  const campaignBrief = buildCampaignBrief(formData);

  const payload = {
    conceptCount: normalizeConceptCount(formData.conceptCount),
    hospitalName: cleanText(formData.hospitalName),
    marketerName: cleanText(formData.marketerName),
    requestDate: dateOrNull(formData.requestDate),
    fileFormat: capKeywordList(Array.isArray(formData.fileFormat)
      ? formData.fileFormat
      : String(formData.fileFormat || '').split(',')),
    projectType,
    treatment: cleanText(formData.treatment),
    meetingNotes: cleanText(formData.meetingNotes).slice(0, MEETING_NOTES_MAX_LENGTH),
    colorGuide: cleanText(formData.colorGuide).slice(0, COLOR_GUIDE_MAX_LENGTH),
    hasBI: Boolean(formData.hasBI),
    keywordGroups: {
      brandTone: groupPayload('brandTone'),
      treatmentService: groupPayload('treatmentService'),
      marketingGoal: groupPayload('marketingGoal')
    },
    brandToneText: cleanText(formData.brandTone),
    sizeMode: formData.sizeMode === 'auto' ? 'auto' : 'manual',
    displaySize: cleanText(formData.displaySize),
    dimensions,
    designPurpose: cleanText(formData.designPurpose),
    targetProfile: cleanText(formData.targetProfile).slice(0, TARGET_PROFILE_MAX_LENGTH),
    productType: cleanText(formData.productType) || projectType,
    publishMedium: cleanText(formData.publishMedium),
    productionSpec: {
      width: productionWidth || null,
      height: productionHeight || null,
      unit: productionUnit,
      displaySize: cleanText(formData.displaySize)
    },
    isPrintNeeded: isPrintConsiderationNeeded(formData.isPrintNeeded),
    printFormat: cleanText(formData.printFormat),
    useLogo: formData.useLogo === true,
    existingDesignRelation: cleanText(formData.existingDesignRelation),
    existingDesignNotes: cleanText(formData.existingDesignNotes),
    medicalAdReviewStatus: cleanText(formData.medicalAdReviewStatus),
    schedule: {
      desiredCompletionDate: dateOrNull(formData.desiredCompletionDate),
      actualUseDate: dateOrNull(formData.actualUseDate)
    },
    brandAssetsSummary: {
      count: brandAssetCount,
      hasBrandAssets: brandAssetCount > 0
    },
    copyConstraints,
    requiredAssets: (Array.isArray(formData.requiredAssets) ? formData.requiredAssets : [])
      .slice(0, ASSET_MAX_COUNT)
      .map(buildAssetPayloadFields),
    assetSummary: buildAssetSummary(formData.requiredAssets)
  };

  const sourceRequestText = cleanText(formData.freeformRequest).slice(0, SOURCE_REQUEST_TEXT_MAX_LENGTH);
  if (sourceRequestText) payload.sourceRequestText = sourceRequestText;

  if (treatmentContext) payload.treatmentContext = treatmentContext;
  if (campaignBrief) payload.campaignBrief = campaignBrief;

  const analysisNeedCheck = cleanAnalysisNeedCheck(formData.analysisNeedCheck);
  if (analysisNeedCheck.length > 0) payload.analysisNeedCheck = analysisNeedCheck;

  const lockedManualConcepts = cleanLockedManualConcepts(formData.lockedManualConcepts);
  if (lockedManualConcepts.length > 0) payload.lockedManualConcepts = lockedManualConcepts;

  return payload;
};

// field(선택) — 어느 입력 영역이 원인인지 UI가 강조/포커스할 수 있도록 표시.
// 지금은 'projectType' 하나만 쓰이지만, 향후 필드별 강조가 늘어나도 호출부
// 변경 없이 확장 가능하도록 필드명을 그대로 노출한다.
export class ProposalValidationError extends Error {
  constructor(message, field) {
    super(message);
    this.field = field;
  }
}

export const validateRequiredBasicInfo = (formData = {}) => {
  if (!String(formData.hospitalName || '').trim()) {
    throw new ProposalValidationError('병원명을 입력해 주세요.', 'hospitalName');
  }
  if (!resolveProjectType(formData)) {
    throw new ProposalValidationError(
      formData.projectType === CUSTOM_PROJECT_TYPE
        ? '프로젝트 유형을 직접 입력해 주세요.'
        : '프로젝트 유형을 선택해 주세요.',
      'projectType'
    );
  }
  if (!String(formData.marketerName || '').trim()) {
    throw new ProposalValidationError('담당 마케터를 입력해 주세요.', 'marketerName');
  }
};

const hasNonEmptyText = (value) => Boolean(String(value || '').trim());

const hasNonEmptyKeywordList = (list) => Array.isArray(list) && list.some((keyword) => String(keyword || '').trim());

const hasKeywordGroupContent = (keywordGroups) =>
  Object.values(keywordGroups || {}).some(
    (group) => hasNonEmptyKeywordList(group?.selected) || hasNonEmptyKeywordList(group?.custom)
  );

const normalizeInputMarker = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();

const defaultProhibitedPhraseSet = new Set(DEFAULT_PROHIBITED_PHRASES.map(normalizeInputMarker).filter(Boolean));

const hasUserAddedProhibitedPhrase = (phrases) =>
  Array.isArray(phrases) &&
  phrases.some((phrase) => {
    const normalized = normalizeInputMarker(phrase);
    return normalized && !defaultProhibitedPhraseSet.has(normalized);
  });

const hasMeaningfulCopyConstraintInput = (copyConstraints = {}) =>
  hasNonEmptyKeywordList(copyConstraints.requiredFacts) ||
  hasNonEmptyKeywordList(copyConstraints.requiredNotices) ||
  hasUserAddedProhibitedPhrase(copyConstraints.prohibitedPhrases) ||
  copyConstraints.priority !== 'ai';

export const hasMeaningfulUserInput = (payload = {}) =>
  hasNonEmptyText(payload.hospitalName) ||
  hasNonEmptyText(payload.treatment) ||
  hasNonEmptyText(payload.meetingNotes) ||
  hasNonEmptyText(payload.designPurpose) ||
  hasNonEmptyText(payload.targetProfile) ||
  hasNonEmptyText(payload.brandToneText) ||
  hasKeywordGroupContent(payload.keywordGroups) ||
  hasMeaningfulCopyConstraintInput(payload.copyConstraints) ||
  (Array.isArray(payload.requiredAssets) && payload.requiredAssets.length > 0) ||
  payload.brandAssetsSummary?.count > 0 ||
  hasNonEmptyText(payload.schedule?.desiredCompletionDate) ||
  hasNonEmptyText(payload.schedule?.actualUseDate) ||
  payload.hasBI === true ||
  hasNonEmptyText(payload.colorGuide);

// formData(원본 폼 상태)를 함께 받는 이유: resolveProjectType()을 거친
// payload.projectType은 "아무것도 선택하지 않음"과 "기타 · 직접 입력을 선택했지만
// customProjectType이 비어 있음"을 똑같이 빈 문자열로 뭉개버린다. 두 상황은
// 사용자가 취해야 할 조치(드롭다운에서 고르기 vs 직접 입력하기)가 다르므로,
// 실제 선택 상태가 남아 있는 원본 formData.projectType으로 구분한다.
export const validatePayload = (payload, formData = {}) => {
  validateRequiredBasicInfo(formData);
  if (!hasMeaningfulUserInput(payload)) {
    throw new ProposalValidationError('생성을 위해 병원 정보, 프로젝트 유형 또는 요청 내용을 입력해 주세요.');
  }
};

// 입력 검증 후 진료별 예시와 문구를 조합한다. 두 단계의 진행 상태는 UI 시연용이다.
export async function requestProposalPlan(form,onStage) {
  const payload=buildPayload(form);
  validatePayload(payload,form);
  onStage?.('request-sent');
  const preset=buildTreatmentContext(form)?.resolvedPresets[0]?.preset || {};
  const topic=form.treatment || '치과 진료';
  const text=form.freeformRequest || '';
  const headline=text.match(/메인 문구\s*[:：]\s*(.+)/)?.[1];
  const targets=form.targetProfile?.split?.(',') || preset.targetAudience || ['인근 주민'];
  const copies=[headline,...(preset.mainCopyCandidates || []),topic+' 안내',topic+', 무엇이 궁금하세요?', '처음 알아보는 '+topic].filter(Boolean);
  const layouts=['제목을 중앙에 크게 배치하고 하단에 병원명을 정렬합니다.','왼쪽에 제목을 두고 오른쪽에는 여백을 넓게 둡니다.','상단에 핵심 문구를 배치하고 세부 정보는 카드로 나눕니다.'];
  const concepts=Array.from({length:payload.conceptCount},(_,i)=>({
    mainCopy:copies[i%copies.length], subCopy1:form.requiredFacts || form.designPurpose || '진료 및 상담 안내',
    subCopy2:form.hospitalName,targets,copyIntent:targets[0]+'에게 '+topic+' 정보를 간결하게 전달합니다.',
    designIntent:layouts[i%3],designCore:preset.conceptDirections?.[i] || ['제목 강조','여백 중심','정보 구분'][i%3],
    keyPoint:topic
  }));
  await new Promise(resolve=>setTimeout(resolve,450));
  onStage?.('draft-ready');
  return {concepts,summary:text || form.meetingNotes || topic,goals:[form.designPurpose || '진료 안내'],
    targetAudience:targets.map(name=>({name,message:copies[0]})),
    visualDirection:{mood:form.brandTone || '깔끔한',description:layouts[0]},
    copySuggestions:{headlines:copies,subCopies:[form.hospitalName]}};
}
