// Single shared down-chevron used for every select / custom dropdown /
// accordion toggle so the arrow style is identical everywhere. Renders
// pointing down by default; callers rotate it (e.g. accordion open state)
// via CSS transform on a wrapping element, and control color via `color`
// (the stroke uses currentColor).
function ChevronIcon({ className = '' }) {
  return (
    <svg
      className={`chevron-icon ${className}`.trim()}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}

export default ChevronIcon;
