export const getContainedImageRect = (containerWidth, containerHeight, naturalWidth, naturalHeight) => {
  if (!containerWidth || !containerHeight || !naturalWidth || !naturalHeight) {
    return { x: 0, y: 0, width: containerWidth || 0, height: containerHeight || 0 };
  }
  const scale = Math.min(containerWidth / naturalWidth, containerHeight / naturalHeight);
  const width = naturalWidth * scale;
  const height = naturalHeight * scale;
  return { x: (containerWidth - width) / 2, y: (containerHeight - height) / 2, width, height };
};

export const getImageOrientation = (naturalWidth, naturalHeight) => {
  if (!naturalWidth || !naturalHeight || naturalWidth === naturalHeight) return 'square';
  return naturalWidth > naturalHeight ? 'landscape' : 'portrait';
};
