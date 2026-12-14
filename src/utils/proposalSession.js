import { normalizeConceptCount, resolveStoredConceptCount } from './conceptCount.js';
import { ensureProposalConceptIdentities } from './conceptIdentity.js';
import {
  discardLegacyManualDraftTextFields,
  discardLegacyProposalConceptTextFields
} from './manualConceptDraft.js';

export const PROPOSAL_SESSION_KEY = 'portfolio:current-result';

export const resolveLegacyManualSourceText = (freeformRequest, manualRawInput) =>
  String(freeformRequest || '').trim() ? freeformRequest : manualRawInput;

export const loadProposalSession = (storage = window.localStorage) => {
  try {
    const value = storage.getItem(PROPOSAL_SESSION_KEY);
    if (!value) return null;
    const restored = JSON.parse(value);
    const proposal = ensureProposalConceptIdentities(discardLegacyProposalConceptTextFields(restored.proposal));
    const conceptCount = restored.formData?.conceptCount !== undefined
      ? normalizeConceptCount(restored.formData.conceptCount)
      : resolveStoredConceptCount(proposal);
    return {
      ...restored,
      formData: { ...(restored.formData || {}), conceptCount },
      proposal,
      manualConceptDrafts: discardLegacyManualDraftTextFields(restored.manualConceptDrafts)
    };
  } catch {
    return null;
  }
};

export const clearProposalSession = (storage = window.localStorage) => {
  try {
    storage.removeItem(PROPOSAL_SESSION_KEY);
  } catch {
    // Storage may be unavailable; in-memory reset still continues.
  }
};
