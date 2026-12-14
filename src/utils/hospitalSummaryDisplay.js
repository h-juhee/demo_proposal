const cleanText = (value) => String(value ?? '').trim();

const splitTextItems = (value) => {
  if (Array.isArray(value)) return value.flatMap(splitTextItems);
  return cleanText(value)
    .split(/[\n,;、，;·|]+/)
    .map((item) => item.trim())
    .filter(Boolean);
};

// 병원 정보 값(문자열/배열/undefined 등 어떤 형태로 들어오든)을 안전하게
// 중복 제거된 문자열 배열로 정규화한다. 값이 비어 있거나 예상 타입이 아니어도
// 빈 배열을 반환할 뿐 화면이 깨지지 않는다.
export const uniqueTextItems = (...groups) =>
  Array.from(new Set(groups.flatMap(splitTextItems).map(cleanText).filter(Boolean)));

export const getKeywordGroupItems = (keywordGroups, groupKey) => {
  const group = keywordGroups?.[groupKey];
  if (Array.isArray(group)) return uniqueTextItems(group);
  if (!group || typeof group !== 'object') return [];
  return uniqueTextItems(group.selected, group.custom);
};
