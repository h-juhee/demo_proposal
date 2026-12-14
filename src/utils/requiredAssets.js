// Shared constants and helpers for generated/imported required asset metadata.

export const ASSET_CATEGORY_OPTIONS = [
  { value: 'logo', label: '로고' },
  { value: 'medicalStaff', label: '의료진' },
  { value: 'facility', label: '시설·인테리어' },
  { value: 'equipment', label: '장비' },
  { value: 'treatment', label: '진료 관련' },
  { value: 'beforeAfter', label: '전후 사진' },
  { value: 'certification', label: '인증·수상' },
  { value: 'event', label: '이벤트' },
  { value: 'map', label: '위치·약도' },
  { value: 'brandGuide', label: '브랜드 가이드' },
  { value: 'other', label: '기타' }
];

export const ASSET_IMPORTANCE_OPTIONS = [
  { value: 'required', label: '반드시 사용' },
  { value: 'preferred', label: '가능하면 사용' },
  { value: 'reference', label: '참고용' }
];

export const ASSET_PLACEMENT_OPTIONS = [
  { value: 'main', label: '메인 영역' },
  { value: 'sub', label: '서브 영역' },
  { value: 'supporting', label: '보조 영역' },
  { value: 'notice', label: '안내·고지 영역' },
  { value: 'ai', label: 'AI가 추천' }
];

export const ASSET_RECOMMENDED_PLACEMENT_OPTIONS = ASSET_PLACEMENT_OPTIONS.filter((option) => option.value !== 'ai');

const toValueSet = (options) => new Set(options.map((option) => option.value));

export const ASSET_CATEGORY_VALUES = toValueSet(ASSET_CATEGORY_OPTIONS);
export const ASSET_IMPORTANCE_VALUES = toValueSet(ASSET_IMPORTANCE_OPTIONS);
export const ASSET_PLACEMENT_VALUES = toValueSet(ASSET_PLACEMENT_OPTIONS);
export const ASSET_RECOMMENDED_PLACEMENT_VALUES = toValueSet(ASSET_RECOMMENDED_PLACEMENT_OPTIONS);
const toLabelMap = (options) => Object.fromEntries(options.map((option) => [option.value, option.label]));

export const ASSET_CATEGORY_LABELS = toLabelMap(ASSET_CATEGORY_OPTIONS);
export const ASSET_IMPORTANCE_LABELS = toLabelMap(ASSET_IMPORTANCE_OPTIONS);
export const ASSET_PLACEMENT_LABELS = toLabelMap(ASSET_PLACEMENT_OPTIONS);

export const ASSET_ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'image/svg+xml'
]);

export const ASSET_MAX_COUNT = 20;
export const ASSET_DESCRIPTION_MAX_LENGTH = 500;
export const ASSET_ID_MAX_LENGTH = 100;

export const revokeAssetPreviewUrl = (asset) => {
  if (!asset?.previewUrl) return;
  try {
    URL.revokeObjectURL(asset.previewUrl);
  } catch {
    // Already revoked or not a blob: URL — nothing to clean up.
  }
};

export const buildAssetPayloadFields = (asset) => ({
  id: String(asset?.id || '').slice(0, ASSET_ID_MAX_LENGTH),
  category: ASSET_CATEGORY_VALUES.has(asset?.category) ? asset.category : 'other',
  importance: ASSET_IMPORTANCE_VALUES.has(asset?.importance) ? asset.importance : 'preferred',
  preferredPlacement: ASSET_PLACEMENT_VALUES.has(asset?.preferredPlacement) ? asset.preferredPlacement : 'ai',
  description: String(asset?.description || '').slice(0, ASSET_DESCRIPTION_MAX_LENGTH),
  mimeType: ASSET_ALLOWED_MIME_TYPES.has(asset?.mimeType) ? asset.mimeType : '',
  hasPreview: Boolean(asset?.previewUrl)
});

export const buildAssetSummary = (assets) => {
  const list = Array.isArray(assets) ? assets : [];
  const categories = Array.from(
    new Set(list.map((asset) => asset?.category).filter((category) => ASSET_CATEGORY_VALUES.has(category)))
  );
  return {
    totalCount: list.length,
    requiredCount: list.filter((asset) => asset?.importance === 'required').length,
    preferredCount: list.filter((asset) => asset?.importance === 'preferred').length,
    referenceCount: list.filter((asset) => asset?.importance === 'reference').length,
    categories
  };
};

export const createDefaultAssetValidation = () => ({
  valid: true,
  missingRequiredAssetIds: [],
  unplannedAssetIds: [],
  unknownAssetIds: [],
  duplicateAssetIds: [],
  invalidPlacementAssetIds: [],
  emptyUsageDescriptionAssetIds: []
});

export const validateAssetUsagePlan = (assetUsagePlan, requiredAssets) => {
  const plan = Array.isArray(assetUsagePlan) ? assetUsagePlan : [];
  const assets = Array.isArray(requiredAssets) ? requiredAssets : [];
  if (!assets.length && !plan.length) return createDefaultAssetValidation();

  const knownIds = new Set(assets.map((asset) => asset.id));
  const requiredIds = assets.filter((asset) => asset.importance === 'required').map((asset) => asset.id);

  const seenIds = new Set();
  const duplicateAssetIds = [];
  const unknownAssetIds = [];
  const invalidPlacementAssetIds = [];
  const emptyUsageDescriptionAssetIds = [];

  plan.forEach((item) => {
    const id = item?.assetId;
    if (!id) return;

    if (!knownIds.has(id)) {
      unknownAssetIds.push(id);
      return;
    }
    if (seenIds.has(id)) duplicateAssetIds.push(id);
    seenIds.add(id);

    if (!ASSET_RECOMMENDED_PLACEMENT_VALUES.has(item?.recommendedPlacement)) invalidPlacementAssetIds.push(id);
    if (!String(item?.usageDescription || '').trim()) emptyUsageDescriptionAssetIds.push(id);
  });

  const plannedIds = new Set(plan.map((item) => item?.assetId).filter(Boolean));
  const missingRequiredAssetIds = requiredIds.filter((id) => !plannedIds.has(id));
  const unplannedAssetIds = assets
    .filter((asset) => asset.importance === 'preferred' && !plannedIds.has(asset.id))
    .map((asset) => asset.id);

  return {
    valid:
      missingRequiredAssetIds.length === 0 &&
      unknownAssetIds.length === 0 &&
      duplicateAssetIds.length === 0 &&
      invalidPlacementAssetIds.length === 0 &&
      emptyUsageDescriptionAssetIds.length === 0,
    missingRequiredAssetIds: Array.from(new Set(missingRequiredAssetIds)),
    unplannedAssetIds: Array.from(new Set(unplannedAssetIds)),
    unknownAssetIds: Array.from(new Set(unknownAssetIds)),
    duplicateAssetIds: Array.from(new Set(duplicateAssetIds)),
    invalidPlacementAssetIds: Array.from(new Set(invalidPlacementAssetIds)),
    emptyUsageDescriptionAssetIds: Array.from(new Set(emptyUsageDescriptionAssetIds))
  };
};
