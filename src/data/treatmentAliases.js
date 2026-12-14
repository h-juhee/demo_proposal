export const ALIAS_GROUPS = {
  교정: ['치아교정', '일반교정'],
  투명교정: ['인비절라인', '투명장치교정']
};

export const normalizeTreatmentKey = (value) =>
  String(value || '')
    .trim()
    .replace(/\s+/g, '')
    .toLowerCase();

export const TREATMENT_ALIAS_LOOKUP = Object.entries(ALIAS_GROUPS).reduce((lookup, [treatment, aliases]) => {
  aliases.forEach((alias) => {
    lookup[normalizeTreatmentKey(alias)] = treatment;
  });
  return lookup;
}, {});

export const TREATMENT_ALIASES = Object.entries(ALIAS_GROUPS).reduce((aliases, [treatment, values]) => {
  values.forEach((alias) => {
    aliases[alias] = treatment;
  });
  return aliases;
}, {});
