export const isDirectImageUrl = (value) => /^data:image\/(png|jpeg|webp|gif);base64,/i.test(value);
export const getAssetUrlKind = (value) => isDirectImageUrl(value) ? 'direct-image' : 'invalid';
