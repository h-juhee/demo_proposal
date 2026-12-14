// 최종 확인 모달에 넘길 formData 복사본을 만든다. structuredClone이나
// JSON.parse(JSON.stringify())는 File 객체(requiredAssets[].originalFile)를
// 손실시키거나(JSON) 불필요하게 복제하므로 쓰지 않는다 — 각 필드 타입에 맞춰
// 얕은 복사만 한다. File/Blob 자체는 모달에서 다시 쓰지 않는(읽기 전용 표시만
// 하는) 값이라 참조를 그대로 공유해도 안전하다.
export const cloneFormDataForReview = (formData = {}) => ({
  ...formData,
  keywordGroups: Object.fromEntries(
    Object.entries(formData.keywordGroups || {}).map(([key, group]) => [
      key,
      { selected: [...(group?.selected || [])], custom: [...(group?.custom || [])] }
    ])
  ),
  customKeywordInputs: { ...(formData.customKeywordInputs || {}) },
  selectedKeywords: [...(formData.selectedKeywords || [])],
  dimensions: (formData.dimensions || []).map((dimension) => ({ ...dimension })),
  requiredAssets: (formData.requiredAssets || []).map((asset) => ({ ...asset })),
  brandAssets: (formData.brandAssets || []).map((asset) => ({ ...asset }))
});
