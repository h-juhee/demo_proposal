const clean = (value) => String(value || '').trim();

const REQUIRED_LABEL = '[필수 요청사항]';
const OPTIONAL_LABEL = '[기타 요청사항]';
export const EMPTY_DESIGNER_REQUEST_NOTES_TEMPLATE = `${REQUIRED_LABEL}\n\n${OPTIONAL_LABEL}\n`;

export const buildDesignerRequestNotes = (requiredFacts, meetingNotes) => {
  const sections = [];
  const required = clean(requiredFacts);
  const optional = clean(meetingNotes);
  if (required) sections.push(`${REQUIRED_LABEL}\n${required}`);
  if (optional) sections.push(`${OPTIONAL_LABEL}\n${optional}`);
  return sections.join('\n\n');
};

export const buildDesignerRequestNotesEditorValue = (requiredFacts, meetingNotes) =>
  buildDesignerRequestNotes(requiredFacts, meetingNotes) || EMPTY_DESIGNER_REQUEST_NOTES_TEMPLATE;

export const parseDesignerRequestNotes = (value) => {
  const text = clean(value);
  if (!text) return { requiredFacts: '', meetingNotes: '' };
  const requiredIndex = text.indexOf(REQUIRED_LABEL);
  const optionalIndex = text.indexOf(OPTIONAL_LABEL);
  if (requiredIndex === -1 && optionalIndex === -1) return { requiredFacts: text, meetingNotes: '' };
  const requiredStart = requiredIndex === -1 ? -1 : requiredIndex + REQUIRED_LABEL.length;
  const requiredEnd = optionalIndex > requiredStart ? optionalIndex : text.length;
  const optionalStart = optionalIndex === -1 ? -1 : optionalIndex + OPTIONAL_LABEL.length;
  return {
    requiredFacts: requiredStart === -1 ? '' : clean(text.slice(requiredStart, requiredEnd)),
    meetingNotes: optionalStart === -1 ? '' : clean(text.slice(optionalStart))
  };
};
