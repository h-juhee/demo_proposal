export const PROPOSAL_AUTHOR_STORAGE_KEY = 'portfolio:author-name';

export const normalizeProposalAuthorName = (value) => String(value || '').trim();

export const resolveProposalAuthorName = ({ sessionAuthorName, marketerName, storedAuthorName } = {}) =>
  normalizeProposalAuthorName(sessionAuthorName) ||
  normalizeProposalAuthorName(marketerName) ||
  normalizeProposalAuthorName(storedAuthorName);

export const syncProposalAuthorFromMarketer = (authorName, marketerName, authorEditedByUser) =>
  authorEditedByUser
    ? authorName
    : normalizeProposalAuthorName(marketerName) || normalizeProposalAuthorName(authorName);

export const loadProposalAuthorName = (storage = window.localStorage) => {
  try {
    return normalizeProposalAuthorName(storage.getItem(PROPOSAL_AUTHOR_STORAGE_KEY));
  } catch {
    return '';
  }
};

export const saveProposalAuthorName = (value, storage = window.localStorage) => {
  const normalized = normalizeProposalAuthorName(value);
  if (!normalized) return '';
  try {
    storage.setItem(PROPOSAL_AUTHOR_STORAGE_KEY, normalized);
  } catch {
  }
  return normalized;
};

export const clearProposalAuthorName = (storage = window.localStorage) => {
  try {
    storage.removeItem(PROPOSAL_AUTHOR_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
};
