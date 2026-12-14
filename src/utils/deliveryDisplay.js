const cleanText = (value) => String(value || '').trim();

const stripListMarker = (value) => cleanText(value).replace(/^[-*\u2022\u00b7\u2713\u2714]+\s*/, '');

const textKey = (value) => stripListMarker(value).replace(/\s+/g, ' ').toLowerCase();

export const splitDeliverySourceText = (value) =>
  cleanText(value)
    .split(/[\n;]+/)
    .map(cleanText)
    .filter(Boolean);

export const uniqueDeliveryItems = (items, excludedValues = []) => {
  const excluded = new Set(excludedValues.map(textKey).filter(Boolean));
  const seen = new Set();

  return (Array.isArray(items) ? items : [])
    .map(cleanText)
    .filter(Boolean)
    .filter((item) => {
      const key = textKey(item);
      if (!key || excluded.has(key) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
};

export const isUserProhibitedSentence = (value) => {
  const sentence = stripListMarker(value);
  if (!sentence) return false;

  return (
    /(?:\uc0ac\uc6a9\s*)?\uae08\uc9c0(?:[.!?]|$)/.test(sentence) ||
    /\uae08\ud568(?:[.!?]|$)/.test(sentence) ||
    /\ubd88\uac00(?:[.!?]|$)/.test(sentence) ||
    /\uc81c\uc678(?:\ud558\uae30|\ud568|\ud574\s*\uc8fc\uc138\uc694|[.!?]|$)/.test(sentence) ||
    /(?:\uc0ac\uc6a9\ud558\uc9c0|\ub123\uc9c0|\uc4f0\uc9c0)\s*(?:\uc54a\uae30|\ub9d0\uae30|\ub9c8\uc138\uc694|\ub9d0\s*\uac83|\uc54a\ub3c4\ub85d)/.test(sentence) ||
    /\ud53c\ud558\uae30(?:[.!?]|$)/.test(sentence) ||
    /\ud558\uc9c0\s*\ub9d0\s*\uac83(?:[.!?]|$)/.test(sentence)
  );
};

export const extractUserProhibitedItems = (...values) =>
  uniqueDeliveryItems(
    values.flatMap((value) => splitDeliverySourceText(value).map(stripListMarker)).filter(isUserProhibitedSentence)
  );

export const buildProductionDeliveryDisplay = (proposal = {}) => {
  const summary = proposal.requestSummary || {};
  const productionInfo = proposal.productionInfo || {};
  const requiredFacts = cleanText(productionInfo.requiredFacts);
  const meetingNotes = cleanText(productionInfo.meetingNotes);
  const directProhibitedItems = splitDeliverySourceText(productionInfo.prohibitedPhrases);
  const userProhibitedItems = extractUserProhibitedItems(requiredFacts, meetingNotes);
  const userSourceKeys = new Set(
    [...splitDeliverySourceText(requiredFacts), ...splitDeliverySourceText(meetingNotes)].map(textKey).filter(Boolean)
  );
  const cleanDirectProhibitedItems = directProhibitedItems.filter(
    (item) => !userSourceKeys.has(textKey(item)) || isUserProhibitedSentence(item)
  );
  const prohibited = uniqueDeliveryItems([
    ...(directProhibitedItems.length ? cleanDirectProhibitedItems : (summary.prohibited || [])),
    ...userProhibitedItems
  ]);
  const assets = Array.isArray(productionInfo.requiredAssets) ? productionInfo.requiredAssets : [];

  return {
    requiredFacts,
    meetingNotes,
    prohibited,
    referenceAssets: assets.filter((asset) => asset?.importance === 'reference'),
    requiredAssets: assets.filter((asset) => asset?.importance !== 'reference')
  };
};
