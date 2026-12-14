// Image optimization for HTML export. Every exported function resolves (never
// rejects) so one bad image never aborts a whole export — callers get back
// { dataUrl, warning, keepOriginal } and decide what to render.
import { waitForImage } from './exportShared.js';

const WEBP_QUALITY = 0.8;
const ALPHA_SAMPLE_GRID = 40;
const REMOTE_LOAD_TIMEOUT_MS = 6000;

let webpEncodeSupported = null;
const supportsWebpEncoding = () => {
  if (webpEncodeSupported !== null) return webpEncodeSupported;
  try {
    const probe = document.createElement('canvas');
    probe.width = 1;
    probe.height = 1;
    webpEncodeSupported = probe.toDataURL('image/webp').startsWith('data:image/webp');
  } catch {
    webpEncodeSupported = false;
  }
  return webpEncodeSupported;
};

// Runs `worker` over `items` with at most `limit` in flight at once — keeps memory
// bounded when a proposal has several large concept images.
export const runLimited = async (items, limit, worker) => {
  const results = new Array(items.length);
  let cursor = 0;
  const lanes = Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, async () => {
    while (cursor < items.length) {
      const current = cursor;
      cursor += 1;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(lanes);
  return results;
};

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]);

const loadUntaintedImage = async (src) => {
  if (!/^(data:image\/|blob:)/i.test(src)) return null;
  try {
    const image = new Image();
    image.src = src;
    await waitForImage(image);
    return image.complete && image.naturalWidth ? { image, revoke: () => {} } : null;
  } catch {
    return null;
  }
};

// Best-effort "does this URL load at all as a normal image" check, used only as a
// fallback signal for HTML export (where we can leave the original src in place
// instead of embedding it) — this never touches canvas so CORS tainting is moot.
const probeImageLoads = async (src) => {
  const image = new Image();
  image.src = src;
  const loaded = await withTimeout(waitForImage(image), REMOTE_LOAD_TIMEOUT_MS);
  return loaded !== null && image.complete && image.naturalWidth > 0;
};

const detectAlpha = (canvas) => {
  try {
    const ctx = canvas.getContext('2d');
    const stepX = Math.max(1, Math.floor(canvas.width / ALPHA_SAMPLE_GRID));
    const stepY = Math.max(1, Math.floor(canvas.height / ALPHA_SAMPLE_GRID));
    for (let y = 0; y < canvas.height; y += stepY) {
      for (let x = 0; x < canvas.width; x += stepX) {
        const [, , , alpha] = ctx.getImageData(x, y, 1, 1).data;
        if (alpha < 255) return true;
      }
    }
    return false;
  } catch {
    // Tainted canvas or unsupported — assume opaque, the caller's encode step will
    // fail the same way and surface a warning if this guess is wrong.
    return false;
  }
};

// Resizes onto an offscreen canvas, preserving the source image's OWN aspect ratio
// (never a target frame's ratio) so photos never get stretched or cropped here.
const resizeToCanvas = (image, { maxWidth, maxHeight }) => {
  const naturalWidth = image.naturalWidth || image.width;
  const naturalHeight = image.naturalHeight || image.height;
  const widthScale = maxWidth ? Math.min(1, maxWidth / naturalWidth) : 1;
  const heightScale = maxHeight ? Math.min(1, maxHeight / naturalHeight) : 1;
  const scale = Math.min(widthScale, heightScale);

  const width = Math.max(1, Math.round(naturalWidth * scale));
  const height = Math.max(1, Math.round(naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);
  return canvas;
};

const encodeCanvas = (canvas, { hasAlpha, photoFormat, quality, alphaFormat }) => {
  const format = hasAlpha ? alphaFormat : photoFormat;
  return canvas.toDataURL(format, format === 'image/png' ? undefined : quality);
};

const optimizeImage = async (imgEl, { maxWidth, maxHeight, photoFormat, alphaFormat, quality }) => {
  const src = imgEl?.currentSrc || imgEl?.src || '';
  if (!/^(data:image\/|blob:)/i.test(src)) return { dataUrl: null, warning: null, keepOriginal: false };

  const loaded = await loadUntaintedImage(src);
  if (!loaded) {
    return { dataUrl: null, warning: 'load-or-cors-failed', keepOriginal: false };
  }

  try {
    const canvas = resizeToCanvas(loaded.image, { maxWidth, maxHeight });
    const hasAlpha = detectAlpha(canvas);
    const dataUrl = encodeCanvas(canvas, { hasAlpha, photoFormat, alphaFormat, quality });
    loaded.revoke();
    return { dataUrl, warning: null, keepOriginal: false };
  } catch {
    loaded.revoke();
    return { dataUrl: null, warning: 'encode-failed', keepOriginal: false };
  }
};

// HTML export doesn't need canvas readback for the final document — if we can't
// safely re-encode an image, we can still leave its original URL in place as long
// as the URL itself is reachable, rather than dropping it to a placeholder.
export const optimizeForHtml = async (imgEl, { maxLongSidePx }) => {
  const result = await optimizeImage(imgEl, {
    maxWidth: maxLongSidePx,
    maxHeight: maxLongSidePx,
    photoFormat: supportsWebpEncoding() ? 'image/webp' : 'image/png',
    alphaFormat: supportsWebpEncoding() ? 'image/webp' : 'image/png',
    quality: WEBP_QUALITY
  });
  if (result.dataUrl) return result;

  const src = imgEl?.currentSrc || imgEl?.src || '';
  if (!/^(data:image\/|blob:)/i.test(src)) return result;

  const reachable = await probeImageLoads(src);
  return reachable
    ? { dataUrl: null, warning: 'optimize-failed-kept-original', keepOriginal: true }
    : { dataUrl: null, warning: 'load-failed', keepOriginal: false };
};
