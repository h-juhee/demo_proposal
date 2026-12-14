const cleanText = (value) => (typeof value === 'string' ? value.trim() : '');

const splitItems = (value) => cleanText(value)
  .split(/[\n,;·]+/)
  .map((item) => item.trim())
  .filter(Boolean);

const withCampaignGroup = (groups, key, value) => ({
  ...(groups || {}),
  [key]: { selected: [], custom: splitItems(value) }
});

export const resolveCampaignDisplayFormData = (formData = {}) => {
  const brief = formData.analysisCampaignBrief;
  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) return formData;

  const resolved = { ...formData };
  let groups = formData.keywordGroups;

  if (cleanText(brief.treatmentService)) {
    resolved.treatment = cleanText(brief.treatmentService);
    groups = withCampaignGroup(groups, 'treatmentService', brief.treatmentService);
  }
  if (cleanText(brief.targetProfile)) resolved.targetProfile = cleanText(brief.targetProfile);
  if (cleanText(brief.marketingGoal)) {
    resolved.designPurpose = cleanText(brief.marketingGoal);
    groups = withCampaignGroup(groups, 'marketingGoal', brief.marketingGoal);
  }
  if (cleanText(brief.brandTone)) {
    resolved.brandTone = cleanText(brief.brandTone);
    groups = withCampaignGroup(groups, 'brandTone', brief.brandTone);
  }
  if (cleanText(brief.colorGuide)) resolved.colorGuide = cleanText(brief.colorGuide);
  if (cleanText(brief.meetingNotes)) resolved.meetingNotes = cleanText(brief.meetingNotes);

  resolved.keywordGroups = groups;
  resolved.selectedKeywords = Object.values(groups || {}).flatMap((group) => group?.selected || []);
  return resolved;
};

const BRIEF_FIELD_BY_FORM_FIELD = {
  treatment: 'treatmentService',
  targetProfile: 'targetProfile',
  designPurpose: 'marketingGoal',
  brandTone: 'brandTone',
  colorGuide: 'colorGuide',
  meetingNotes: 'meetingNotes',
  requiredFacts: 'requiredInformation',
  requiredNotices: 'requiredNotice',
  prohibitedPhrases: 'prohibitedExpressions'
};

export const syncCampaignBriefFromFormEdit = (previous = {}, next = {}) => {
  const brief = previous.analysisCampaignBrief;
  if (!brief || typeof brief !== 'object' || Array.isArray(brief)) return next;

  const syncedBrief = { ...brief };
  Object.entries(BRIEF_FIELD_BY_FORM_FIELD).forEach(([formField, briefField]) => {
    if (next[formField] !== previous[formField]) syncedBrief[briefField] = cleanText(next[formField]);
  });
  return { ...next, analysisCampaignBrief: syncedBrief };
};
