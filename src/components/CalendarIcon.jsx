// Small calendar glyph for the date fields' picker button, matching
// ChevronIcon.jsx's style (currentColor stroke, no fill) so it inherits
// color from its button/text context automatically.
function CalendarIcon({ className = '' }) {
  return (
    <svg
      className={`calendar-icon ${className}`.trim()}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="3" width="12" height="11" rx="1.5" />
      <path d="M2 6.5h12" />
      <path d="M5 1.5v3" />
      <path d="M11 1.5v3" />
    </svg>
  );
}

export default CalendarIcon;
