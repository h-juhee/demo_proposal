const normalizeHex = (hex) => {
  const value = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(value)) {
    return value
      .split('')
      .map((char) => char + char)
      .join('');
  }
  if (/^[0-9a-fA-F]{6}$/.test(value)) return value;
  return '3b4963';
};

export const hexToRgb = (hex) => {
  const normalized = normalizeHex(hex);
  return {
    red: parseInt(normalized.slice(0, 2), 16),
    green: parseInt(normalized.slice(2, 4), 16),
    blue: parseInt(normalized.slice(4, 6), 16)
  };
};

export const rgbToHex = ({ red, green, blue }) =>
  `#${[red, green, blue].map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`;

export const mixWithWhite = (hex, whiteAmount = 0.92) => {
  const amount = Math.max(0, Math.min(1, whiteAmount));
  const color = hexToRgb(hex);
  return rgbToHex({
    red: color.red * (1 - amount) + 255 * amount,
    green: color.green * (1 - amount) + 255 * amount,
    blue: color.blue * (1 - amount) + 255 * amount
  });
};

export const hexToRgba = (hex, alpha) => {
  const { red, green, blue } = hexToRgb(hex);
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
};

export const mixWithBlack = (hex, blackAmount = 0.2) => {
  const amount = Math.max(0, Math.min(1, blackAmount));
  const color = hexToRgb(hex);
  return rgbToHex({
    red: color.red * (1 - amount),
    green: color.green * (1 - amount),
    blue: color.blue * (1 - amount)
  });
};

const toLinearChannel = (value) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

const getRelativeLuminance = (hex) => {
  const { red, green, blue } = hexToRgb(hex);
  return 0.2126 * toLinearChannel(red) + 0.7152 * toLinearChannel(green) + 0.0722 * toLinearChannel(blue);
};

const WHITE_TEXT = '#FFFFFF';
const DARK_TEXT = '#171717';

// Fixed document theme constants. The proposal document's own colors
// (cover, cards, accents) always derive from these, independent of
// whatever a marketer writes in colorGuide — colorGuide is a design
// request note for the designer, never a live theme input.
export const DEFAULT_MAIN_COLOR = '#3B4963';
export const DEFAULT_SUB_COLOR = '#B7C7E0';

// Picks whichever of white/near-black text has the higher WCAG contrast ratio
// against the given background, instead of always defaulting to white.
export const getReadableTextColor = (backgroundHex) => {
  const luminance = getRelativeLuminance(backgroundHex);
  const contrastWithWhite = 1.05 / (luminance + 0.05);
  const contrastWithBlack = (luminance + 0.05) / 0.05;
  return contrastWithWhite >= contrastWithBlack ? WHITE_TEXT : DARK_TEXT;
};

const getContrastRatio = (hexA, hexB) => {
  const luminanceA = getRelativeLuminance(hexA);
  const luminanceB = getRelativeLuminance(hexB);
  const lighter = Math.max(luminanceA, luminanceB);
  const darker = Math.min(luminanceA, luminanceB);
  return (lighter + 0.05) / (darker + 0.05);
};

// Darkens a color just enough to stay legible as small text on a white/near-white
// surface, without flattening pale main colors all the way to black.
export const getAccentTextColor = (hex, minContrast = 3) => {
  const normalized = `#${normalizeHex(hex)}`.toUpperCase();
  if (getContrastRatio(normalized, '#FFFFFF') >= minContrast) return normalized;

  for (let amount = 0.1; amount <= 0.9; amount += 0.1) {
    const candidate = mixWithBlack(normalized, amount);
    if (getContrastRatio(candidate, '#FFFFFF') >= minContrast) return candidate;
  }
  return DARK_TEXT;
};

// Builds a full, contrast-aware palette from a single fixed document color so
// the result screen never has to render raw AI-authored or user-authored CSS.
// `textColorOverride` lets internal code pin the document's body text color
// (strategy cards, concept copy, table cells) when needed.
// `heroTextColorOverride` does the same for the cover/hero text only, kept
// separate since the hero sits on a solid mainColor fill.
// Table header/footer text always stays auto-contrasted via
// getReadableTextColor — never manually overridable — so a solid fill can't
// end up with illegible text.
export const buildPalette = (mainColor, textColorOverride, heroTextColorOverride) => {
  const primary = `#${normalizeHex(mainColor)}`.toUpperCase();
  const hasOverride = Boolean(String(textColorOverride || '').trim());
  const text = hasOverride ? `#${normalizeHex(textColorOverride)}`.toUpperCase() : mixWithBlack(primary, 0.8);
  const autoOnPrimary = getReadableTextColor(primary);
  const hasHeroOverride = Boolean(String(heroTextColorOverride || '').trim());
  const heroText = hasHeroOverride ? `#${normalizeHex(heroTextColorOverride)}`.toUpperCase() : autoOnPrimary;

  return {
    primary,
    primaryText: getAccentTextColor(primary),
    primaryDark: mixWithBlack(primary, 0.22),
    primaryLight: mixWithWhite(primary, 0.7),
    background: mixWithWhite(primary, 0.97),
    surface: mixWithWhite(primary, 0.93),
    text,
    mutedText: hasOverride ? hexToRgba(text, 0.62) : mixWithBlack(mixWithWhite(primary, 0.35), 0.35),
    border: mixWithWhite(primary, 0.85),
    accent: mixWithWhite(primary, 0.6),
    onPrimary: autoOnPrimary,
    heroText
  };
};
