import { CUSTOM_PROJECT_TYPE, resolveProjectType as resolveProjectTypeValue } from './projectTypes.js';
import { getPrintStatusLabel } from './printStatus.js';

const withFallback = (value, fallback) => {
  const text = String(value ?? '').trim();
  return text ? { text, isFallback: false } : { text: fallback, isFallback: true };
};

export const buildBasicInfoSummaryFields = (formData = {}) => {
  const projectTypeLabel =
    resolveProjectTypeValue(formData) ||
    (formData.projectType === CUSTOM_PROJECT_TYPE ? '프로젝트 유형 미선택' : '');
  const brandAvailability =
    formData.hasBI === true
      ? { text: '있음', isFallback: false }
      : formData.hasBI === false
        ? { text: '없음', isFallback: false }
        : { text: '미선택', isFallback: true };

  return [
    { key: 'hospitalName', label: '병원명', ...withFallback(formData.hospitalName, '병원명 미입력') },
    { key: 'projectType', label: '프로젝트 유형', ...withFallback(projectTypeLabel, '프로젝트 유형 미선택') },
    { key: 'displaySize', label: '규격/사이즈', ...withFallback(formData.displaySize, '규격 미선택') },
    { key: 'printStatus', label: '출력 여부', ...withFallback(getPrintStatusLabel(formData.isPrintNeeded), '미선택') },
    { key: 'medicalReview', label: '의료광고 검수', ...withFallback(formData.medicalAdReviewStatus, '미선택') },
    { key: 'existingRelation', label: '기존 작업물 연계', ...withFallback(formData.existingDesignRelation, '미선택') },
    { key: 'brandAvailability', label: '브랜드 자료 유무', ...brandAvailability },
    { key: 'actualUseDate', label: '사용일', ...withFallback(formData.actualUseDate, '미정') },
    { key: 'desiredCompletionDate', label: '희망 완료일', ...withFallback(formData.desiredCompletionDate, '미정') }
  ];
};
