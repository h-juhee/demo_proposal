export const PROPOSAL_HISTORY_KEY = 'portfolio:history:v1';
export const PROPOSAL_HISTORY_LIMIT = 20;

const cloneForStorage = (value) => JSON.parse(JSON.stringify(value, (key, item) => {
  if (key === 'file' || key === 'objectUrl') return undefined;
  if (typeof item === 'string' && item.startsWith('blob:')) return undefined;
  return item;
}));

const readRawHistory = (storage) => {
  try {
    const value = storage.getItem(PROPOSAL_HISTORY_KEY);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const normalizeIdentityPart = (value) => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();

const resolveProjectIdentity = (entry) =>
  entry?.formData?.customProjectType ||
  entry?.formData?.projectTypeOption ||
  entry?.formData?.projectType ||
  entry?.proposal?.projectType ||
  entry?.projectType ||
  '';

export const createProposalHistoryRecordKey = (entry) => {
  const hospital = normalizeIdentityPart(entry?.formData?.hospitalName || entry?.title);
  const project = normalizeIdentityPart(resolveProjectIdentity(entry));
  if (!hospital) return '';
  return `${hospital}::${project || '프로젝트 미지정'}`;
};

export const loadProposalHistory = (storage = window.localStorage) =>
  readRawHistory(storage)
    .filter((entry) => entry?.id && (entry?.proposal || entry?.builderStep === 'designer-guide'))
    .filter((entry, index, entries) => {
      const recordKey = entry.recordKey || createProposalHistoryRecordKey(entry);
      return !recordKey || entries.findIndex((candidate) =>
        (candidate.recordKey || createProposalHistoryRecordKey(candidate)) === recordKey
      ) === index;
    });

export const createProposalHistoryFingerprint = ({ formData, proposal, authorName, viewType, builderStep, isInputPanelOpen, hospitalLookup }) => {
  try {
    const serialized = JSON.stringify(cloneForStorage({
      formData,
      proposal,
      authorName,
      viewType,
      builderStep,
      isInputPanelOpen,
      hospitalLookup: hospitalLookup ? {
        selectedId: hospitalLookup.selectedId || '',
        selectedName: hospitalLookup.selectedName || ''
      } : null
    }));
    // Keep image data out of the stored change marker.
    let first = 2166136261;
    let second = 5381;
    for (let index = 0; index < serialized.length; index += 1) {
      const code = serialized.charCodeAt(index);
      first = Math.imul(first ^ code, 16777619);
      second = Math.imul(second, 33) ^ code;
    }
    return `v2:${serialized.length}:${first >>> 0}:${second >>> 0}`;
  } catch {
    return '';
  }
};

export const saveProposalHistoryEntry = (session, storage = window.localStorage, now = new Date()) => {
  const isDesignerDraft = session?.builderStep === 'designer-guide';
  if (!session?.proposal && !isDesignerDraft) return loadProposalHistory(storage);

  try {
    const snapshot = cloneForStorage(session);
    const fingerprint = createProposalHistoryFingerprint(snapshot);
    if (!fingerprint) return loadProposalHistory(storage);

    const current = readRawHistory(storage).map((entry) => ({
      ...entry, fingerprint: createProposalHistoryFingerprint(entry)
    }));
    if (current[0]?.fingerprint === fingerprint) return current;

    const timestamp = now.toISOString();
    const recordKey = createProposalHistoryRecordKey(snapshot);
    const entry = {
      id: `${timestamp}-${Math.random().toString(36).slice(2, 8)}`,
      savedAt: timestamp,
      title: String(snapshot.formData?.projectTitle || snapshot.formData?.hospitalName || '제목 없는 기획안').trim(),
      projectType: String(resolveProjectIdentity(snapshot)).trim(),
      authorName: String(snapshot.authorName || snapshot.formData?.marketerName || '').trim(),
      recordKey,
      fingerprint,
      ...snapshot
    };
    const next = [
      entry,
      ...current.filter((savedEntry) => {
        if (!recordKey) return true;
        return (savedEntry.recordKey || createProposalHistoryRecordKey(savedEntry)) !== recordKey;
      })
    ].slice(0, PROPOSAL_HISTORY_LIMIT);
    storage.setItem(PROPOSAL_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return loadProposalHistory(storage);
  }
};

export const removeProposalHistoryEntry = (id, storage = window.localStorage) => {
  const next = readRawHistory(storage).filter((entry) => entry.id !== id);
  try {
    storage.setItem(PROPOSAL_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Keep the UI usable even when browser storage is unavailable.
  }
  return next;
};
