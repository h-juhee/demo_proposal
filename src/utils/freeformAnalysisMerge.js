import { COPY_PRIORITY_VALUES } from './copyConstraints.js';
import { KEYWORD_GROUP_KEYS, KEYWORD_GROUP_DEFS, BRAND_TONE_ALIAS_MAP } from './keywordUtils.js';
import { classifyExistingDesignRelation } from './existingDesignRelation.js';
import { classifyMedicalAdReviewStatus } from './medicalAdReviewStatus.js';

// Shared by InputForm.jsx's manual "AI로 항목 정리하기" button and App.jsx's
// generate-button-triggered auto analysis (see handleGenerate) so both call
// sites merge analyze-freeform results into formData the same way instead of
// maintaining two copies of the same rules.

// AI 통합 입력 분석 결과를 기존 formData 필드에 병합하는 규칙.
// 짧은 텍스트 필드는 기존 값이 있으면 그대로 두고, 비어 있을 때만 채운다.
const mergeShortText = (current, incoming) => {
  const currentText = String(current || '').trim();
  if (currentText) return current;
  return String(incoming || '').trim();
};

// 여러 줄로 입력되는 텍스트 필드는 기존 줄을 유지한 채, 이미 있는 줄과
// 겹치지 않는 AI 결과만 새 줄로 추가한다(기존 값을 지우거나 덮어쓰지 않음).
const mergeListText = (current, incoming) => {
  const currentText = String(current || '');
  const incomingText = String(incoming || '').trim();
  if (!incomingText) return currentText;

  const existingLines = currentText.split('\n').map((line) => line.trim()).filter(Boolean);
  const normalize = (line) => line.toLowerCase().replace(/\s+/g, '');
  const existingNormalized = new Set(existingLines.map(normalize));
  const newLines = incomingText
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((line) => !existingNormalized.has(normalize(line)));

  if (!newLines.length) return currentText;
  return [...existingLines, ...newLines].join('\n');
};

// copyPriority는 select 값이라 텍스트 병합이 불가능하다 — 사용자가 아직
// 기본값(ai)에서 바꾸지 않았고 AI가 유효한 값을 제안했을 때만 반영한다.
const mergeEmphasisItem = (current, incoming) => {
  if (current && current !== 'ai') return current;
  return COPY_PRIORITY_VALUES.has(incoming) ? incoming : current;
};

const DETECTED_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const mergeDateField = (current, incoming) => {
  const currentText = String(current || '').trim();
  if (currentText) return current;
  const incomingText = typeof incoming === 'string' ? incoming.trim() : '';
  return DETECTED_DATE_PATTERN.test(incomingText) ? incomingText : currentText;
};

const FREEFORM_NEED_CHECK_MAX_ITEMS = 5;
const sanitizeFreeformNeedCheck = (value) => {
  const list = Array.isArray(value) ? value : [];
  const seen = new Set();
  const result = [];

  for (const item of list) {
    if (result.length >= FREEFORM_NEED_CHECK_MAX_ITEMS) break;
    if (typeof item !== 'string') continue;
    const text = item.trim();
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
  }

  return result;
};

// treatmentService/marketingGoal도 brandTone과 같은 방식(정확 일치 alias)으로
// AI 원문 표현을 keywordGroups의 추천 옵션 문구로 정규화한다.
const TREATMENT_SERVICE_ALIAS_MAP = {
  '임플란트 치료': '임플란트',
  '투명 교정': '투명교정',
  '사랑니 발치': '사랑니발치'
};

const MARKETING_GOAL_ALIAS_MAP = {
  신환유입: '신환 유입',
  상담전환: '상담 전환',
  검색유입: '검색 유입',
  지역검색: '지역 검색',
  리뷰관리: '리뷰 관리',
  '원장님 전문성': '원장 전문성'
};

const GROUP_ALIAS_MAPS = {
  brandTone: BRAND_TONE_ALIAS_MAP,
  treatmentService: TREATMENT_SERVICE_ALIAS_MAP,
  marketingGoal: MARKETING_GOAL_ALIAS_MAP
};

// 공백/줄바꿈 차이만 있는 키워드를 동일한 것으로 취급하기 위한 비교용 정규화.
const normalizeKeywordForMatch = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, '');

// AI 응답이 배열이든(["신뢰감","프리미엄"]) 쉼표로 구분된 문자열이든("신뢰감, 프리미엄")
// 안전하게 개별 키워드 배열로 분리한다.
const splitAiKeywordValue = (value) => {
  const values = Array.isArray(value) ? value : [value];
  return values
    .flatMap((entry) => String(entry ?? '').split(/[\n,、，;；]+/))
    .map((item) => item.trim())
    .filter(Boolean);
};

// AI가 키워드 뒤에 사용자의 요청 문구("~중심으로 보여주세요" 등)를 그대로 붙여
// 반환하는 경우, 쉼표 분리만으로는 그 요청 문구가 하나의 조각에 그대로 남는다.
// 알려진 연결어/종결 표현을 만나면 그 지점에서 잘라 실제 키워드만 남긴다.
const KEYWORD_TAIL_MARKERS = [
  '중심으로', '위주로', '중점으로', '중심의', '위주의',
  '강조하고', '강조해', '강조하고 싶', '보여주세요', '보여주시',
  '표시해주세요', '표시해주시', '구성해주세요', '구성해주시',
  '해주세요', '해 주세요', '해주시', '해 주시',
  '부탁드립니다', '바랍니다', '하고 싶습니다', '하고싶습니다'
];

const TRAILING_PARTICLES = ['으로', '로', '을', '를', '이', '가', '은', '는', '과', '와', '도', '만', '의'];

const stripTrailingParticle = (value) => {
  for (const particle of TRAILING_PARTICLES) {
    if (value.length > particle.length && value.endsWith(particle)) {
      return value.slice(0, -particle.length).trim();
    }
  }
  return value;
};

const stripKeywordTail = (value) => {
  let earliestIndex = -1;
  KEYWORD_TAIL_MARKERS.forEach((marker) => {
    const idx = value.indexOf(marker);
    if (idx !== -1 && (earliestIndex === -1 || idx < earliestIndex)) earliestIndex = idx;
  });
  const cut = earliestIndex === -1 ? value : value.slice(0, earliestIndex);
  return stripTrailingParticle(cut.trim());
};

// 진료/톤 키워드가 아니라 문장 조각(서술어·조사로 끝나는 절)인 경우 완전히
// 버린다 — 길이가 비정상적으로 길거나 흔한 문장 종결/수식 패턴을 포함하면
// 파편으로 간주한다. 정상적인 한국어 진료명/톤 표현은 대부분 16자 이내다.
const KEYWORD_FRAGMENT_MAX_LENGTH = 16;
const SENTENCE_FRAGMENT_PATTERN =
  /(습니다|합니다|입니다|싶습니다|해주세요|해 주세요|이라는|라는 점|하고 싶|것 같|같습니다|편한|이나요|일까요|해준다는|해 준다는)/;

const isLikelySentenceFragment = (value) =>
  value.length > KEYWORD_FRAGMENT_MAX_LENGTH || SENTENCE_FRAGMENT_PATTERN.test(value);

const dedupeKeywordList = (list) => {
  const seen = new Set();
  const result = [];
  list.forEach((item) => {
    const key = normalizeKeywordForMatch(item);
    if (!key || seen.has(key)) return;
    seen.add(key);
    result.push(item);
  });
  return result;
};

// AI가 뽑아낸 키워드를 keywordGroups[groupKey]의 추천 옵션과 대조해
// 정확히(공백/대소문자 무시) 일치하면 추천 알약(selected)으로, 아니면
// custom으로 분류한다. brandTone은 부분 문자열 alias 매칭도 추가로 시도한다
// (예: "신뢰할 수 있는" → "신뢰감").
export const classifyGroupKeywords = (groupKey, aiValue) => {
  const options = KEYWORD_GROUP_DEFS.find((group) => group.key === groupKey)?.options || [];
  const aliasMap = GROUP_ALIAS_MAPS[groupKey] || {};
  const optionByNormalized = new Map(options.map((option) => [normalizeKeywordForMatch(option), option]));
  const selected = [];
  const custom = [];

  splitAiKeywordValue(aiValue).forEach((splitValue) => {
    // 요청 문구가 키워드 뒤에 그대로 붙어 온 경우(예: "충치 치료를 중심으로
    // 보여주세요") 실제 키워드만 남기고, 그래도 문장 조각으로 보이면 버린다.
    const rawValue = stripKeywordTail(splitValue);
    if (!rawValue || isLikelySentenceFragment(rawValue)) return;

    const aliasValue = aliasMap[rawValue] || aliasMap[normalizeKeywordForMatch(rawValue)] || rawValue;
    const matchedOption = optionByNormalized.get(normalizeKeywordForMatch(aliasValue));

    if (matchedOption) {
      selected.push(matchedOption);
      return;
    }

    if (groupKey === 'brandTone') {
      const substringMatch = Object.entries(aliasMap)
        .sort((a, b) => b[0].length - a[0].length)
        .find(([aliasKeyword]) => rawValue.includes(aliasKeyword));
      if (substringMatch) {
        selected.push(substringMatch[1]);
        return;
      }
    }

    custom.push(rawValue);
  });

  return { selected: dedupeKeywordList(selected), custom: dedupeKeywordList(custom) };
};

// 기존 selected/custom은 그대로 유지한 채 AI 분류 결과만 중복 없이 추가하고,
// custom에 있던 키워드가 이번에 selected와 겹치게 되면 selected 쪽만 남긴다
// (같은 키워드가 추천 알약과 직접 추가 알약에 동시에 남지 않도록).
export const mergeKeywordGroupData = (currentGroup, groupKey, aiValue) => {
  const current = currentGroup || { selected: [], custom: [] };
  const classified = classifyGroupKeywords(groupKey, aiValue);

  const mergedSelected = dedupeKeywordList([...(current.selected || []), ...classified.selected]);
  const selectedNormalized = new Set(mergedSelected.map(normalizeKeywordForMatch));
  const mergedCustom = dedupeKeywordList([...(current.custom || []), ...classified.custom]).filter(
    (keyword) => !selectedNormalized.has(normalizeKeywordForMatch(keyword))
  );

  return { selected: mergedSelected, custom: mergedCustom };
};

export const flattenSelectedKeywords = (groups) =>
  KEYWORD_GROUP_KEYS.flatMap((key) => groups[key].selected);

// analyze-freeform 응답(fields)을 현재 formData 값과 병합해 formData에 바로
// 적용 가능한 patch 객체를 만든다. formData 자체는 변경하지 않는다(읽기 전용).
// freeformRequestText는 existingDesignRelation/medicalAdReviewStatus 분류에
// 쓰이는 자유입력 원문이다(fields에 포함되지 않는 클라이언트 전용 분류).
export const buildFreeformAnalysisPatch = (formData, freeformRequestText, fields = {}) => {
  const nextKeywordGroups = {
    ...formData.keywordGroups,
    brandTone: mergeKeywordGroupData(formData.keywordGroups.brandTone, 'brandTone', fields.brandTone),
    treatmentService: mergeKeywordGroupData(
      formData.keywordGroups.treatmentService,
      'treatmentService',
      fields.treatmentService
    ),
    marketingGoal: mergeKeywordGroupData(formData.keywordGroups.marketingGoal, 'marketingGoal', fields.marketingGoal)
  };
  // detectedSchedule이 없거나 객체가 아니면(예: 잘못된 응답) 아무 날짜도
  // 채우지 않는다 — mergeDateField가 빈 값으로 취급해 기존 값을 그대로 둔다.
  const detectedSchedule =
    fields.detectedSchedule && typeof fields.detectedSchedule === 'object' && !Array.isArray(fields.detectedSchedule)
      ? fields.detectedSchedule
      : {};

  const patch = {
    analysisCampaignBrief: {
      treatmentService: typeof fields.treatmentService === 'string' ? fields.treatmentService.trim() : '',
      targetProfile: typeof fields.targetProfile === 'string' ? fields.targetProfile.trim() : '',
      marketingGoal: typeof fields.marketingGoal === 'string' ? fields.marketingGoal.trim() : '',
      brandTone: typeof fields.brandTone === 'string' ? fields.brandTone.trim() : '',
      colorGuide: typeof fields.colorGuide === 'string' ? fields.colorGuide.trim() : '',
      requiredInformation: typeof fields.requiredInformation === 'string' ? fields.requiredInformation.trim() : '',
      requiredNotice: typeof fields.requiredNotice === 'string' ? fields.requiredNotice.trim() : '',
      prohibitedExpressions: typeof fields.prohibitedExpressions === 'string' ? fields.prohibitedExpressions.trim() : '',
      meetingNotes: typeof fields.meetingNotes === 'string' ? fields.meetingNotes.trim() : ''
    },
    hospitalName: mergeShortText(formData.hospitalName, fields.hospitalName),
    brandTone: mergeShortText(formData.brandTone, fields.brandTone),
    colorGuide: mergeShortText(formData.colorGuide, fields.colorGuide),
    treatment: mergeShortText(formData.treatment, fields.treatmentService),
    designPurpose: mergeShortText(formData.designPurpose, fields.marketingGoal),
    // targetProfile은 원문에 없는 내용을 추측하지 않는 짧은 텍스트라 다른
    // 필드와 동일한 "비어 있을 때만 채운다" 규칙(mergeShortText)을 그대로
    // 재사용한다. null/undefined/배열/객체 등 잘못된 타입은 여기서 걸러
    // 빈 문자열로 취급한다.
    targetProfile: mergeShortText(
      formData.targetProfile,
      typeof fields.targetProfile === 'string' ? fields.targetProfile : ''
    ),
    copyPriority: mergeEmphasisItem(formData.copyPriority, fields.emphasisItem),
    // These are explicit user-input fields. AI-extracted suggestions remain in
    // analysisCampaignBrief/requestSummary and must not rewrite the originals.
    requiredFacts: formData.requiredFacts || '',
    requiredNotices: mergeListText(formData.requiredNotices, fields.requiredNotice),
    prohibitedPhrases: mergeListText(formData.prohibitedPhrases, fields.prohibitedExpressions),
    existingDesignRelation:
      formData.existingDesignRelation || classifyExistingDesignRelation(freeformRequestText),
    medicalAdReviewStatus:
      formData.medicalAdReviewStatus || classifyMedicalAdReviewStatus(freeformRequestText),
    meetingNotes: formData.meetingNotes || '',
    desiredCompletionDate: mergeDateField(formData.desiredCompletionDate, detectedSchedule.desiredCompletionDate),
    actualUseDate: mergeDateField(formData.actualUseDate, detectedSchedule.actualUseDate),
    keywordGroups: nextKeywordGroups,
    selectedKeywords: flattenSelectedKeywords(nextKeywordGroups)
  };

  return { patch, needCheck: sanitizeFreeformNeedCheck(fields.needCheck) };
};
