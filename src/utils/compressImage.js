const DEFAULT_MAX_DIMENSION = 1400;
const DEFAULT_MAX_BYTES = 220 * 1024;
const MIN_QUALITY = 0.48;
const OUTPUT_TYPE = 'image/webp';

const loadImage = (source) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('첨부 이미지를 읽지 못했습니다. 다른 이미지를 선택해 주세요.'));
  image.src = source;
});

const canvasToBlob = (canvas, quality) => new Promise((resolve, reject) => {
  canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('첨부 이미지를 압축하지 못했습니다.')),
    OUTPUT_TYPE,
    quality
  );
});

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('압축된 이미지를 읽지 못했습니다.'));
  reader.readAsDataURL(blob);
});

export const estimateDataUrlBytes = (value) => {
  const text = String(value || '');
  const commaIndex = text.indexOf(',');
  if (commaIndex < 0) return new Blob([text]).size;
  const base64 = text.slice(commaIndex + 1).replace(/\s/g, '');
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(base64.length * 3 / 4) - padding);
};

export const compressImageDataUrl = async (source, options = {}) => {
  const maxDimension = options.maxDimension || DEFAULT_MAX_DIMENSION;
  const maxBytes = options.maxBytes || DEFAULT_MAX_BYTES;
  const image = await loadImage(source);
  let scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
  let quality = 0.82;
  let blob;

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('첨부 이미지를 처리하지 못했습니다. 다른 이미지를 선택해 주세요.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    blob = await canvasToBlob(canvas, quality);
    if (blob.size <= maxBytes) break;
    if (quality > MIN_QUALITY) quality = Math.max(MIN_QUALITY, quality - 0.1);
    else scale *= 0.82;
  }

  if (!blob || blob.size > maxBytes) {
    throw new Error('첨부 이미지의 용량을 충분히 줄이지 못했습니다. 이미지를 나누거나 더 작은 이미지를 선택해 주세요.');
  }

  return {
    dataUrl: await blobToDataUrl(blob),
    blob,
    filename: String(options.filename || 'reference.webp').replace(/\.[^.]+$/, '') + '.webp'
  };
};

export const compressImageFile = async (file, options = {}) => {
  const source = URL.createObjectURL(file);
  try {
    return await compressImageDataUrl(source, { ...options, filename: file.name });
  } finally {
    URL.revokeObjectURL(source);
  }
};
