import { buildPalette, DEFAULT_MAIN_COLOR, DEFAULT_SUB_COLOR } from './color.js';
import { CUSTOM_PROJECT_TYPE, resolveProjectType as resolveProjectTypeValue } from './projectTypes.js';
import { normalizeCopyConstraints, validateCopyHierarchy } from './copyConstraints.js';
import {
  ASSET_CATEGORY_LABELS,
  ASSET_IMPORTANCE_LABELS,
  ASSET_PLACEMENT_LABELS,
  validateAssetUsagePlan
} from './requiredAssets.js';
import { getPrintStatusLabel, normalizePrintStatus } from './printStatus.js';
import { normalizeExistingDesignRelation } from './existingDesignRelation.js';
import { normalizeMedicalAdReviewStatus } from './medicalAdReviewStatus.js';
import { normalizeImageAnnotations } from './imageAnnotations.js';
import { devLog } from './devLog.js';
import { resolveCampaignDisplayFormData } from './campaignDisplayBrief.js';
import { normalizeAdditionalCopyItems } from './additionalCopyItems.js';
import { ensureConceptIdentities } from './conceptIdentity.js';
import { MAX_CONCEPT_COUNT, normalizeConceptCount } from './conceptCount.js';

const str = (value, fallback = '') => (typeof value === 'string' && value.trim() ? value.trim() : fallback);

// AI는 backgroundColor를 생성하지 않는다 — 사용자가 컬러 요청을 입력했다면
// 그 원문을 그대로 4개 시안의 기본값으로 쓰고, 없으면 "디자이너 지정"으로
// 표시한다. HEX 변환이나 재해석 없이 str()로 앞뒤 공백만 정리한다.
const resolveDefaultBackgroundColor = (formData) => str(formData?.colorGuide, '디자이너 지정');

const strArray = (value) =>
  Array.isArray(value) ? value.map((item) => str(item)).filter(Boolean) : [];

const objArray = (value, shape) =>
  Array.isArray(value) ? value.filter((item) => item && typeof item === 'object').map(shape) : [];

const dedupe = (items) => Array.from(new Set((Array.isArray(items) ? items : []).map((item) => str(item)).filter(Boolean)));

const SUMMARY_BOILERPLATE = [
  /(?:을|를)?\s*대상으로\s*(?:합니다|한|하여)?/g,
  /(?:할|될)\s*수\s*있도록/g,
  /(?:하고자|하려고)\s*합니다/g,
  /(?:하기|위한)\s*위해/g,
  /(?:을|를)?\s*목적으로\s*합니다/g
];

// 먼저 문장형 군더더기와 후행 설명을 제거해 의미 단위의 짧은 구문으로 만들고,
// 그래도 제한을 넘는 경우에만 마지막 안전망으로 길이를 제한한다.
export const normalizeSummaryPhrase = (value, maxLength) => {
  let text = str(value).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  SUMMARY_BOILERPLATE.forEach((pattern) => { text = text.replace(pattern, ' '); });
  text = text
    .split(/[.!?。]|\s+(?:따라서|이를 통해|이를 바탕으로)\s+/)[0]
    .replace(/^(?:주\s*타깃|주요\s*타깃|제작\s*목적|핵심\s*메시지)\s*[:：-]?\s*/i, '')
    .replace(/\s*(?:입니다|합니다|됩니다|입니다만|임)$/g, '')
    .replace(/\s*[,;:：-]\s*$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > maxLength ? text.slice(0, maxLength).trimEnd() : text;
};

const phraseKey = (value) => String(value || '').toLowerCase().replace(/[\s·,，/]|(?:은|는|이|가|을|를|및)/g, '');

const uniqueMeaningfulPhrases = (items) => {
  const accepted = [];
  for (const item of items) {
    const key = phraseKey(item);
    if (!key) continue;
    if (accepted.some((entry) => entry.key === key || entry.key.includes(key) || key.includes(entry.key))) continue;
    accepted.push({ key, value: item });
  }
  return accepted.map((entry) => entry.value);
};

export const normalizeTargetGroups = (value, maxItems = 2, itemMaxLength = 25) =>
  uniqueMeaningfulPhrases(
    (Array.isArray(value) ? value : [value])
      .flatMap((item) => String(item || '').split(/[\n,，;；/|·]+/))
      .map((item) => normalizeSummaryPhrase(item, itemMaxLength))
      .filter(Boolean)
  ).slice(0, maxItems);

export const normalizeDesignDirection = (value) =>
  uniqueMeaningfulPhrases(
    String(value || '')
      .split(/[\n,，;；/|·]+/)
      .map((item) => normalizeSummaryPhrase(item, 24))
      .filter(Boolean)
  ).slice(0, 3).join(' · ');

// concept 카드는 항상 4개까지만 만든다 — AI 응답이든(explicit) 헤드라인
// 폴백이든(fallback) 동일하게 이 상한을 적용한다. 직접 입력 대시보드(확정
// 문구 직접 입력 모드)도 기획안이 아직 없을 때 표시할 CONCEPT 탭 개수의
// 기본값으로 이 상수를 그대로 재사용한다(4를 별도로 하드코딩하지 않기 위함).
export { MAX_CONCEPT_COUNT } from './conceptCount.js';

const nullableDate = (value) => (/^\d{4}-\d{2}-\d{2}$/.test(str(value)) ? str(value) : null);

const positiveNumber = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
};

const buildSizeLabel = (formData, productionInfo = {}) => {
  const directSize = str(productionInfo.size);
  if (directSize) return directSize;

  const displaySize = str(formData.displaySize);
  if (displaySize) return displaySize;

  const width = positiveNumber(formData.productWidth);
  const height = positiveNumber(formData.productHeight);
  const unit = str(formData.productUnit);
  if (width && height && unit) return `${width} × ${height} ${unit}`;

  return '';
};

const normalizeGlobalProductionAssets = (value) =>
  (Array.isArray(value) ? value : []).map((asset, index) => ({
    id: str(asset?.id, `global-asset-${index + 1}`),
    name: str(asset?.name, `이미지 ${index + 1}`),
    importance: asset?.importance === 'reference' ? 'reference' : 'required',
    description: str(asset?.description),
    mimeType: str(asset?.mimeType),
    previewUrl: str(asset?.previewUrl)
  }));

const normalizeProductionInfo = (plan, formData) => {
  const source = plan.productionInfo && typeof plan.productionInfo === 'object' ? plan.productionInfo : {};
  const hasFormField = (field) => Object.prototype.hasOwnProperty.call(formData || {}, field);
  return {
    productType: str(source.productType, str(formData.productType)),
    publishMedium: str(source.publishMedium, str(formData.publishMedium)),
    size: buildSizeLabel(formData, source),
    isPrintNeeded: normalizePrintStatus(formData.isPrintNeeded),
    existingDesignRelation: normalizeExistingDesignRelation(formData.existingDesignRelation),
    medicalAdReviewStatus: normalizeMedicalAdReviewStatus(formData.medicalAdReviewStatus),
    desiredCompletionDate: nullableDate(source.desiredCompletionDate) || nullableDate(formData.desiredCompletionDate),
    actualUseDate: nullableDate(source.actualUseDate) || nullableDate(formData.actualUseDate),
    marketerName: str(formData.marketerName),
    requestDate: nullableDate(formData.requestDate),
    // This is a user-owned common input. Never use the AI response as a fallback.
    // Strings are kept byte-for-byte so comma spacing and ordering survive.
    fileFormat: Array.isArray(formData.fileFormat)
      ? formData.fileFormat.filter(Boolean).join(', ')
      : String(formData.fileFormat || ''),
    printFormat: str(formData.printFormat),
    useLogo: formData.useLogo === true,
    existingDesignNotes: str(formData.existingDesignNotes),
    requiredFacts: hasFormField('requiredFacts') ? String(formData.requiredFacts || '') : String(source.requiredFacts || ''),
    meetingNotes: hasFormField('meetingNotes') ? String(formData.meetingNotes || '') : String(source.meetingNotes || ''),
    prohibitedPhrases: hasFormField('prohibitedPhrases') ? String(formData.prohibitedPhrases || '') : String(source.prohibitedPhrases || ''),
    requiredAssets: normalizeGlobalProductionAssets(hasFormField('requiredAssets') ? formData.requiredAssets : source.requiredAssets)
  };
};

const normalizeBrandInfo = (plan, formData) => {
  const source = plan.brandInfo && typeof plan.brandInfo === 'object' ? plan.brandInfo : {};
  const brandAssetCount = Array.isArray(formData.brandAssets) ? formData.brandAssets.length : 0;
  return {
    hasBrandAssets: source.hasBrandAssets === true || brandAssetCount > 0
  };
};

// 문구 위계/문구 데이터와 마찬가지로 마케터가 입력한 원문을 그대로 보존한다 —
// AI를 거치지 않고 formData.colorGuide를 줄바꿈/쉼표 기준으로 나눠 최대
// COLOR_GUIDE_MAX_ITEMS개까지만 표시용 배열로 만든다. HEX/색상 파싱은 하지 않는다.
const COLOR_GUIDE_MAX_ITEMS = 5;

const normalizeColorGuideItems = (value) =>
  dedupe(String(value || '').split(/[\n,]/)).slice(0, COLOR_GUIDE_MAX_ITEMS);

const cleanSource = (value, fallback = 'ai') => (['user', 'notion', 'ai'].includes(value) ? value : fallback);

const deriveInitialBold = (text, emphasisKeywords) =>
  (Array.isArray(emphasisKeywords) ? emphasisKeywords : []).some(
    (keyword) => keyword && text.includes(keyword)
  );

const resolveBold = (rawBold, text, emphasisKeywords) =>
  typeof rawBold === 'boolean' ? rawBold : deriveInitialBold(text, emphasisKeywords);

const normalizeCopyObject = (value, fallbackText = '', emphasisKeywords = []) => {
  const source = value && typeof value === 'object' ? value : {};
  const text = str(source.text, fallbackText);
  return {
    text,
    source: cleanSource(source.source),
    reason: str(source.reason),
    bold: resolveBold(source.bold, text, emphasisKeywords)
  };
};

const normalizeCopyListItem = (value) => ({
  text: str(value?.text),
  source: cleanSource(value?.source)
});

const normalizeSupportingCopyItem = (value, emphasisKeywords) => {
  const text = str(value?.text);
  return {
    text,
    source: cleanSource(value?.source),
    bold: resolveBold(value?.bold, text, emphasisKeywords)
  };
};

const normalizeCopyHierarchy = (plan, copySuggestions, emphasisKeywords) => {
  const source = plan.copyHierarchy && typeof plan.copyHierarchy === 'object' ? plan.copyHierarchy : {};
  const headlines = strArray(copySuggestions.headlines);
  const subCopies = strArray(copySuggestions.subCopies);
  const ctas = strArray(copySuggestions.ctas);
  const supportingFallback = [...headlines.slice(1), ...subCopies.slice(1), ...ctas.slice(0, 2)];

  return {
    mainCopy: normalizeCopyObject(source.mainCopy, headlines[0] || '', emphasisKeywords),
    subCopy: normalizeCopyObject(source.subCopy, subCopies[0] || '', emphasisKeywords),
    supportingCopy: objArray(source.supportingCopy, (item) => normalizeSupportingCopyItem(item, emphasisKeywords))
      .concat(supportingFallback.map((text) => normalizeSupportingCopyItem({ text, source: 'ai' }, emphasisKeywords)))
      .filter((item, index, list) => item.text && list.findIndex((other) => other.text === item.text) === index)
      .slice(0, 5),
    requiredNotices: objArray(source.requiredNotices, normalizeCopyListItem),
    emphasisKeywords
  };
};

const resolveProjectType = (formData) =>
  resolveProjectTypeValue(formData) || (formData.projectType === CUSTOM_PROJECT_TYPE ? '맞춤형 기획안' : '마케팅 제안서');

const formatYearMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const formatProjectRequestDate = (value) => {
  const text = String(value || '').trim();
  return text;
};

const buildTags = (formData, category) => {
  const treatmentTag = str(formData.treatment)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join('·');
  const marketingTag = [
    ...(formData.keywordGroups?.marketingGoal?.selected || []),
    ...(formData.keywordGroups?.marketingGoal?.custom || [])
  ][0];
  const brandToneTag = [
    ...(formData.keywordGroups?.brandTone?.selected || []),
    ...(formData.keywordGroups?.brandTone?.custom || [])
  ][0];
  return [category, treatmentTag, marketingTag, brandToneTag, formatYearMonth()].filter(Boolean).slice(0, 5);
};

// 기획안 문서 자체의 테마(표지/카드/강조색)는 항상 이 고정값에서만 파생된다 —
// 사용자가 colorGuide에 적은 색상 표현이나 AI 응답은 절대 문서 테마에 반영하지
// 않는다. colorGuide는 디자이너가 참고할 작업 요청사항일 뿐이다.
const buildProjectMeta = (plan, formData) => {
  const category = resolveProjectType(formData);
  const client = str(formData.hospitalName, '고객사');

  return {
    agency: '포트폴리오',
    client,
    category,
    title: str(plan.title, `${client} ${category}`),
    subtitle: str(plan.summary),
    tags: buildTags(formData, category),
    date: formatProjectRequestDate(formData.requestDate),
    mainColor: DEFAULT_MAIN_COLOR,
    subColor: DEFAULT_SUB_COLOR,
    textColor: '',
    heroTextColor: '',
    logoUrl: formData.logoUrl || '',
    logoFileName: formData.logoFileName || '',
    hasBI: Boolean(formData.hasBI)
  };
};

// Concept copy is canonical inside each concept. The copyHierarchy* aliases are
// retained only for older saved plans and the existing manual-edit pipeline.
const normalizeConcepts = (plan, project, emphasisKeywords, defaultBackgroundColor, conceptCount) => {
  const headlines = strArray(plan.copySuggestions?.headlines);
  const subCopies = strArray(plan.copySuggestions?.subCopies);
  const audience = objArray(plan.targetAudience, (item) => ({
    name: str(item.name),
    needs: str(item.needs)
  }));

  // Legacy plans may only have the proposal-level hierarchy. It is deliberately
  // not copied into every concept: doing so made four distinct strategies show
  // the same three sentences. New plans must carry their own concept copy.

  const explicit = objArray(plan.concepts, (item, index) => {
    return {
      number: Number.isFinite(item.number) ? item.number : index + 1,
      // 참고 이미지는 AI가 제공한 값만 쓴다 — 예전엔 없을 때 Unsplash 핫링크로
      // 대체했지만, 그 외부 이미지가 ORB 차단/응답 실패로 종종 깨지면서 실제
      // 참고 이미지가 없는 상태와 로드 실패 상태가 화면에서 구분되지 않았다.
      // 빈 문자열로 두면 ProposalVisual이 "등록된 참고 이미지가 없습니다"로
      // 명확히 표시한다.
      imageUrl: str(item.imageUrl),
      annotatedImageUrl: str(item.annotatedImageUrl),
      previewUrl: str(item.previewUrl),
      imageAlt: str(item.imageAlt, `${project.client} 광고 시안 ${index + 1}`),
      imageAnnotations: normalizeImageAnnotations(item.imageAnnotations),
      targets: normalizeTargetGroups(item.targets),
      copyIntent: str(item.copyIntent),
      designIntent: normalizeDesignDirection(item.designIntent),
      backgroundColor: defaultBackgroundColor,
      designCore: str(item.designCore),
      biCompliant: item.biCompliant !== false,
      mainCopy: str(item.mainCopy, str(item.copyHierarchyMain)),
      subCopy1: str(item.subCopy1, str(item.copyHierarchySub1)),
      subCopy2: str(item.subCopy2, str(item.copyHierarchySub2)),
      keyPoint: str(item.keyPoint),
      copyHierarchyMain: str(item.mainCopy, str(item.copyHierarchyMain)),
      copyHierarchyMainBold: typeof item.copyHierarchyMainBold === 'boolean' ? item.copyHierarchyMainBold : true,
      copyHierarchySub1: str(item.subCopy1, str(item.copyHierarchySub1)),
      copyHierarchySub1Bold: typeof item.copyHierarchySub1Bold === 'boolean' ? item.copyHierarchySub1Bold : false,
      copyHierarchySub2: str(item.subCopy2, str(item.copyHierarchySub2)),
      copyHierarchySub2Bold: typeof item.copyHierarchySub2Bold === 'boolean' ? item.copyHierarchySub2Bold : false,
      requiredCopy: str(item.requiredCopy),
      additionalCopyItems: normalizeAdditionalCopyItems(item.additionalCopyItems, `concept-${index + 1}-additional`),
      preservedLines: str(item.preservedLines)
    };
  });

  const fallback = headlines.map((headline, index) => {
    const target = audience[index % Math.max(audience.length, 1)];
    return {
      number: index + 1,
      imageUrl: '',
      annotatedImageUrl: '',
      previewUrl: '',
      imageAlt: `${project.client} 광고 시안 ${index + 1}`,
      imageAnnotations: [],
      targets: [target?.name, target?.needs].filter(Boolean).slice(0, 2),
      copyIntent: `${headline} 카피를 중심으로 광고를 보는 순간 검색하거나 상담을 떠올리도록 설계합니다.`,
      designIntent: `${index === 2 ? project.subColor : project.mainColor} 계열 배경과 명확한 타이포그래피로 브랜드 일관성을 유지합니다.`,
      backgroundColor: defaultBackgroundColor,
      designCore: '검색 욕구 직접 자극',
      biCompliant: true,
      mainCopy: headline,
      subCopy1: subCopies[index] || '',
      subCopy2: '',
      keyPoint: '',
      copyHierarchyMain: headline,
      copyHierarchyMainBold: true,
      copyHierarchySub1: subCopies[index] || '',
      copyHierarchySub1Bold: false,
      copyHierarchySub2: '',
      copyHierarchySub2Bold: false,
      requiredCopy: ''
      ,additionalCopyItems: []
    };
  });

  const concepts = explicit.length ? explicit : fallback;
  return ensureConceptIdentities(concepts.slice(0, conceptCount));
};

const normalizeAssetUsagePlanItem = (value) => ({
  assetId: str(value?.assetId),
  category: str(value?.category),
  importance: str(value?.importance),
  recommendedPlacement: str(value?.recommendedPlacement),
  usageDescription: str(value?.usageDescription),
  required: value?.required === true
});

const normalizeSummaryRows = (plan, concepts, defaultBackgroundColor) => {
  // backgroundColor는 plan.summaryRows나 concepts에서 가져오지 않는다 — 항상
  // formData.colorGuide(없으면 "디자이너 지정")를 4개 시안에 동일하게 적용한다.
  // 이후 EditPanel에서 시안별로 자유롭게 수정할 수 있다.
  return concepts.map((concept) => ({
    number: concept.number,
    keyCopy: concept.copyHierarchyMain || concept.mainCopy,
    target: concept.targets.join('\n'),
    backgroundColor: defaultBackgroundColor,
    designCore: concept.designCore || concept.copyIntent,
    biCompliant: concept.biCompliant
  }));
};

const MESSAGE_LEVELS = new Set(['main', 'sub', 'info', 'cta', 'notice']);
const MESSAGE_EDIT_POLICIES = new Set(['locked', 'refine', 'reorder', 'optional']);

const normalizeMessagePriority = (value, fallback) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
};

const normalizeRequestSummaryMessageItem = (item, index) => ({
  level: MESSAGE_LEVELS.has(item?.level) ? item.level : 'info',
  label: str(item?.label),
  text: str(item?.text),
  priority: normalizeMessagePriority(item?.priority, index + 1),
  editPolicy: MESSAGE_EDIT_POLICIES.has(item?.editPolicy) ? item.editPolicy : 'refine'
});

const buildFallbackMessageHierarchy = (copyHierarchy, copySuggestions) => {
  const candidates = [
    {
      level: 'main',
      label: '메인 문구',
      text: str(copyHierarchy.mainCopy?.text, strArray(copySuggestions.headlines)[0]),
      editPolicy: 'refine'
    },
    {
      level: 'sub',
      label: '서브 문구',
      text: str(copyHierarchy.subCopy?.text, strArray(copySuggestions.subCopies)[0]),
      editPolicy: 'refine'
    },
    ...objArray(copyHierarchy.supportingCopy, (item) => ({
      level: 'info',
      label: '보조 문구',
      text: str(item.text),
      editPolicy: 'reorder'
    })).slice(0, 3),
    ...strArray(copySuggestions.ctas)
      .slice(0, 1)
      .map((text) => ({
        level: 'cta',
        label: 'CTA',
        text,
        editPolicy: 'optional'
      })),
    ...objArray(copyHierarchy.requiredNotices, (item) => ({
      level: 'notice',
      label: '필수 고지',
      text: str(item.text),
      editPolicy: 'locked'
    }))
  ].filter((item) => item.text);

  return candidates.map((item, index) => ({ ...item, priority: index + 1 }));
};

const normalizeRequestSummaryMessages = (value, copyHierarchy, copySuggestions) => {
  const source = Array.isArray(value)
    ? value.map(normalizeRequestSummaryMessageItem).filter((item) => item.text)
    : buildFallbackMessageHierarchy(copyHierarchy, copySuggestions);

  const seenCoreMessages = [];
  let coreMessageCount = 0;
  return source
    .sort((a, b) => a.priority - b.priority)
    .map((item) => {
      if (item.level !== 'main' && item.level !== 'sub') return item;
      return { ...item, text: normalizeSummaryPhrase(item.text, 30) };
    })
    .filter((item) => {
      if (item.level !== 'main' && item.level !== 'sub') return true;
      if (!item.text || coreMessageCount >= 3) return false;
      const key = phraseKey(item.text);
      if (seenCoreMessages.some((seen) => seen === key || seen.includes(key) || key.includes(seen))) return false;
      seenCoreMessages.push(key);
      coreMessageCount += 1;
      return true;
    })
    .map((item, index) => ({ ...item, priority: index + 1 }))
    .slice(0, 8);
};

const normalizeRequestSummaryAssetItem = (item, index) => ({
  name: str(item?.name, `소재 ${index + 1}`),
  type: str(item?.type),
  usage: str(item?.usage),
  placement: str(item?.placement),
  required: item?.required === true
});

const buildFallbackRequiredAssets = (assetUsagePlan, formData) => {
  const assets = Array.isArray(formData.requiredAssets) ? formData.requiredAssets : [];
  const assetById = new Map(assets.map((asset) => [asset.id, asset]));

  return assetUsagePlan
    .map((item, index) => {
      const asset = assetById.get(item.assetId) || {};
      return {
        name: str(asset.name, `소재 ${index + 1}`),
        type: ASSET_CATEGORY_LABELS[item.category] || ASSET_CATEGORY_LABELS[asset.category] || str(item.category),
        usage: str(item.usageDescription, str(asset.description)),
        placement: ASSET_PLACEMENT_LABELS[item.recommendedPlacement] || str(item.recommendedPlacement),
        required: item.required === true || asset.importance === 'required'
      };
    })
    .filter((item) => item.usage || item.type || item.required)
    .slice(0, 8);
};

const normalizeRequestSummaryAssets = (rawSummary, assetUsagePlan, formData) => {
  const generated = rawSummary && Array.isArray(rawSummary.requiredAssets)
    ? rawSummary.requiredAssets.map(normalizeRequestSummaryAssetItem).filter((item) => item.name)
    : [];
  const inputAssets = (Array.isArray(formData.requiredAssets) ? formData.requiredAssets : []).map((asset, index) => ({
    name: str(asset.name, `소재 ${index + 1}`),
    type: ASSET_CATEGORY_LABELS[asset.category] || '이미지',
    usage: str(asset.description),
    placement: asset.importance === 'reference' ? '디자인 참고' : '실제 시안 사용',
    required: asset.importance === 'required',
    previewUrl: str(asset.previewUrl)
  }));
  const merged = [...inputAssets, ...generated].filter((item, index, list) =>
    list.findIndex((other) => other.name === item.name) === index
  );
  if (merged.length) return merged.slice(0, 8);
  return buildFallbackRequiredAssets(assetUsagePlan, formData);
};

const normalizeReferenceGuidanceItem = (item) => ({
  source: str(item?.source),
  purpose: str(item?.purpose),
  useFor: strArray(item?.useFor).slice(0, 5)
});

const normalizeReferenceGuidance = (value) =>
  objArray(value, normalizeReferenceGuidanceItem).filter((item) => item.source || item.purpose || item.useFor.length);

const summarizeTargetAudience = (targetAudience, formData) => {
  const targets = normalizeTargetGroups(objArray(targetAudience, (item) => str(item.name)));
  if (targets.length) return normalizeSummaryPhrase(targets.join(' · '), 35);

  const treatment = str(formData.treatment);
  return treatment ? normalizeSummaryPhrase(`${treatment} 관심 환자`, 35) : '';
};

const buildRequestSummaryOverview = (rawOverview, plan, formData, copyHierarchy, copySuggestions) => ({
  purpose: normalizeSummaryPhrase(str(rawOverview?.purpose, str(formData.designPurpose, str(plan.summary))), 45),
  coreMessage: normalizeSummaryPhrase(str(rawOverview?.coreMessage, str(copyHierarchy.mainCopy?.text, strArray(copySuggestions.headlines)[0])), 30),
  targetSummary: normalizeSummaryPhrase(
    normalizeTargetGroups(str(rawOverview?.targetSummary, summarizeTargetAudience(plan.targetAudience, formData))).join(' · '),
    35
  ),
  expectedAction: str(rawOverview?.expectedAction, strArray(copySuggestions.ctas)[0])
});

const buildRequestSummaryProduction = (rawProduction, productionInfo, formData) => ({
  projectType: str(rawProduction?.projectType, str(productionInfo.productType, resolveProjectType(formData))),
  medium: str(rawProduction?.medium, str(productionInfo.publishMedium, str(formData.publishMedium))),
  size: str(rawProduction?.size, str(productionInfo.size)),
  pageCount: str(rawProduction?.pageCount),
  printStatus: str(rawProduction?.printStatus, getPrintStatusLabel(productionInfo.isPrintNeeded)),
  schedule: str(rawProduction?.schedule, str(productionInfo.desiredCompletionDate)),
  usageDate: str(rawProduction?.usageDate, str(productionInfo.actualUseDate))
});

const includesOneDayModifier = (formData) => {
  const values = [
    str(formData.treatment),
    ...(formData.keywordGroups?.treatmentService?.selected || []),
    ...(formData.keywordGroups?.treatmentService?.custom || [])
  ];
  return values.some((value) => str(value).includes('원데이'));
};

const buildNeedCheckFallback = (formData, productionInfo) => {
  const items = [];
  if (!productionInfo.size) items.push('제작 규격 확인 필요');
  if (!productionInfo.desiredCompletionDate && !productionInfo.actualUseDate) items.push('제작 일정 확인 필요');
  if (includesOneDayModifier(formData)) items.push('원데이/당일 진행 가능 여부 확인 필요');
  if (!normalizeMedicalAdReviewStatus(formData.medicalAdReviewStatus)) items.push('의료광고 검수 여부 확인 필요');
  if (Array.isArray(formData.requiredAssets) && formData.requiredAssets.length) items.push('이미지 사용권 및 초상권 확인 필요');
  return items.slice(0, 5);
};

const buildMustIncludeFallback = (formData, requiredAssets) => {
  const constraints = normalizeCopyConstraints(formData);
  const assetItems = requiredAssets
    .filter((item) => item.required)
    .map((item) => `${item.name} ${ASSET_IMPORTANCE_LABELS.required || '필수 사용'}`);
  return dedupe([...constraints.requiredFacts, ...constraints.requiredNotices, ...assetItems]);
};

const buildProhibitedFallback = (formData, copyValidation) => {
  const constraints = normalizeCopyConstraints(formData);
  return dedupe([...constraints.prohibitedPhrases, ...(copyValidation?.foundProhibitedPhrases || [])]);
};

const normalizeRequestSummaryList = (value, { splitCommas = false } = {}) => {
  const separators = splitCommas ? /[\n,，;；]+/ : /[\n;；]+/;
  const values = Array.isArray(value) ? value : [value];
  return dedupe(
    values.flatMap((item) =>
      typeof item === 'string' ? item.split(separators) : []
    )
  );
};

const mergeRequestSummaryConstraints = (rawSummary, formData, requiredAssets, copyValidation) => {
  const constraints = normalizeCopyConstraints(formData);
  const aiMustInclude = normalizeRequestSummaryList(rawSummary.mustInclude);
  const userMustInclude = dedupe([...constraints.requiredFacts, ...constraints.requiredNotices]);
  const aiProhibited = normalizeRequestSummaryList(rawSummary.prohibited, { splitCommas: true });
  const userProhibited = constraints.prohibitedPhrases;

  return {
    mustInclude:
      aiMustInclude.length || userMustInclude.length
        ? dedupe([...aiMustInclude, ...userMustInclude])
        : buildMustIncludeFallback(formData, requiredAssets),
    prohibited:
      aiProhibited.length || userProhibited.length
        ? dedupe([...aiProhibited, ...userProhibited])
        : buildProhibitedFallback(formData, copyValidation)
  };
};

const normalizeRequestSummary = ({
  plan,
  formData,
  productionInfo,
  copyHierarchy,
  copySuggestions,
  copyValidation,
  assetUsagePlan
}) => {
  const rawSummary = plan.requestSummary && typeof plan.requestSummary === 'object' ? plan.requestSummary : {};
  const rawOverview = rawSummary.overview && typeof rawSummary.overview === 'object' ? rawSummary.overview : {};
  const rawProduction = rawSummary.production && typeof rawSummary.production === 'object' ? rawSummary.production : {};
  const requiredAssets = normalizeRequestSummaryAssets(rawSummary, assetUsagePlan, formData);
  const mergedConstraints = mergeRequestSummaryConstraints(rawSummary, formData, requiredAssets, copyValidation);

  return {
    overview: buildRequestSummaryOverview(rawOverview, plan, formData, copyHierarchy, copySuggestions),
    production: buildRequestSummaryProduction(rawProduction, productionInfo, formData),
    messageHierarchy: normalizeRequestSummaryMessages(rawSummary.messageHierarchy, copyHierarchy, copySuggestions),
    colorGuide: normalizeColorGuideItems(formData.colorGuide),
    requiredAssets,
    referenceGuidance: normalizeReferenceGuidance(rawSummary.referenceGuidance),
    mustInclude: mergedConstraints.mustInclude,
    prohibited: mergedConstraints.prohibited,
    needCheck: strArray(rawSummary.needCheck).length
      ? dedupe(rawSummary.needCheck).slice(0, 5)
      : buildNeedCheckFallback(formData, productionInfo)
  };
};

export const normalizeProposal = (rawPlan, formData) => {
  formData = resolveCampaignDisplayFormData(formData);
  devLog('normalizeProposal() entry', {
    hasRawPlan: Boolean(rawPlan),
    rawPlanType: typeof rawPlan,
    conceptCount: Array.isArray(rawPlan?.concepts) ? rawPlan.concepts.length : 0
  });
  const plan = rawPlan && typeof rawPlan === 'object' ? rawPlan : {};
  const project = buildProjectMeta(plan, formData);

  const projectOverview = plan.projectOverview && typeof plan.projectOverview === 'object' ? plan.projectOverview : {};
  const brandConcept = plan.brandConcept && typeof plan.brandConcept === 'object' ? plan.brandConcept : {};
  const visualDirection = plan.visualDirection && typeof plan.visualDirection === 'object' ? plan.visualDirection : {};
  const palette = buildPalette(project.mainColor, project.textColor, project.heroTextColor);
  const copySuggestions = plan.copySuggestions && typeof plan.copySuggestions === 'object' ? plan.copySuggestions : {};
  // Shared once so every concept card AND copyHierarchy resolve bold the
  // same way against the same keyword list — not recomputed per call site.
  const emphasisKeywords = strArray(plan.copyHierarchy?.emphasisKeywords).slice(0, 4);
  const defaultBackgroundColor = resolveDefaultBackgroundColor(formData);
  const legacyConceptCount = Array.isArray(rawPlan?.concepts) && rawPlan.concepts.length > 0
    ? rawPlan.concepts.length
    : undefined;
  const conceptCount = normalizeConceptCount(formData?.conceptCount ?? rawPlan?.conceptCount ?? legacyConceptCount);
  const concepts = normalizeConcepts(plan, project, emphasisKeywords, defaultBackgroundColor, conceptCount);
  const normalizedCopySuggestions = {
    headlines: strArray(copySuggestions.headlines),
    subCopies: strArray(copySuggestions.subCopies),
    ctas: strArray(copySuggestions.ctas)
  };
  const copyHierarchy = normalizeCopyHierarchy(plan, normalizedCopySuggestions, emphasisKeywords);
  const copyValidation =
    plan.copyValidation && typeof plan.copyValidation === 'object'
      ? plan.copyValidation
      : validateCopyHierarchy(copyHierarchy, normalizeCopyConstraints(formData));

  const assetUsagePlan = objArray(plan.assetUsagePlan, normalizeAssetUsagePlanItem);
  // Legacy cached plans (generated before this feature existed) never have
  // assetValidation — recompute it client-side from the same formData that
  // was used to generate the plan, same fallback pattern as copyValidation.
  const assetValidation =
    plan.assetValidation && typeof plan.assetValidation === 'object'
      ? plan.assetValidation
      : validateAssetUsagePlan(assetUsagePlan, formData.requiredAssets);
  const productionInfo = normalizeProductionInfo(plan, formData);
  const requestSummary = normalizeRequestSummary({
    plan,
    formData,
    productionInfo,
    copyHierarchy,
    copySuggestions: normalizedCopySuggestions,
    copyValidation,
    assetUsagePlan
  });

  const normalized = {
    conceptCount,
    project,
    palette,
    title: str(plan.title, project.title),
    summary: str(plan.summary, project.subtitle),
    requestSummary,
    concepts,
    summaryRows: normalizeSummaryRows(plan, concepts, defaultBackgroundColor),
    projectOverview: {
      title: str(projectOverview.title, '프로젝트 개요'),
      content: str(projectOverview.content, plan.summary)
    },
    goals: strArray(plan.goals),
    meetingSummary: strArray(plan.meetingSummary),
    brandConcept: {
      concept: str(brandConcept.concept),
      description: str(brandConcept.description),
      keywords: strArray(brandConcept.keywords)
    },
    targetAudience: objArray(plan.targetAudience, (item) => ({
      name: str(item.name),
      needs: str(item.needs),
      message: str(item.message)
    })),
    differentiation: objArray(plan.differentiation, (item) => ({
      title: str(item.title),
      description: str(item.description)
    })),
    contentStrategy: objArray(plan.contentStrategy, (item) => ({
      title: str(item.title),
      description: str(item.description)
    })),
    visualDirection: {
      mood: normalizeSummaryPhrase(visualDirection.mood, 25),
      description: normalizeDesignDirection(visualDirection.description),
      imageKeywords: uniqueMeaningfulPhrases(strArray(visualDirection.imageKeywords).map((item) => normalizeSummaryPhrase(item, 25))).slice(0, 3)
    },
    toneAndManner: strArray(plan.toneAndManner),
    copySuggestions: normalizedCopySuggestions,
    copyHierarchy,
    copyValidation,
    sections: objArray(plan.sections, (item, index) => ({
      order: Number.isFinite(item.order) ? item.order : index + 1,
      name: str(item.name),
      purpose: str(item.purpose),
      content: str(item.content)
    })),
    marketingStrategy: objArray(plan.marketingStrategy, (item) => ({
      channel: str(item.channel),
      strategy: str(item.strategy)
    })),
    priorities: objArray(plan.priorities, (item, index) => ({
      priority: Number.isFinite(item.priority) ? item.priority : index + 1,
      task: str(item.task),
      reason: str(item.reason)
    })),
    expectedEffects: strArray(plan.expectedEffects),
    productionInfo,
    brandInfo: normalizeBrandInfo(plan, formData),
    assetUsagePlan,
    assetValidation
  };

  devLog('normalizeProposal() done', { conceptCount: normalized.concepts.length });
  return normalized;
};
