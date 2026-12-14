import { getPrintStatusLabel, normalizePrintStatus } from './printStatus.js';

export const updateProposalPrintStatus = (proposal, value) => {
  if (!proposal) return proposal;

  const normalizedValue = normalizePrintStatus(value);
  const requestSummary = proposal.requestSummary || {};

  return {
    ...proposal,
    productionInfo: {
      ...(proposal.productionInfo || {}),
      isPrintNeeded: normalizedValue
    },
    requestSummary: {
      ...requestSummary,
      production: {
        ...(requestSummary.production || {}),
        printStatus: getPrintStatusLabel(normalizedValue)
      }
    }
  };
};
