// Registry of production specs (publish medium/size/unit/print flag) by product type.
// Project types in src/utils/projectTypePresets.js reference these keys so
// changing a project type can refresh the internal production fields together.
export const PRODUCT_SIZE_PRESETS = {
  '블로그 스킨': { medium: '네이버 블로그', width: 3000, height: 900, unit: 'px', isPrint: false },
  '네이버 플레이스 이미지': { medium: '네이버 플레이스', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '네이버 플레이스 예약 이미지': { medium: '네이버 플레이스 예약', width: 1000, height: 750, unit: 'px', isPrint: false },
  '오시는 길': { medium: '온라인 안내 이미지', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '진료시간 안내': { medium: '온라인 안내 이미지', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '카드뉴스 네이버형': { medium: '네이버 콘텐츠', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '카드뉴스 인스타그램형': { medium: '인스타그램', width: 1080, height: 1350, unit: 'px', isPrint: false },
  '홈페이지 팝업': { medium: '홈페이지', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '인스타그램 임상 전·후': { medium: '인스타그램', width: 1080, height: 1350, unit: 'px', isPrint: false },
  '채용공고': { medium: '온라인 채용 채널', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '온라인 배너': { medium: '온라인 광고/홈페이지', width: 1920, height: 600, unit: 'px', isPrint: false },
  '홈페이지 의료진 약력 가로': { medium: '홈페이지', width: 3840, height: 2160, unit: 'px', isPrint: false },
  '홈페이지 의료진 약력 세로': { medium: '홈페이지', width: 2160, height: 3840, unit: 'px', isPrint: false },
  '진료일정 팝업': { medium: '온라인 팝업', width: 1080, height: 1080, unit: 'px', isPrint: false },
  '진료일정 A4': { medium: '원내 A4 안내문', width: 2480, height: 3508, unit: 'px', isPrint: true },
  '진료일정 가로 DID': { medium: '원내 DID', width: 3840, height: 2160, unit: 'px', isPrint: false },
  '진료일정 세로 DID': { medium: '원내 DID', width: 2160, height: 3840, unit: 'px', isPrint: false },
  '랜딩페이지': { medium: '웹 랜딩페이지', width: 1920, height: '변동', unit: 'px', isPrint: false },

  '이벤트 시안': { medium: '원내 게시/출력', width: '', height: '', unit: '', isPrint: true },
  '개원 인사문': { medium: '원내/오프라인 인쇄물', width: '', height: '', unit: '', isPrint: true },
  'X배너': { medium: '원내 게시', width: 600, height: 1800, unit: 'mm', isPrint: true },
  '전단지': { medium: '오프라인 배포', width: 210, height: 297, unit: 'mm', isPrint: true },
  '임상 증례북': { medium: '인쇄 책자', width: 210, height: 297, unit: 'mm', isPrint: true },
  '상담자료': { medium: '상담용 인쇄물', width: 210, height: 297, unit: 'mm', isPrint: true },
  '안내 책자': { medium: '원내 비치', width: 148, height: 210, unit: 'mm', isPrint: true },
  '체어 모니터': { medium: '체어 모니터', width: 1920, height: 1080, unit: 'px', isPrint: false },
  '회전형 책자': { medium: '원내 비치', width: 210, height: 210, unit: 'mm', isPrint: true },
  'POP': { medium: '원내 POP', width: 210, height: 297, unit: 'mm', isPrint: true },
  '현수막': { medium: '오프라인 게시', width: '', height: '', unit: '', isPrint: true },
  '리플렛': { medium: '원내 비치/오프라인 배포', width: '', height: '', unit: '', isPrint: true },
  '쿠폰': { medium: '오프라인 배포', width: '', height: '', unit: '', isPrint: true },
  '수가표': { medium: '원내 안내/상담', width: '', height: '', unit: '', isPrint: true },
  '기타': { medium: '', width: '', height: '', unit: 'mm', isPrint: false }
};

export const getProductSizePreset = (productType) => PRODUCT_SIZE_PRESETS[productType] || null;
