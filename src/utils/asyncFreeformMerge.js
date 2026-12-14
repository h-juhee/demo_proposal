import { resolveCampaignDisplayFormData, syncCampaignBriefFromFormEdit } from './campaignDisplayBrief.js';

const valuesEqual = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

// Apply only analysis-owned fields that the user has not changed since this
// request started. Campaign metadata is then synchronized back to any
// user-preserved values so a later normalize step cannot revive stale AI text.
export const mergeFreeformAnalysisPatch = ({ requestFormData = {}, currentFormData = {}, patch = {} }) => {
  const resolvedAnalysisData = resolveCampaignDisplayFormData({ ...requestFormData, ...patch });
  const merged = { ...currentFormData };

  Object.keys(patch).forEach((field) => {
    if (valuesEqual(currentFormData[field], requestFormData[field])) {
      merged[field] = resolvedAnalysisData[field];
    }
  });

  return syncCampaignBriefFromFormEdit(resolvedAnalysisData, merged);
};

export const createLatestRequestGuard = () => {
  let latestRequestId = 0;
  return {
    begin: () => {
      latestRequestId += 1;
      return latestRequestId;
    },
    isLatest: (requestId) => requestId === latestRequestId
  };
};
