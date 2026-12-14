export const ADDITIONAL_COPY_ROLES = ['보조', '정보', 'CTA', '기타'];
export const ADDITIONAL_COPY_MAX_ITEMS = 12;
export const ADDITIONAL_COPY_TEXT_MAX_LENGTH = 600;

const text = (value) => String(value ?? '').trim();

export const normalizeAdditionalCopyItems = (value, idPrefix = 'additional-copy') => {
  if (!Array.isArray(value)) return [];
  const seen = new Set();
  return value.slice(0, ADDITIONAL_COPY_MAX_ITEMS).map((item, index) => {
    const role = ADDITIONAL_COPY_ROLES.includes(text(item?.role)) ? text(item.role) : '기타';
    const copyText = text(item?.text).slice(0, ADDITIONAL_COPY_TEXT_MAX_LENGTH);
    if (!copyText) return null;
    let id = text(item?.id) || `${idPrefix}-${index + 1}`;
    while (seen.has(id)) id = `${id}-${index + 1}`;
    seen.add(id);
    return { id, role, text: copyText };
  }).filter(Boolean);
};

export const createAdditionalCopyItem = (id) => ({
  id: id || `additional-copy-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  role: '정보',
  text: ''
});
