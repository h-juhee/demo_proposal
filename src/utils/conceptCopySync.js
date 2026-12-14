const COPY_ALIAS_PAIRS = {
  mainCopy: 'copyHierarchyMain',
  copyHierarchyMain: 'mainCopy',
  subCopy1: 'copyHierarchySub1',
  copyHierarchySub1: 'subCopy1',
  subCopy2: 'copyHierarchySub2',
  copyHierarchySub2: 'subCopy2'
};

export const patchConceptField = (concept, field, value) => {
  const aliasField = COPY_ALIAS_PAIRS[field];
  return { ...concept, [field]: value, ...(aliasField ? { [aliasField]: value } : {}) };
};
