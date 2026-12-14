export const DOCUMENT_SIZE_OPTIONS = [
  {
    value: 'a4',
    label: 'A4 세로형 문서',
    type: 'document',
    previewClass: 'preview-a4',
    widthPx: 960,
    heightPx: 1300,
    widthPt: 595.28,
    heightPt: 841.89
  },
  {
    value: 'b4',
    label: 'B4 세로형 문서',
    type: 'document',
    previewClass: 'preview-b4',
    widthPx: 1120,
    heightPx: 1450,
    widthPt: 708.66,
    heightPt: 1000.63
  },
  {
    value: '16-9',
    label: '16:9 프레젠테이션',
    type: 'presentation',
    previewClass: 'preview-16-9',
    widthPx: 1280,
    heightPx: 664,
    widthPt: 960,
    heightPt: 540
  },
  {
    value: '4-3',
    label: '4:3 프레젠테이션',
    type: 'presentation',
    previewClass: 'preview-4-3',
    widthPx: 1040,
    heightPx: 780,
    widthPt: 768,
    heightPt: 576
  }
];

const legacySizeMap = {
  A4: 'a4',
  B4: 'b4',
  wide: '16-9',
  '16:9': '16-9',
  '4:3': '4-3'
};

export const normalizeDocumentSize = (value) => legacySizeMap[value] || value || 'a4';

export const getDocumentSizeOption = (documentSize) => {
  const normalized = normalizeDocumentSize(documentSize);
  return DOCUMENT_SIZE_OPTIONS.find((option) => option.value === normalized) || DOCUMENT_SIZE_OPTIONS[0];
};
