// Shared helpers for exportHtml.js — kept small and framework-free so the
// export path can clone/stage/serialize the proposal DOM consistently.

export const waitForImage = (image) =>
  new Promise((resolve) => {
    if (image.complete) {
      resolve();
      return;
    }
    image.onload = resolve;
    image.onerror = resolve;
  });

// Walks every loaded stylesheet and concatenates its rules as text. Used to give
// an offscreen clone (SVG foreignObject, or a standalone HTML export) the same
// visual styling as the live page without re-fetching global.css.
export const collectStyles = () =>
  Array.from(document.styleSheets)
    .map((sheet) => {
      try {
        return Array.from(sheet.cssRules)
          .map((rule) => rule.cssText)
          .join('\n');
      } catch {
        return '';
      }
    })
    .join('\n');

export const stripExternalFontFaceCss = (cssText) =>
  String(cssText || '').replace(/@font-face\s*\{[^}]*\}/g, (block) =>
    /url\(\s*["']?data:/i.test(block) ? block : ''
  );

export const safeFileName = (value) =>
  String(value || 'proposal')
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_');

export const buildExportFileName = (proposal, ext) =>
  `${safeFileName(proposal.project.client)}_${safeFileName(proposal.project.category)}_proposal.${ext}`;

// Neutralizes the app's click-to-edit affordances (outline/hover/selection marker)
// in exported output, where nothing is interactive anymore. Covers both the
// generic `.selectable` regions (hero, strategy cards, request summary cards,
// asset cards, the active concept detail row) and the concept summary
// cards / 4종 시안 요약 rows, which style their own pointer/hover/selected
// look outside the shared `.selectable` class.
export const stripInteractiveAffordanceCss = (scopeClass) => `
  .${scopeClass} .selectable,
  .${scopeClass} .selectable:hover,
  .${scopeClass} .selectable.selected { outline: 0 !important; box-shadow: none !important; cursor: default !important; }
  .${scopeClass} .selectable::after { display: none !important; }
  .${scopeClass} .concept-image-edit-button,
  .${scopeClass} .concept-summary-edit-button,
  .${scopeClass} .request-summary-edit-label,
  .${scopeClass} .request-summary-more-button,
  .${scopeClass} .request-summary-detail-toggle,
  .${scopeClass} .request-summary-detail-edit,
  .${scopeClass} .section-edit-button { display: none !important; }
  .${scopeClass} .request-summary-card:not(.is-active),
  .${scopeClass} .request-summary-card:not(.is-active):hover {
    border-color: #e0e6ef !important;
    background: #fff !important;
    box-shadow: 0 8px 20px rgba(31, 54, 95, 0.04) !important;
  }
  .${scopeClass} .concept-summary-card,
  .${scopeClass} .concept-summary-card:hover,
  .${scopeClass} .concept-summary-card.is-active,
  .${scopeClass} .concept-summary-card.is-edit-selected {
    cursor: default !important;
    border-color: #dfe4ec !important;
    border-width: 1px !important;
    padding: 10px 10px 14px !important;
    box-shadow: none !important;
    transform: none !important;
  }
  .${scopeClass} .summary-row-selectable,
  .${scopeClass} .summary-row-selectable:hover,
  .${scopeClass} .summary-row-selectable.selected {
    cursor: default !important;
    background-color: transparent !important;
    box-shadow: none !important;
  }
  .${scopeClass} .request-brief-value {
    display: block !important;
    overflow: visible !important;
    -webkit-line-clamp: unset !important;
    line-clamp: unset !important;
  }
  .${scopeClass} .request-brief-value li {
    overflow: visible !important;
    text-overflow: clip !important;
    white-space: normal !important;
  }
`;

// The 디자인 요청 요약 card's 전체보기/접기 toggle only hides overflow items via
// a CSS class on the live screen (see .request-summary-hidden-item in
// global.css) — the underlying items always stay in the DOM specifically so
// export (which clones the live DOM as-is) can force them back to visible
// here, regardless of whatever collapsed/expanded state the screen was in
// when the user clicked "저장". The toggle buttons themselves serve no purpose
// in a static export, so they're hidden instead of left clickable-looking.
export const stripRequestSummaryToggleCss = (scopeClass) => `
  .${scopeClass} .request-summary-hidden-item { display: revert !important; }
  .${scopeClass} .request-summary-toggle { display: none !important; }
`;

// The 요청 요약 상세 accordion (tabs + all 5 panels) stays mounted in the DOM
// at all times and is only hidden via the `hidden` attribute when the user
// hasn't clicked "상세 보기" (see ProposalRequestSummary.jsx's
// .request-summary-detail-wrapper). Export clones the live DOM as-is, so
// without this override a file saved while the accordion was collapsed would
// ship with no visible tabs/panels at all. Forcing it visible here — for both
// the on-screen export view and print — means the saved file never depends on
// whatever accordion state the screen happened to be in when "저장" was
// clicked.
export const stripRequestSummaryDetailWrapperToggleCss = (scopeClass) => `
  .${scopeClass} .request-summary-detail-wrapper { display: block !important; }
`;

// The concept detail area only ever renders ONE concept expanded on screen
// (whichever card the user last clicked) — the other three stay mounted but
// hidden behind .concept-detail-static (see global.css) specifically so a
// static export can reveal them. A saved HTML file has no click handler to
// switch concepts, so instead of shipping a file where 3 of 4 concepts are
// invisible, show every concept's detail at once.
export const stripConceptDetailToggleCss = (scopeClass) => `
  .${scopeClass} .concept-detail-static { display: block !important; }
`;

// Selectable app regions (hero, request summary cards, strategy cards, asset
// cards, concept cards/detail row, 4종 시안 요약 rows) all carry role="button"
// + tabindex + an "...편집" aria-label via selectableA11yProps — accurate
// while the click still opens EditPanel, but stale (and misleading to screen
// readers) once cloned into a static export with no script attached to make
// them do anything.
export const stripSelectableAffordanceAttributes = (root) => {
  root.querySelectorAll('[role="button"]').forEach((node) => {
    node.removeAttribute('role');
    node.removeAttribute('tabindex');
    node.removeAttribute('aria-pressed');
    const label = node.getAttribute('aria-label');
    if (label && /편집$/.test(label.trim())) {
      node.removeAttribute('aria-label');
    }
  });
};

// The 디자인 요청 요약 detail tabs (기본 정보/작업 기준/핵심 요청/필수 반영/주의
// 사항) rely on React state (selectedSummaryKey) on the live screen. All 5
// detail panels are always mounted in the DOM (see ProposalRequestSummary.jsx)
// with only the active one visible via the `hidden` attribute, so the export
// clone already carries every panel's real content. This script is the only
// bit of interactivity shipped in the saved HTML: it re-implements the
// click -> switch-active-panel behavior with plain DOM APIs so the file works
// standalone (no React, no bundler, no network). It is idempotent (guarded by
// window.__requestSummaryTabsInit) in case it is ever embedded more than once,
// and no-ops entirely when the target markup isn't present.
export const requestSummaryTabScript = `
(function () {
  if (window.__requestSummaryTabsInit) return;
  window.__requestSummaryTabsInit = true;

  function activateSummaryTab(key) {
    var tabs = document.querySelectorAll('[data-summary-tab]');
    for (var i = 0; i < tabs.length; i++) {
      var el = tabs[i];
      var isActive = el.getAttribute('data-summary-tab') === key;
      el.classList.toggle('is-active', isActive);
      if (el.hasAttribute('aria-pressed')) el.setAttribute('aria-pressed', String(isActive));
      if (el.hasAttribute('aria-selected')) el.setAttribute('aria-selected', String(isActive));
    }
    var panels = document.querySelectorAll('[data-summary-panel]');
    for (var j = 0; j < panels.length; j++) {
      var panel = panels[j];
      if (panel.getAttribute('data-summary-panel') === key) {
        panel.removeAttribute('hidden');
      } else {
        panel.setAttribute('hidden', '');
      }
    }
  }

  function findSummaryKey(node) {
    while (node && node.nodeType === 1) {
      if (node.hasAttribute && node.hasAttribute('data-summary-tab')) {
        return node.getAttribute('data-summary-tab');
      }
      node = node.parentElement;
    }
    return null;
  }

  function init() {
    var tabs = document.querySelectorAll('[data-summary-tab]');
    if (!tabs.length) return;
    document.addEventListener('click', function (event) {
      var key = findSummaryKey(event.target);
      if (key) activateSummaryTab(key);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
`;

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};
