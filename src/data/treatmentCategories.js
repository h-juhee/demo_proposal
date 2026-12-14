const createEmptyCategoryDefault = (id, label) => ({
  id,
  label,
  targetAudience: [],
  differentiationPoints: [],
  contentStrategy: [],
  visualDirection: [],
  toneAndManner: [],
  strategyPrinciples: [],
  goals: [],
  brandConcept: '',
  conceptDirections: [],
  prohibitedClaims: [],
  requiredFactKeys: []
});

export const TREATMENT_CATEGORIES = {
  orthodontics: { id: 'orthodontics', label: '교정' },
  implant: { id: 'implant', label: '임플란트' },
  prosthodontics: { id: 'prosthodontics', label: '보철' },
  aesthetic: { id: 'aesthetic', label: '심미치료' },
  oralSurgery: { id: 'oralSurgery', label: '구강외과' },
  conservative: { id: 'conservative', label: '보존치료' },
  periodontal: { id: 'periodontal', label: '잇몸치료' },
  pediatric: { id: 'pediatric', label: '소아치과' },
  general: { id: 'general', label: '일반진료' }
};

export const CATEGORY_DEFAULTS = {
  orthodontics: {
    ...createEmptyCategoryDefault('orthodontics', '교정'),
    targetAudience: ['치열이나 교합 고민이 있는 환자', '장기 치료 과정의 신뢰와 관리를 중시하는 환자'],
    differentiationPoints: ['진단 기반의 개인별 치료 방향 안내', '심미성과 기능을 함께 고려하는 상담'],
    contentStrategy: ['진단과 상담 과정을 단계별로 설명한다', '치료 중 관리와 내원 흐름을 쉽게 안내한다'],
    visualDirection: ['정돈된 치열 이미지와 상담 장면 중심 구성', '밝고 신뢰감 있는 진료실 톤'],
    toneAndManner: ['신뢰감', '전문적', '차분함', '명확함'],
    strategyPrinciples: ['정밀 진단의 필요성을 먼저 설명한다', '치료 기간이나 결과를 단정하지 않는다'],
    goals: ['교정 상담 문의 유도', '치료 과정에 대한 불안 완화'],
    brandConcept: '정밀한 진단과 꾸준한 관리로 완성하는 교정 상담',
    conceptDirections: ['진단 중심의 신뢰 콘셉트', '치료 과정 안내 콘셉트'],
    prohibitedClaims: ['빠른 교정 보장', '통증 없는 교정', '완벽한 치열 완성', '최단 기간 교정'],
    requiredFactKeys: ['교정 장치 종류', '진단 장비 보유 여부', '교정 담당 의료진 정보', '전후 증례 사용 가능 여부']
  },
  implant: {
    ...createEmptyCategoryDefault('implant', '임플란트'),
    targetAudience: ['치아 상실로 저작 불편을 겪는 환자', '치료 전 안전성과 계획을 중시하는 환자'],
    differentiationPoints: ['구강 상태를 고려한 진단 기반 치료 계획', '치료 과정과 사후 관리에 대한 충분한 설명'],
    contentStrategy: ['진단, 식립, 보철, 관리 흐름을 명확하게 설명한다', '치료 결정 전 확인해야 할 요소를 안내한다'],
    visualDirection: ['진단 화면, 상담 장면, 안정감 있는 의료진 이미지 중심', '과도한 수술 장면보다 설명형 비주얼 사용'],
    toneAndManner: ['신뢰감', '안정감', '전문적', '정직함'],
    strategyPrinciples: ['가능 여부보다 진단과 계획을 먼저 강조한다', '결과 보장이나 과장 표현을 피한다'],
    goals: ['임플란트 상담 문의 유도', '치료 과정에 대한 막연한 불안 완화'],
    brandConcept: '상태를 먼저 살피고 계획하는 임플란트 상담',
    conceptDirections: ['진단 우선 콘셉트', '보호자 안심 콘셉트', '치료 과정 설명 콘셉트'],
    prohibitedClaims: ['당일 임플란트 가능 단정', '평생 사용 보장', '통증 없는 임플란트', '부작용 없는 치료', '100% 성공'],
    requiredFactKeys: ['임플란트 시스템 또는 재료 정보', 'CT 등 진단 장비 보유 여부', '뼈이식 가능 여부', '수면 치료 가능 여부', '당일 임플란트 가능 여부']
  },
  prosthodontics: createEmptyCategoryDefault('prosthodontics', '보철'),
  aesthetic: {
    ...createEmptyCategoryDefault('aesthetic', '심미치료'),
    targetAudience: ['치아 색상이나 형태가 고민인 환자', '자연스러운 미소 개선을 원하는 환자'],
    differentiationPoints: ['자연스러운 인상을 고려한 심미 상담', '개인 치아 상태와 얼굴 이미지를 함께 살피는 접근'],
    contentStrategy: ['개인별 치아 상태에 따라 치료 방향이 달라짐을 안내한다', '과도한 변화보다 자연스러운 조화를 강조한다'],
    visualDirection: ['밝고 깨끗한 미소 이미지', '자연스러운 인상 중심 비주얼'],
    toneAndManner: ['세련됨', '부드러움', '자연스러움', '신뢰감'],
    strategyPrinciples: ['심미 개선을 결과 보장처럼 표현하지 않는다', '진단과 상담 필요성을 유지한다'],
    goals: ['심미 상담 문의 유도', '자연스러운 개선 기대감 형성'],
    brandConcept: '나에게 어울리는 자연스러운 미소 상담',
    conceptDirections: ['자연스러운 미소 콘셉트', '이미지 조화 콘셉트'],
    prohibitedClaims: ['완벽한 미소', '연예인 치아 보장', '무삭제 단정', '하루 완성 단정', '영구 지속 보장'],
    requiredFactKeys: ['제공 가능한 세부 심미 치료', '미백 가능 여부', '라미네이트 가능 여부', '사용 재료 또는 브랜드', '전후 증례 사용 가능 여부']
  },
  oralSurgery: createEmptyCategoryDefault('oralSurgery', '구강외과'),
  conservative: createEmptyCategoryDefault('conservative', '보존치료'),
  periodontal: createEmptyCategoryDefault('periodontal', '잇몸치료'),
  pediatric: createEmptyCategoryDefault('pediatric', '소아치과'),
  general: createEmptyCategoryDefault('general', '일반진료')
};
