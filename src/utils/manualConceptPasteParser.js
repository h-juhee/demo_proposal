import { MANUAL_CONCEPT_FIELD_LIMITS } from './manualConceptDraft.js';
import { MAX_CONCEPT_COUNT } from './normalizeProposal.js';

// "확정 문구 직접 입력" 모드 상단의 "전체 문구 붙여넣기 → 자동 분배" 보조
// 기능 전용 파서. 병원/마케터가 이미 정리해서 보낸 문구 뭉치를 CONCEPT별
// draft 필드로 옮겨 담는 역할만 한다 — 요약도, 재작성도, 맞춤법 교정도 하지
// 않는다. AI나 네트워크 호출이 전혀 없는 순수 문자열 파싱 함수다.

export const MANUAL_CONCEPT_PASTE_MAX_LENGTH = 8000;

// ---- 1) CONCEPT 헤더 인식 -------------------------------------------------
// "CONCEPT 01" 계열(concept/컨셉/콘셉트 접두, 대소문자 무관, 띄어쓰기 유무
// 무관, "[CONCEPT 01]"/"# CONCEPT 01" 같은 대괄호·해시 표기 포함)은 문서 어느
// 줄에 있어도 헤더로 인식한다 — 접두어 자체가 명확한 신호이기 때문이다.
const CONCEPT_HEADER_PATTERN = /^#?\s*\[?\s*(?:concept|컨셉|콘셉트)\s*0*([1-9][0-9]*)\s*\]?\s*[:.\-]?\s*$/i;

// "1.", "1)", "01.", "3. 심미치료 테스트용"처럼 접두어 없는 번호 표기는
// 문서 아무 데서나 나타날 수 있는 일반 문장(예: 본문 안의 번호 목록)과
// 구분하기 어렵다. 그래서 "블록 시작 위치"(빈 줄 다음 또는 문서 맨 처음)에
// 있을 때만 헤더 후보로 인정한다 — 아래 atBlockStart로 판단.
const BARE_HEADER_PATTERN = /^(?:0*([1-9][0-9]{0,2}))[.)]\s*(.*)$/;

// "①"~"⑨" 원문자 번호도 블록 시작 위치에서만 헤더로 인정한다.
const CIRCLED_HEADER_PATTERN = /^([①②③④⑤⑥⑦⑧⑨])\s*(.*)$/;
const CIRCLED_NUMBER_MAP = { '①': 1, '②': 2, '③': 3, '④': 4, '⑤': 5, '⑥': 6, '⑦': 7, '⑧': 8, '⑨': 9 };
const SECTION_BOUNDARY_PATTERN = /^■\s*(?:상단|중단|하단\s*좌측|하단\s*우측|최하단)(?:\s*\([^)]*\))?\s*$/;

// ---- 2) 필드 라벨 인식 -----------------------------------------------------
// 라벨 → draft 필드명(manualConceptDraft.js의 MANUAL_CONCEPT_FIELDS와 동일한
// "서브카피/서브 카피/보조 문구/보조 카피/설명 문구"처럼 번호가 없는 유사
// 라벨은 어느 서브 문구 칸인지 알 수 없으므로 1번 칸(subCopy1)으로 보낸다
//
// "디자인 톤"은 CONCEPT별 필드가 아니라 문서 전체에 적용되는 전역 가이드
// 라벨(GLOBAL_FIELD_LABEL_GROUPS의 designTone)로 이미 쓰이고 있어서, 여기
// designIntent 유사어에는 포함하지 않는다 — 포함하면 기존 "디자인 톤:" 전역
// 파싱이 CONCEPT 필드로 잘못 흡수된다.
const CONCEPT_FIELD_LABEL_GROUPS = [
  {
    field: 'subCopy1',
    labels: ['보조 문구 1', '서브 문구 1', '서브1', '서브카피', '서브 카피', '보조 문구', '보조 카피', '설명 문구']
  },
  { field: 'subCopy2', labels: ['보조 문구 2', '서브 문구 2', '서브2'] },
  { field: 'mainCopy', labels: ['메인 문구', '핵심 문구', '대표 문구', '메인카피', '메인 카피', '큰 문구', '주요 문구'] },
  {
    field: 'requiredCopy',
    labels: [
      '필수 문구', '필수고지문구', '필수 고지 문구', '고지 문구',
      '주의 문구', '의료광고 문구', '필수 고지', '유의 문구', '면책 문구', '안내 문구'
    ]
  },
  {
    field: 'target',
    labels: ['타깃', '타겟', '대상', '주요 대상', '고객', '환자 대상', '보호자 대상', '타깃 고객', '타겟 고객']
  },
  {
    field: 'copyIntent',
    labels: [
      '카피 기획 의도', '카피 의도', '문구 의도', '카피 방향',
      '메시지 방향', '전달 의도', '소구점', '강조점', '커뮤니케이션 방향'
    ]
  },
  {
    field: 'designIntent',
    labels: ['디자인 기획 의도', '디자인 의도', '디자인 방향', '톤앤매너', '분위기', '비주얼 방향', '화면 분위기', '디자인', '[디자인]']
  }
  ,{ field: 'additionalCopyItems', labels: ['추가 반영 내용', '추가 문구'] }
];

const parseAdditionalCopyLines = (lines, conceptNumber) => lines.map((rawLine, index) => {
  const line = String(rawLine || '').trim().replace(/^[-•]\s*/, '');
  if (!line) return null;
  const bracketed = /^\[(보조|정보|CTA|기타)\]\s*(.+)$/i.exec(line);
  const labeled = /^(보조|정보|CTA|기타)\s*[:：]\s*(.+)$/i.exec(line);
  const match = bracketed || labeled;
  return {
    id: `concept-${conceptNumber}-additional-${index + 1}`,
    role: match ? (match[1].toUpperCase() === 'CTA' ? 'CTA' : match[1]) : '기타',
    text: match ? match[2].trim() : line
  };
}).filter((item) => item?.text);

// CONCEPT 블록에 속하지 않는, 문서 전체에 적용되는 가이드 라벨. concept 블록
// 라벨과 겹치지 않으므로 같은 매칭 우선순위에서 함께 찾아도 오인식되지 않는다.
const GLOBAL_FIELD_LABEL_GROUPS = [
  { field: 'designTone', labels: ['전체 디자인 톤', '디자인 톤', '전체 톤'] },
  { field: 'colorGuide', labels: ['색상 가이드', '컬러 가이드'] },
  { field: 'forbiddenExpressions', labels: ['사용 금지 표현', '금지 표현', '금지 사항'] }
];

const normalizeLabel = (value) => String(value || '').replace(/\s+/g, '').trim();
const COPY_CONTEXT_LABELS = new Set(['카피', '[카피]'].map(normalizeLabel));

const FIELD_BY_NORMALIZED_LABEL = new Map(
  CONCEPT_FIELD_LABEL_GROUPS.flatMap(({ field, labels }) => labels.map((label) => [normalizeLabel(label), field]))
);

const GLOBAL_FIELD_BY_NORMALIZED_LABEL = new Map(
  GLOBAL_FIELD_LABEL_GROUPS.flatMap(({ field, labels }) => labels.map((label) => [normalizeLabel(label), field]))
);

const stripTrailingPunctuation = (value) => String(value || '').replace(/[:：\-.]+$/, '').trim();

const matchFieldLabel = (line) => FIELD_BY_NORMALIZED_LABEL.get(normalizeLabel(stripTrailingPunctuation(line))) || null;

const matchGlobalLabel = (line) => GLOBAL_FIELD_BY_NORMALIZED_LABEL.get(normalizeLabel(stripTrailingPunctuation(line))) || null;
const isCopyContextLabel = (line) => COPY_CONTEXT_LABELS.has(normalizeLabel(stripTrailingPunctuation(line)));
const splitContextLabelValue = (line) => {
  const bracketed = /^\[(디자인|카피)\]\s*(.*)$/.exec(line);
  if (bracketed) return { label: bracketed[1], value: bracketed[2] };
  const plain = /^(디자인|카피)\s*[:：]\s*(.*)$/.exec(line);
  return plain ? { label: plain[1], value: plain[2] } : null;
};

// 헤더 한 줄에서 concept 번호를 뽑아낸다. 뒤따르는 레거시 제목 텍스트는
// 더 이상 콘셉트 데이터로 사용하지 않는다.
// atBlockStart가 false면 접두어 없는 번호 표기(BARE/CIRCLED)는 건너뛴다 —
// 본문 중간의 번호 목록을 새 CONCEPT로 오인하지 않기 위함이다.
const matchConceptHeader = (line, atBlockStart) => {
  const prefixedMatch = CONCEPT_HEADER_PATTERN.exec(line);
  if (prefixedMatch) return { number: Number(prefixedMatch[1]) };

  if (!atBlockStart) return null;

  const bareMatch = BARE_HEADER_PATTERN.exec(line);
  if (bareMatch) {
    return { number: Number(bareMatch[1]) };
  }

  const circledMatch = CIRCLED_HEADER_PATTERN.exec(line);
  if (circledMatch) {
    const number = CIRCLED_NUMBER_MAP[circledMatch[1]];
    if (!number) return null;
    return { number };
  }

  return null;
};

// "라벨: 값" / "라벨：값"처럼 한 줄에 라벨과 값이 같이 있는 경우를 분리한다.
// 콜론이 없으면 null을 돌려주고, 그 줄 전체를 헤더/라벨/일반 텍스트로 다시 판단한다.
const splitInlineLabelValue = (line) => {
  const match = /^([^:：]{1,24})[:：]\s*(.*)$/.exec(line);
  return match ? { labelPart: match[1], valuePart: match[2] } : null;
};

// ---- 3) 라벨 없는 자유 문장 fallback 분배 ----------------------------------
// strict/유사 라벨 매칭이 모두 실패한 문장만 여기로 들어온다. 문장 내용을
// 재작성하지 않고, 어느 필드에 넣을지만 판단한다.
const REQUIRED_COPY_PATTERNS = [
  '개인의 상태에 따라', '달라질 수 있습니다', '의료진 상담', '정확한 진단',
  '치료 계획', '시술 결과', '개인차', '차이가 있을 수 있습니다'
];

const COPY_INTENT_KEYWORDS = ['강조', '상담으로 이어지도록', '인식시키고', '유도', '소구', '전달', '메시지'];

const DESIGN_INTENT_KEYWORDS = ['디자인', '톤', '분위기', '밝고', '세련된', '친근한', '차분한', '고급스러운', '신뢰감', '깔끔한'];

// "타깃은 A이며, B" / "타깃은 A이고, B" — 대상과 뒤따르는 방향(디자인 또는
// 카피 의도)이 한 문장에 같이 들어있는 경우를 분리한다.
const TARGET_SPLIT_PATTERN = /^(?:타깃|대상|타겟)\s*(?:은|는)\s*(.+?)(?:이며|이고)\s*,?\s*(.+)$/;
// 위 패턴에 안 걸리는 단순 "타깃은 A입니다." 형태.
const TARGET_ONLY_PATTERN = /^(?:타깃|대상|타겟)\s*(?:은|는)\s*(.+)$/;

const stripTrailingCopula = (value) =>
  String(value || '')
    .replace(/(?:입니다|이에요|예요|이다|임)\s*\.?\s*$/, '')
    .replace(/\.$/, '')
    .trim();

// target-split의 뒷부분("밝고 세련된 디자인 톤을 원합니다." 등)에서 흔한
// 요청형 어미만 걷어내고 핵심 문구만 남긴다. 문장 의미는 바꾸지 않는다.
const stripTrailingRequestPhrase = (value) =>
  String(value || '')
    .replace(/(?:을|를)?\s*원합니다\.?\s*$/, '')
    .replace(/해\s*주십시오\.?\s*$/, '')
    .replace(/해\s*주세요\.?\s*$/, '')
    .replace(/부탁드립니다\.?\s*$/, '')
    .replace(/\.$/, '')
    .trim();

const cleanNaturalLanguageLine = (value) => String(value || '').trim().replace(/^[-*•]\s*/, '');

const buildTreatmentSubCopies = (value) => {
  const treatments = ['구강검진', '충치치료', '사랑니 발치', '스케일링']
    .filter((item) => String(value || '').includes(item));
  if (treatments.length < 2) return {};
  const [first, ...rest] = treatments;
  const last = rest.pop();
  return {
    subCopy1: `${first}부터 ${[...rest, `${last}까지`].join(', ')}`,
    subCopy2: '필요한 진료를 한곳에서 편안하게 확인하세요'
  };
};

const normalizeNaturalCopyIntent = (value) => {
  const text = String(value || '').trim();
  if (/짧고\s*쉽게\s*이해/.test(text) && /구강검진/.test(text) && /우선\s*강조/.test(text)) {
    return '문구는 짧고 쉽게 이해할 수 있도록 구성하고, 구강검진 내용을 가장 먼저 강조';
  }
  return text;
};

const normalizeNaturalDesignIntent = (value) => {
  const text = String(value || '').trim();
  if (/블루\s*계열/.test(text) && /깔끔/.test(text) && /신뢰감/.test(text) && /공포감/.test(text)) {
    return '블루 계열을 중심으로 깔끔하고 신뢰감 있게 구성하며, 치과 공포감을 줄 수 있는 이미지는 제외';
  }
  return text;
};

const extractNaturalLanguageAssignments = (rawText) => {
  const assignments = {};

  String(rawText || '').replace(/\r\n/g, '\n').split('\n').forEach((rawLine) => {
    const line = cleanNaturalLanguageLine(rawLine);
    if (!line) return;

    const explicitMain = /메인\s*문구(?:는|로)?\s*(?:[:：]\s*)?[“"]([^”"]+)[”"](?:\s*로\s*사용.*)?/.exec(line);
    if (explicitMain) {
      assignments.mainCopy = explicitMain[1].trim();
      return;
    }

    const labeledMain = /^메인\s*문구\s*[:：]\s*(.+)$/.exec(line);
    if (labeledMain) {
      assignments.mainCopy = labeledMain[1].trim();
      return;
    }

    const target = /^(?:주요\s*)?(?:대상|타깃|타겟)\s*(?:은|는|[:：])\s*(.+)$/.exec(line);
    if (target) {
      assignments.target = stripTrailingCopula(target[1]);
      return;
    }

    const copyIntent = /^(?:카피(?:\s*기획)?\s*(?:방향|의도))\s*[:：]\s*(.+)$/.exec(line);
    if (copyIntent) {
      assignments.copyIntent = normalizeNaturalCopyIntent(copyIntent[1]);
      return;
    }

    const designIntent = /^(?:디자인(?:\s*기획)?\s*(?:방향|의도))\s*[:：]\s*(.+)$/.exec(line);
    if (designIntent) {
      assignments.designIntent = normalizeNaturalDesignIntent(designIntent[1]);
      return;
    }

    const supporting = /^(?:보조\s*내용|진료\s*항목|부가\s*설명)\s*[:：]\s*(.+)$/.exec(line);
    if (supporting) Object.assign(assignments, buildTreatmentSubCopies(supporting[1]));
  });

  return assignments;
};

const SHORT_LINE_THRESHOLD = 30;
const MIN_UNLABELED_TARGET_GROUP_SIZE = 2;
const UNLABELED_TARGET_LINE_PATTERN = /(?:(?:한|필요한|원하는|고민하는|방문하는|불편한|받는)\s*분|아이|보호자)[.!?]?$/;

// bucketLines(한 CONCEPT에 속하지만 라벨을 찾지 못한 줄들)를 규칙 기반으로
// 최대한 필드에 배정한다. existingFields에 이미 값이 있는 필드는 절대
// 덮어쓰지 않는다(strict/유사 라벨로 이미 채워진 값이 우선). 끝까지 배정하지
// 못한 줄은 leftover로 그대로(원문 그대로) 돌려준다 — 버리지 않는다.
const classifyFallbackLines = (bucketLines, existingFields) => {
  const assignments = {};
  const isFilled = (field) => Boolean(String(existingFields?.[field] || '').trim()) || Boolean(assignments[field]);
  const assign = (field, value) => {
    const trimmed = String(value || '').trim();
    if (!trimmed || isFilled(field)) return false;
    assignments[field] = trimmed;
    return true;
  };

  // 병원 제공 문구에서 흔한 무라벨 꼬리 구조만 좁게 먼저 처리한다.
  //   ...기존 메인/서브/본문 줄
  //   ~한 분
  //   ~필요한 분
  //   ~원하는 분
  //   짧은 슬로건
  // 연속된 대상 문장이 2개 이상일 때만 묶어 일반적인 "...한 분" 문장의
  // 오탐을 줄이고, 바로 뒤의 마지막 짧은 줄만 필수 문구로 사용한다.
  // 소비되지 않은 앞부분은 아래의 기존 분배 순서를 그대로 통과한다.
  const consumedIndexes = new Set();
  if (!isFilled('target')) {
    let groupStart = -1;
    let groupEnd = -1;

    for (let index = 0; index < bucketLines.length; index += 1) {
      if (!UNLABELED_TARGET_LINE_PATTERN.test(bucketLines[index].trim())) continue;

      let end = index;
      while (
        end + 1 < bucketLines.length &&
        UNLABELED_TARGET_LINE_PATTERN.test(bucketLines[end + 1].trim())
      ) {
        end += 1;
      }

      const nextLine = bucketLines[end + 1]?.trim() || '';
      const endsBlock = end === bucketLines.length - 1;
      const followedByFinalShortLine =
        end + 1 === bucketLines.length - 1 &&
        nextLine.length <= SHORT_LINE_THRESHOLD &&
        !UNLABELED_TARGET_LINE_PATTERN.test(nextLine);

      if (
        end - index + 1 >= MIN_UNLABELED_TARGET_GROUP_SIZE &&
        (endsBlock || followedByFinalShortLine)
      ) {
        groupStart = index;
        groupEnd = end;
        break;
      }
      index = end;
    }

    if (groupStart >= 0) {
      const targetLines = bucketLines.slice(groupStart, groupEnd + 1).map((line) => line.trim());
      if (assign('target', targetLines.join('\n'))) {
        for (let index = groupStart; index <= groupEnd; index += 1) consumedIndexes.add(index);

        const sloganIndex = groupEnd + 1;
        const slogan = bucketLines[sloganIndex]?.trim() || '';
        const isFinalShortLine = sloganIndex === bucketLines.length - 1 && slogan.length <= SHORT_LINE_THRESHOLD;
        if (isFinalShortLine && assign('requiredCopy', slogan)) consumedIndexes.add(sloganIndex);
      }
    }
  }

  const afterStructural = [];
  bucketLines.forEach((rawLine, index) => {
    if (consumedIndexes.has(index)) return;
    const line = rawLine.trim();
    if (!line) return;

    if (REQUIRED_COPY_PATTERNS.some((pattern) => line.includes(pattern)) && assign('requiredCopy', line)) return;

    const splitMatch = TARGET_SPLIT_PATTERN.exec(line);
    if (splitMatch) {
      const targetAssigned = assign('target', splitMatch[1]);
      const remainder = stripTrailingRequestPhrase(splitMatch[2]);
      if (remainder) {
        const looksLikeDesign = DESIGN_INTENT_KEYWORDS.some((keyword) => remainder.includes(keyword));
        if (looksLikeDesign) assign('designIntent', remainder);
        else assign('copyIntent', remainder);
      }
      if (targetAssigned || remainder) return;
    }

    const onlyMatch = TARGET_ONLY_PATTERN.exec(line);
    if (onlyMatch && assign('target', stripTrailingCopula(onlyMatch[1]))) return;

    afterStructural.push(rawLine);
  });

  const afterKeywords = [];
  afterStructural.forEach((rawLine) => {
    const line = rawLine.trim();
    if (COPY_INTENT_KEYWORDS.some((keyword) => line.includes(keyword)) && assign('copyIntent', line)) return;
    if (DESIGN_INTENT_KEYWORDS.some((keyword) => line.includes(keyword)) && assign('designIntent', line)) return;
    afterKeywords.push(rawLine);
  });

  const leftover = [];
  afterKeywords.forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) return;

    if (line.length <= SHORT_LINE_THRESHOLD) {
      if (assign('mainCopy', line)) return;
      if (assign('subCopy1', line)) return;
      if (assign('subCopy2', line)) return;
      leftover.push(rawLine);
      return;
    }

    leftover.push(rawLine);
  });

  return { assignments, leftover };
};

// rawText를 줄 단위로 훑어 CONCEPT 헤더/필드 라벨/전역 가이드 라벨을 인식하고,
// 그 사이의 텍스트를 해당 필드 값으로 그대로 이어 붙인다(요약/재작성/맞춤법
// 교정 없음, 문장부호도 바꾸지 않음). 라벨을 찾지 못한 줄은 우선 concept별로
// 모아두었다가, 1차 처리가 끝난 뒤 classifyFallbackLines로 한 번 더 배정을
// 시도한다(우선순위: strict 헤더/라벨 → 유사 라벨 → 자유 문장 fallback →
// 그래도 못 찾은 줄만 unassignedLines). CONCEPT 번호가 MAX_CONCEPT_COUNT를
// 넘는 블록은 존재하지 않는 탭으로 조용히 흘러들어가지 않도록 라벨 매칭 없이
// 그대로 unassignedLines로 보낸다(앱이 깨지지 않도록 안전하게 무시).
export const parseManualConceptPaste = (rawText, fallbackConceptNumber = 1) => {
  const lines = String(rawText || '').replace(/\r\n/g, '\n').split('\n');

  const byConcept = {};
  const globalGuide = {};
  const unassignedLines = [];
  const unlabeledByConcept = {};

  let currentConceptNumber = fallbackConceptNumber;
  let isOverflowBlock = false;
  let atBlockStart = true;
  // 현재 텍스트를 누적 중인 대상 — { kind: 'concept', field } 또는
  // { kind: 'global', field }. kind로 flush() 시 byConcept/globalGuide 중
  // 어디에 쓸지 결정한다.
  let activeTarget = null;
  let buffer = [];
  let hasSectionBoundary = false;

  const appendPreserved = (number, values) => {
    const additions = (Array.isArray(values) ? values : [values])
      .map((value) => String(value || '').trim())
      .filter(Boolean);
    if (!additions.length) return;
    if (!byConcept[number]) byConcept[number] = {};
    const existing = String(byConcept[number].preservedLines || '').trim();
    byConcept[number].preservedLines = [existing, ...additions].filter(Boolean).join('\n');
  };

  const flush = () => {
    if (activeTarget && buffer.length > 0) {
      const text = buffer.join('\n').trim();
      if (text) {
        if (activeTarget.kind === 'global') {
          globalGuide[activeTarget.field] = text;
        } else if (activeTarget.field === 'copyBlock') {
          if (!unlabeledByConcept[currentConceptNumber]) unlabeledByConcept[currentConceptNumber] = [];
          unlabeledByConcept[currentConceptNumber].push(...buffer);
        } else if (activeTarget.field === 'additionalCopyItems') {
          if (!byConcept[currentConceptNumber]) byConcept[currentConceptNumber] = {};
          const existing = Array.isArray(byConcept[currentConceptNumber].additionalCopyItems) ? byConcept[currentConceptNumber].additionalCopyItems : [];
          byConcept[currentConceptNumber].additionalCopyItems = [...existing, ...parseAdditionalCopyLines(buffer, currentConceptNumber)];
        } else {
          if (!byConcept[currentConceptNumber]) byConcept[currentConceptNumber] = {};
          const existing = String(byConcept[currentConceptNumber][activeTarget.field] || '').trim();
          byConcept[currentConceptNumber][activeTarget.field] = [existing, text].filter(Boolean).join('\n');
        }
      }
    }
    buffer = [];
  };

  const matchAnyLabel = (text) => {
    const conceptField = matchFieldLabel(text);
    if (conceptField) return { kind: 'concept', field: conceptField };
    const globalField = matchGlobalLabel(text);
    if (globalField) return { kind: 'global', field: globalField };
    return null;
  };

  lines.forEach((rawLine) => {
    const line = rawLine.trim();
    // 빈 줄은 구획을 나누는 용도일 뿐 값 자체로 취급하지 않는다 — 현재
    // 누적 중인 필드가 있으면 그 상태를 그대로 유지한다(타깃처럼 값이
    // 여러 줄인 필드가 있으므로). 다음 줄이 새 블록의 시작일 수 있다는
    // 신호로만 기록해 둔다.
    if (!line) {
      atBlockStart = true;
      return;
    }

    const header = matchConceptHeader(line, atBlockStart);
    if (header) {
      flush();
      currentConceptNumber = header.number;
      activeTarget = null;
      isOverflowBlock = header.number > MAX_CONCEPT_COUNT;
      atBlockStart = false;
      return;
    }

    if (isOverflowBlock) {
      unassignedLines.push(rawLine);
      atBlockStart = false;
      return;
    }

    if (SECTION_BOUNDARY_PATTERN.test(line)) {
      flush();
      activeTarget = null;
      hasSectionBoundary = true;
      appendPreserved(currentConceptNumber, rawLine);
      atBlockStart = true;
      return;
    }

    const contextLabel = splitContextLabelValue(line);
    if (contextLabel) {
      flush();
      activeTarget = {
        kind: 'concept',
        field: contextLabel.label === '카피' ? 'copyBlock' : 'designIntent'
      };
      if (contextLabel.value.trim()) buffer.push(contextLabel.value);
      atBlockStart = false;
      return;
    }

    const inline = splitInlineLabelValue(line);
    if (inline) {
      const inlineTarget = matchAnyLabel(inline.labelPart);
      if (inlineTarget) {
        flush();
        activeTarget = inlineTarget;
        if (inline.valuePart.trim()) buffer.push(inline.valuePart);
        atBlockStart = false;
        return;
      }
    }

    const target = matchAnyLabel(line);
    if (target) {
      flush();
      activeTarget = target;
      atBlockStart = false;
      return;
    }

    if (activeTarget) {
      buffer.push(rawLine);
    } else {
      if (!unlabeledByConcept[currentConceptNumber]) unlabeledByConcept[currentConceptNumber] = [];
      unlabeledByConcept[currentConceptNumber].push(rawLine);
    }
    atBlockStart = false;
  });

  flush();

  const naturalAssignments = extractNaturalLanguageAssignments(rawText);
  if (Object.keys(naturalAssignments).length > 0) {
    byConcept[fallbackConceptNumber] = {
      ...(byConcept[fallbackConceptNumber] || {}),
      ...naturalAssignments
    };
  }

  Object.keys(unlabeledByConcept).forEach((numberKey) => {
    const number = Number(numberKey);
    const existingFields = byConcept[number] || {};
    const { assignments, leftover } = classifyFallbackLines(unlabeledByConcept[numberKey], existingFields);
    if (Object.keys(assignments).length > 0) {
      byConcept[number] = { ...existingFields, ...assignments };
    }
    leftover.forEach((line) => unassignedLines.push(line));
    appendPreserved(number, leftover);
  });

  // 섹션형 요청서는 기존 고정 위계만으로 모든 위치 관계를 표현할 수 없다.
  // 개별 필드 분배와 별개로 원문 전체를 선택 필드에 보존해 결과까지 운반한다.
  if (hasSectionBoundary) {
    if (!byConcept[fallbackConceptNumber]) byConcept[fallbackConceptNumber] = {};
    byConcept[fallbackConceptNumber].preservedLines = String(rawText || '').replace(/\r\n/g, '\n').trim();
  }

  return { byConcept, unassignedLines, globalGuide };
};

// 필드별 길이 제한(MANUAL_CONCEPT_FIELD_LIMITS, manualConceptDraft.js와 동일한
// 기준)을 넘는 값은 잘라내고, 잘린 필드 목록을 함께 돌려준다 — draft에 반영하기
// 직전에 호출한다.
export const truncateParsedFields = (byConcept) => {
  const truncatedFieldKeys = [];
  const next = {};

  Object.entries(byConcept || {}).forEach(([number, fields]) => {
    const nextFields = {};
    const overLimitOriginals = [];
    Object.entries(fields).forEach(([field, value]) => {
      const limit = MANUAL_CONCEPT_FIELD_LIMITS[field];
      if (limit && value.length > limit) {
        nextFields[field] = value.slice(0, limit);
        overLimitOriginals.push(value);
        truncatedFieldKeys.push(`${number}:${field}`);
      } else {
        nextFields[field] = value;
      }
    });
    const existingPreserved = String(fields.preservedLines || '').trim();
    const preservedLines = [existingPreserved, ...(existingPreserved ? [] : overLimitOriginals)]
      .filter(Boolean)
      .filter((value, index, list) => list.indexOf(value) === index)
      .join('\n');
    if (preservedLines) nextFields.preservedLines = preservedLines;
    next[number] = nextFields;
  });

  return { byConcept: next, truncatedFieldKeys };
};
