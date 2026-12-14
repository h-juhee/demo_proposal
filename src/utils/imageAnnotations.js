// CONCEPT 카드 이미지 위 주석(화살표/사각형 강조 박스/텍스트 라벨) 데이터 헬퍼.
// 좌표와 크기는 항상 이미지 컨테이너 기준 퍼센트(0~100)로 저장한다 — 화면 크기나
// 내보내기 크기가 달라져도 위치가 크게 틀어지지 않도록 하기 위함.
//
// 배열의 순서 자체가 z-order다(뒤 인덱스일수록 위에 그려진다) — 편집기와 카드
// 렌더러(ImageAnnotationOverlay) 모두 항상 배열 순서 그대로 그려서 "앞으로/뒤로"
// 조작이 두 화면에서 동일하게 보이게 한다.

export const ANNOTATION_TYPES = ['arrow', 'box', 'text', 'pen'];
export const ANNOTATION_TEXT_MAX_LENGTH = 100;

// One image-selection rule for cards, details, and DOM-based exports.
export const resolveConceptImage = (concept = {}) => {
  const candidates = [
    ['annotatedImageUrl', concept.annotatedImageUrl, true],
    ['previewUrl', concept.previewUrl, false],
    ['imageUrl', concept.imageUrl, false]
  ];
  const [field, url, includesAnnotations] = candidates.find(([, value]) =>
    typeof value === 'string' && value.trim()
  ) || ['', '', false];

  return { field, url: typeof url === 'string' ? url.trim() : '', includesAnnotations };
};

// 사이트 전체의 차분한 카드형 톤(흰 카드·연한 베이지 라인·네이비 포인트)에 맞춘
// 팔레트 — 원색 위주(빨강/주황/보라/검정)를 걷어내고 네이비/블루/코랄/그린/그레이
// 다섯 톤으로 줄였다. 속성 패널의 색상 스와치로도 그대로 재사용한다.
export const DEFAULT_ANNOTATION_COLOR = '#4A7CE0';
export const DEFAULT_PEN_COLOR = '#E8735F';
export const ANNOTATION_COLOR_PRESETS = ['#1B2F6C', '#4A7CE0', '#E8735F', '#3FA672', '#7A756B'];
export const DEFAULT_TEXT_COLOR = '#1F2937';
export const DEFAULT_TEXT_BG_COLOR = '#FFFFFF';
export const TEXT_BG_COLOR_PRESETS = ['#FFFFFF', '#F5F2EC', '#1B2F6C', '#4A7CE0'];

export const MIN_BOX_SIZE = 4;
export const MIN_STROKE_WIDTH = 1;
export const MAX_STROKE_WIDTH = 12;
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 120;
export const MIN_CORNER_RADIUS = 0;
export const MAX_CORNER_RADIUS = 32;
export const TEXT_CHIP_CORNER_RADIUS = 999; // 캡슐(pill) 형태 고정값 — 사용자 조절 대상 아님

const MAX_ANNOTATIONS_PER_CONCEPT = 30;
const PLACEMENT_JITTER_STEPS = 6;
const PLACEMENT_JITTER_STEP_PERCENT = 4;

const clamp = (value, min, max, fallback) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
};

const isValidColor = (value) => typeof value === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(value.trim());
const toColor = (value, fallback) => (isValidColor(value) ? value.trim() : fallback);
const toBool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);

// 드래그/리사이즈 도중에도 항상 같은 규칙으로 값을 정리하도록 normalizeImageAnnotations와
// 동일한 clamp 규칙을 내보낸다 — 위치는 0~100%, 박스 크기는 최소 4%, 화살표 delta는
// 컨테이너 밖으로 과도하게 벗어나지 않게 -95~95% 범위로 제한한다.
export const clampAnnotationPosition = (value) => clamp(value, 0, 100, 0);
export const clampBoxSize = (value) => clamp(value, MIN_BOX_SIZE, 100, MIN_BOX_SIZE);
export const clampArrowDelta = (value) => clamp(value, -95, 95, 0);
export const clampStrokeWidth = (value) => clamp(value, MIN_STROKE_WIDTH, MAX_STROKE_WIDTH, 3);
export const clampFontSize = (value) => clamp(value, MIN_FONT_SIZE, MAX_FONT_SIZE, 15);
export const clampCornerRadius = (value) => clamp(value, MIN_CORNER_RADIUS, MAX_CORNER_RADIUS, 8);
export const clampOpacity = (value) => clamp(value, 0, 1, 0.12);
export const clampPenOpacity = (value) => clamp(value, 0.1, 1, 1);

export const resizeTextAnnotationForFont = (annotation = {}, requestedFontSize) => {
  const currentFontSize = clampFontSize(annotation.fontSize);
  const fontSize = clampFontSize(requestedFontSize);
  const ratio = fontSize / currentFontSize;

  return {
    fontSize,
    width: clampBoxSize((annotation.width || 22) * ratio),
    height: clampBoxSize((annotation.height || 12) * ratio)
  };
};

export const getAnnotationRenderScale = (referenceWidth, renderedWidth) =>
  Number(referenceWidth) > 0 && Number(renderedWidth) > 0 ? Number(renderedWidth) / Number(referenceWidth) : 1;

export const normalizePenPoints = (points) => {
  if (!Array.isArray(points)) return [];
  const normalized = points
    .slice(0, 1600)
    .map((value) => clamp(value, 0, 100, 0));
  return normalized.length % 2 === 0 ? normalized : normalized.slice(0, -1);
};

// Konva Transformer가 내놓는 회전값은 음수/360 초과로 튈 수 있어 항상 0~360 범위로 감아준다.
export const clampRotation = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const normalized = num % 360;
  return normalized < 0 ? normalized + 360 : normalized;
};

// 줄바꿈은 라벨 레이아웃을 깨뜨릴 수 있어 공백으로 접고, 길이를 강하게 제한한다.
// HTML은 항상 React text node로만 렌더링되므로(overlay 컴포넌트 참고) 별도의
// 태그 이스케이프 처리는 필요 없다 — 여기서는 길이만 정리한다.
export const sanitizeAnnotationText = (value) =>
  String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .slice(0, ANNOTATION_TEXT_MAX_LENGTH);

// 복제(Ctrl/Cmd+D, 플로팅 툴바)에서도 같은 규칙의 id가 필요해 외부에 노출한다.
export const createAnnotationId = () => `ann-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

// 박스 반투명 배경 등에서 편집기(Konva)와 결과 카드(DOM/CSS) 양쪽이 항상 같은
// 색을 계산하도록 공유하는 유틸 — 하나만 고치면 두 렌더러가 함께 맞는다.
export const hexToRgba = (hex, opacity) => {
  const value = String(hex || '').replace('#', '');
  const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Number.isFinite(opacity) ? opacity : 1})`;
};

export const ARROW_SVG_VIEW_BOX = '0 0 100 100';

export const buildPercentArrowGeometry = (annotation) => {
  const x = Number(annotation?.x) || 0;
  const y = Number(annotation?.y) || 0;
  return {
    width: '100%',
    height: '100%',
    viewBox: ARROW_SVG_VIEW_BOX,
    x1: `${x}%`,
    y1: `${y}%`,
    x2: `${x + (Number(annotation?.width) || 0)}%`,
    y2: `${y + (Number(annotation?.height) || 0)}%`
  };
};

// 새 오브젝트는 캔버스 중앙 부근에 추가하되, 연속으로 추가할 때 완전히 겹치지
// 않도록 기존 오브젝트 개수에 따라 대각선으로 살짝 어긋난 위치에 놓는다.
export const createDefaultAnnotation = (type, existingCount = 0) => {
  const id = createAnnotationId();
  const step = (Math.max(0, existingCount) % PLACEMENT_JITTER_STEPS) * PLACEMENT_JITTER_STEP_PERCENT;

  if (type === 'arrow') {
    return {
      id,
      type: 'arrow',
      x: clampAnnotationPosition(38 + step),
      y: clampAnnotationPosition(53 + step),
      width: 24,
      height: -6,
      color: DEFAULT_ANNOTATION_COLOR,
      strokeWidth: 3,
      dash: false
    };
  }

  if (type === 'box') {
    return {
      id,
      type: 'box',
      x: clampAnnotationPosition(35 + step),
      y: clampAnnotationPosition(38 + step),
      width: 30,
      height: 24,
      rotation: 0,
      color: DEFAULT_ANNOTATION_COLOR,
      strokeWidth: 3,
      dash: false,
      fillEnabled: false,
      fillOpacity: 0.12,
      cornerRadius: 8
    };
  }

  if (type === 'pen') {
    return {
      id,
      type: 'pen',
      points: [],
      color: DEFAULT_PEN_COLOR,
      strokeWidth: 3,
      opacity: 1
    };
  }

  return {
    id,
    type: 'text',
    x: clampAnnotationPosition(42 + step),
    y: clampAnnotationPosition(47 + step),
    width: 22,
    height: 12,
    rotation: 0,
    text: '문구 입력',
    color: DEFAULT_TEXT_COLOR,
    fontSize: 15,
    bold: true,
    bgEnabled: true,
    bgColor: DEFAULT_TEXT_BG_COLOR
  };
};

// 신뢰할 수 없는 소스(과거 저장값 등)에서 온 값도 항상 안전한 도형만 그려지도록
// 타입/좌표/색상/텍스트 길이를 여기서 한 번에 정리한다. 과거(스타일 필드가 없던
// 시절) 저장값도 그대로 통과시켜 지금 기본값으로 채워 넣는다.
export const normalizeImageAnnotations = (list) => {
  if (!Array.isArray(list)) return [];

  return list
    .filter((item) => item && typeof item === 'object' && ANNOTATION_TYPES.includes(item.type))
    .slice(0, MAX_ANNOTATIONS_PER_CONCEPT)
    .map((item, index) => {
      const base = {
        id: typeof item.id === 'string' && item.id ? item.id : `ann-legacy-${index}-${createAnnotationId()}`,
        type: item.type,
        x: clamp(item.x, 0, 100, 40),
        y: clamp(item.y, 0, 100, 40),
        referenceWidth: clamp(item.referenceWidth, 0, 10000, 0),
        referenceHeight: clamp(item.referenceHeight, 0, 10000, 0)
      };

      if (item.type === 'pen') {
        return {
          id: base.id,
          type: 'pen',
          points: normalizePenPoints(item.points),
          color: toColor(item.color, DEFAULT_PEN_COLOR),
          strokeWidth: clampStrokeWidth(item.strokeWidth),
          opacity: clampPenOpacity(item.opacity)
        };
      }

      if (item.type === 'box') {
        return {
          ...base,
          width: clamp(item.width, 4, 100, 24),
          height: clamp(item.height, 4, 100, 18),
          rotation: clampRotation(item.rotation),
          color: toColor(item.color, DEFAULT_ANNOTATION_COLOR),
          strokeWidth: clampStrokeWidth(item.strokeWidth),
          dash: toBool(item.dash, false),
          fillEnabled: toBool(item.fillEnabled, false),
          fillOpacity: clampOpacity(item.fillOpacity),
          cornerRadius: clampCornerRadius(item.cornerRadius)
        };
      }

      if (item.type === 'arrow') {
        const width = clamp(item.width, -95, 95, 20);
        const height = clamp(item.height, -95, 95, -15);
        return {
          ...base,
          width: width || 20,
          height: height || -15,
          color: toColor(item.color, DEFAULT_ANNOTATION_COLOR),
          strokeWidth: clampStrokeWidth(item.strokeWidth),
          dash: toBool(item.dash, false)
        };
      }

      return {
        ...base,
        width: clamp(item.width, MIN_BOX_SIZE, 100, 22),
        height: clamp(item.height, MIN_BOX_SIZE, 100, 12),
        text: sanitizeAnnotationText(item.text) || '문구 입력',
        rotation: clampRotation(item.rotation),
        color: toColor(item.color, DEFAULT_TEXT_COLOR),
        fontSize: clampFontSize(item.fontSize),
        bold: toBool(item.bold, true),
        bgEnabled: toBool(item.bgEnabled, true),
        bgColor: toColor(item.bgColor, DEFAULT_TEXT_BG_COLOR)
      };
    });
};

// Konva Stage를 이미지로 내보낼 수 있는 구조만 미리 준비해 둔다 — 지금 저장 흐름은
// annotations 배열(벡터 데이터) 그대로 커밋되므로 이 함수를 호출하지 않아도 기존
// 저장/HTML 내보내기는 전혀 영향을 받지 않는다. 추후 "이미지로 내보내기" 같은
// 기능이 필요해지면 모달의 stageRef.current를 그대로 넘겨 바로 사용할 수 있다.
export const exportAnnotatedStageImage = (stage, options = {}) => {
  if (!stage || typeof stage.toDataURL !== 'function') {
    return { ok: false, error: 'Stage가 준비되지 않았습니다.' };
  }

  // 과도한 pixelRatio는 기존 이미지 용량 정책과 충돌할 수 있어 상한을 둔다.
  const pixelRatio = clamp(options.pixelRatio, 0.5, 2, 1);

  try {
    const dataUrl = stage.toDataURL({ pixelRatio, mimeType: options.mimeType || 'image/png' });
    return { ok: true, dataUrl };
  } catch {
    // 외부 이미지가 crossOrigin 없이 로드되어 캔버스가 오염(tainted)된 경우 등
    // toDataURL이 SecurityError를 던질 수 있다 — 앱이 죽지 않도록 여기서 흡수한다.
    return { ok: false, error: '이미지를 내보낼 수 없습니다. (외부 이미지의 CORS 제한일 수 있어요)' };
  }
};
