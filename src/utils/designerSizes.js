export const getDesignerSizeState = (source = {}) => ({
  sizeOptions: Array.isArray(source.sizeOptions)
    ? [...new Set(source.sizeOptions.filter((value) => typeof value === 'string' && value.trim()))]
    : source.sizeOption ? [source.sizeOption] : [],
  sizeText: source.customSizeText ?? source.sizeText
    ?? (source.sizeOption === '직접 입력' ? source.displaySize || '' : '')
});

export const formatDesignerSizes = (form = {}) => {
  if (!Array.isArray(form.sizeOptions)) {
    return String(form.sizeOption === '직접 입력' ? form.sizeText || '' : form.sizeOption || form.sizeText || '').trim();
  }
  return [...new Set(form.sizeOptions.map((option) => option === '직접 입력'
    ? String(form.sizeText || '').trim() : option).filter(Boolean))].join(', ');
};
