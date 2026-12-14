// Temporary diagnostic logging for the intermittent "first click fails, second
// click succeeds" AI 기획안 생성 bug. Opt-in only via VITE_ENABLE_DEBUG_LOGS=true
// (default off, even in dev), and never logs secrets or raw user text — only
// presence/length/count so meeting notes etc. never hit the console.
const DEBUG_LOGS_ENABLED = import.meta.env?.VITE_ENABLE_DEBUG_LOGS === 'true';

export const devLog = (label, data) => {
  if (!DEBUG_LOGS_ENABLED) return;
  // eslint-disable-next-line no-console
  console.log(`[diag ${new Date().toISOString()}] ${label}`, data ?? '');
};

export const summarizePayload = (payload) => ({
  hasHospitalName: Boolean(payload.hospitalName),
  hasTreatment: Boolean(payload.treatment),
  hasMeetingNotes: Boolean(payload.meetingNotes),
  meetingNotesLength: payload.meetingNotes ? payload.meetingNotes.length : 0,
  keywordGroupCounts: Object.fromEntries(
    Object.entries(payload.keywordGroups || {}).map(([key, group]) => [
      key,
      { selected: group.selected?.length || 0, custom: group.custom?.length || 0 }
    ])
  ),
  hasBrandToneText: Boolean(payload.brandToneText),
  brandToneTextLength: payload.brandToneText ? payload.brandToneText.length : 0,
  hasColorGuide: Boolean(payload.colorGuide),
  sizeMode: payload.sizeMode,
  hasDesignPurpose: Boolean(payload.designPurpose),
  hasProductType: Boolean(payload.productType),
  hasPublishMedium: Boolean(payload.publishMedium),
  hasProductionSpec: Boolean(payload.productionSpec?.width && payload.productionSpec?.height),
  isPrintNeeded: Boolean(payload.isPrintNeeded),
  hasDesiredCompletionDate: Boolean(payload.schedule?.desiredCompletionDate),
  hasActualUseDate: Boolean(payload.schedule?.actualUseDate),
  brandAssetCount: payload.brandAssetsSummary?.count || 0,
  copyPriority: payload.copyConstraints?.priority || 'ai',
  requiredFactCount: payload.copyConstraints?.requiredFacts?.length || 0,
  requiredNoticeCount: payload.copyConstraints?.requiredNotices?.length || 0,
  prohibitedPhraseCount: payload.copyConstraints?.prohibitedPhrases?.length || 0,
  treatmentContextCounts: payload.treatmentContext
    ? {
        treatments: payload.treatmentContext.treatments?.length || 0,
        modifiers: payload.treatmentContext.modifiers?.length || 0,
        unknown: payload.treatmentContext.unknown?.length || 0,
        treatmentSourcePresets:
          payload.treatmentContext.resolvedPresets?.filter((item) => item.source === 'treatment').length || 0,
        categorySourcePresets:
          payload.treatmentContext.resolvedPresets?.filter((item) => item.source === 'category').length || 0
      }
    : undefined
});

export const summarizeError = (error) => ({
  name: error?.name,
  message: error?.message,
  stack: error?.stack ? String(error.stack).split('\n').slice(0, 5).join('\n') : undefined
});
