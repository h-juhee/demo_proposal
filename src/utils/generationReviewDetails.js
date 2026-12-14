export const buildGenerationReviewAssetDetails = (formData) => {
  const requiredAssets = Array.isArray(formData.requiredAssets) ? formData.requiredAssets : [];
  const brandAssets = Array.isArray(formData.brandAssets) ? formData.brandAssets : [];

  return {
    relationLabel: formData.existingDesignRelation
      ? `기존 작업물 연계 ${formData.existingDesignRelation}`
      : '기존 작업물 연계 미선택',
    brandAvailabilityLabel: `브랜드 자료 ${formData.hasBI === true ? '있음' : '없음'}`,
    requiredAssetLabel: requiredAssets.length ? `등록 소재 ${requiredAssets.length}개` : '',
    brandAssetLabel: brandAssets.length ? `첨부 브랜드 자료 ${brandAssets.length}개` : ''
  };
};
