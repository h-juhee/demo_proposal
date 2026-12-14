const cleanId = (value) => typeof value === 'string' ? value.trim() : '';

export const ensureConceptIdentities = (concepts) => {
  const usedIds = new Set();
  return (Array.isArray(concepts) ? concepts : []).map((concept, index) => {
    const displayNumber = index + 1;
    const originalNumber = Number.isInteger(concept?.number) && concept.number > 0
      ? concept.number
      : 'missing';
    const preferredId = cleanId(concept?.id) || `concept-${displayNumber}-${originalNumber}`;
    let id = preferredId;
    let suffix = 2;
    while (usedIds.has(id)) {
      id = `${preferredId}-${suffix}`;
      suffix += 1;
    }
    usedIds.add(id);
    return { ...concept, id, number: displayNumber };
  });
};

export const ensureProposalConceptIdentities = (proposal) => {
  if (!proposal || typeof proposal !== 'object') return proposal;
  return { ...proposal, concepts: ensureConceptIdentities(proposal.concepts) };
};

export const findConceptById = (concepts, conceptId) =>
  (Array.isArray(concepts) ? concepts : []).find((concept) => concept.id === conceptId) || null;

export const updateConceptById = (concepts, conceptId, update) =>
  (Array.isArray(concepts) ? concepts : []).map((concept) =>
    concept.id === conceptId ? update(concept) : concept
  );
