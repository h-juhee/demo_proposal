const textOrFallback = (value, fallback = '-') => {
  const text = String(value ?? '').trim();
  return text || fallback;
};

const buildConceptSummaryRow = (concept, proposal) => ({
  number: concept.number,
  keyCopy: concept.copyHierarchyMain || concept.mainCopy || '-',
  target: Array.isArray(concept.targets) && concept.targets.length ? concept.targets.join('\n') : '-',
  backgroundColor: concept.backgroundColor || proposal.palette?.background || '-',
  designCore: concept.designCore || concept.copyIntent || concept.designIntent || '-',
  biCompliant: concept.biCompliant === true
});

// The concept list is canonical. Stored rows can preserve table-only edits,
// but they must never reduce the requested count or hide populated concepts.
export const reconcileSummaryRows = (proposal = {}) => {
  const concepts = Array.isArray(proposal.concepts) ? proposal.concepts : [];
  const storedRows = Array.isArray(proposal.summaryRows) ? proposal.summaryRows : [];

  if (!concepts.length) return storedRows;

  return concepts.map((concept, index) => {
    const fallback = buildConceptSummaryRow(concept, proposal);
    const stored = storedRows.find((row) => row?.number === concept.number) || storedRows[index] || {};

    return {
      ...fallback,
      ...stored,
      number: concept.number,
      keyCopy: textOrFallback(stored.keyCopy, fallback.keyCopy),
      target: textOrFallback(stored.target, fallback.target),
      backgroundColor: textOrFallback(stored.backgroundColor, fallback.backgroundColor),
      designCore: textOrFallback(stored.designCore, fallback.designCore),
      biCompliant: typeof stored.biCompliant === 'boolean' ? stored.biCompliant : fallback.biCompliant
    };
  });
};
