export const CUSTOM_PROJECT_TYPE = '기타 · 직접 입력';

// 프로젝트 유형의 최종값을 계산하는 단일 지점. 드롭다운에서 "기타 · 직접
// 입력"을 선택했다면 customProjectType을, 아니면 projectType 자체를 쓴다.
// formData, payload, 결과 화면 등 프로젝트 유형을 쓰는 모든 곳이 이 함수만
// 거치도록 해 조건문이 여러 곳에 흩어지지 않게 한다.
export const resolveProjectType = (formData = {}) => {
  if (formData.projectType === CUSTOM_PROJECT_TYPE) {
    return String(formData.customProjectType || '').trim();
  }
  return String(formData.projectType || '').trim();
};
