export const MIN_CONCEPT_COUNT = 1;
// There is no product-level upper limit. Keep the exported constant for the
// manual-input and payload sanitizers that validate concept numbers.
export const MAX_CONCEPT_COUNT = Number.MAX_SAFE_INTEGER;

export const normalizeConceptCount = (value, fallback = MIN_CONCEPT_COUNT) => {
  const text = String(value ?? '').trim();
  const parsed = Number(text);
  return /^\d+$/.test(text) && Number.isSafeInteger(parsed) && parsed >= MIN_CONCEPT_COUNT
    ? parsed
    : fallback;
};

export const resolveStoredConceptCount = (data) => {
  if (data?.conceptCount !== undefined && data?.conceptCount !== null) return normalizeConceptCount(data.conceptCount);
  return normalizeConceptCount(Array.isArray(data?.concepts) ? data.concepts.length : 0);
};
