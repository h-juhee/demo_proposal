import { formatDesignerSizes } from './designerSizes.js';
import { normalizeProposal } from './normalizeProposal.js';
import { parseDesignerRequestNotes } from './designerRequestNotes.js';

const clean = (value) => String(value || '').trim();

const toAdditionalCopyItems = (plan = {}) => [
  ...(Array.isArray(plan.additionalCopyItems) ? plan.additionalCopyItems : []),
  ...[plan.subCopy3, plan.subCopy4]
    .map(clean)
    .filter(Boolean)
    .map((text, index) => ({ id: `designer-additional-${index + 1}`, role: '보조', text }))
];

export const buildDesignerDirectorProposal = (sharedFormData = {}, designerForm = {}, plans = [], existingProposal = null) => {
  const requestNotes = parseDesignerRequestNotes(designerForm.requiredRequest);
  const mergedFormData = {
    ...sharedFormData,
    hospitalName: designerForm.hospital ?? sharedFormData.hospitalName,
    marketerName: designerForm.marketer ?? sharedFormData.marketerName,
    requestDate: designerForm.requestDate ?? sharedFormData.requestDate,
    colorGuide: designerForm.designGuide ?? sharedFormData.colorGuide,
    displaySize: Array.isArray(designerForm.sizeOptions)
      ? formatDesignerSizes(designerForm)
      : formatDesignerSizes(designerForm) || sharedFormData.displaySize,
    ...(Array.isArray(designerForm.sizeOptions) ? {
      sizeOptions: designerForm.sizeOptions,
      customSizeText: designerForm.sizeText || ''
    } : {}),
    publishMedium: designerForm.publishLocation ?? sharedFormData.publishMedium,
    requiredFacts: requestNotes.requiredFacts || sharedFormData.requiredFacts,
    meetingNotes: requestNotes.meetingNotes || sharedFormData.meetingNotes,
    conceptCount: Math.max(1, plans.length),
    designerRequestPlans: plans
  };
  const concepts = plans.map((plan, index) => {
    const existing = existingProposal?.concepts?.[index] || {};
    const designerAdditional = toAdditionalCopyItems(plan);
    const existingAdditional = Array.isArray(existing.additionalCopyItems) ? existing.additionalCopyItems : [];
    const existingTexts = new Set(existingAdditional.map((item) => clean(item?.text)));
    return {
      ...existing,
      number: index + 1,
      targets: existing.targets || [],
      copyIntent: clean(existing.copyIntent || plan.copyIntent),
      designIntent: clean(existing.designIntent || plan.designIntent || plan.designGuide),
      designerRequiredFacts: clean(plan.requiredFacts),
      designerMeetingNotes: clean(plan.meetingNotes),
      copyHierarchyMain: clean(plan.mainCopy),
      copyHierarchySub1: clean(plan.subCopy1),
      copyHierarchySub2: clean(plan.subCopy2),
      additionalCopyItems: [
        ...existingAdditional,
        ...designerAdditional.filter((item) => !existingTexts.has(clean(item.text)))
      ]
    };
  });
  const normalizedProposal = normalizeProposal({ concepts }, mergedFormData);
  const normalizedConcepts = (normalizedProposal.concepts || []).map((concept, index) => ({
    ...concept,
    designerRequiredFacts: clean(plans[index]?.requiredFacts),
    designerMeetingNotes: clean(plans[index]?.meetingNotes)
  }));
  return {
    formData: mergedFormData,
    proposal: { ...normalizedProposal, concepts: normalizedConcepts, generationMode: 'designer' }
  };
};
