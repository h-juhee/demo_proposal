import {
  collectStyles,
  buildExportFileName,
  stripInteractiveAffordanceCss,
  stripRequestSummaryToggleCss,
  stripRequestSummaryDetailWrapperToggleCss,
  stripConceptDetailToggleCss,
  stripSelectableAffordanceAttributes,
  stripExternalFontFaceCss,
  requestSummaryTabScript,
  downloadBlob
} from './exportShared.js';
import { optimizeForHtml, runLimited } from './imageOptimizer.js';

const HTML_EXPORT_CLASS = 'html-export-document';
const MAX_IMAGE_LONG_SIDE_PX = 1400;
const IMAGE_OPTIMIZE_CONCURRENCY = 3;

const buildStaticDocumentCss = () => `
  .${HTML_EXPORT_CLASS} .concept-image-wrap {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }

  .${HTML_EXPORT_CLASS} .concept-image {
    display: block !important;
    width: 100% !important;
    height: auto !important;
    max-height: none !important;
    object-fit: contain !important;
  }

  .${HTML_EXPORT_CLASS} .summary-table-wrap {
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }

  .${HTML_EXPORT_CLASS} .summary-table {
    width: 100% !important;
    min-width: 0 !important;
  }
`;

// Real DOM + CSS pagination, so break-inside actually works here — this is a
// courtesy fallback for browser print/"print to PDF" on the saved file.
const buildPrintCss = () => `
  @page {
    size: A4 portrait;
    margin: 12mm;
  }

  @media print {
    html,
    body,
    * {
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html,
    body {
      margin: 0 !important;
      padding: 0 !important;
      background: #fff !important;
      min-height: 0 !important;
      height: auto !important;
    }

    .${HTML_EXPORT_CLASS} {
      width: 100% !important;
      max-width: none !important;
      margin: 0 !important;
      box-shadow: none !important;
      overflow: visible !important;
      transition: none !important;
    }

    .${HTML_EXPORT_CLASS} .hero-section {
      padding: 40px 48px !important;
      background: var(--document-navy, #376185) !important;
      color: var(--plan-hero-text, #fff) !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .${HTML_EXPORT_CLASS} .legacy-section {
      padding: 44px 48px !important;
    }

    .${HTML_EXPORT_CLASS} .concept-section {
      gap: 68px !important;
    }

    .${HTML_EXPORT_CLASS} .strategy-principles-grid {
      display: grid !important;
      grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    }

    .${HTML_EXPORT_CLASS} .strategy-principle-card {
      border-top: 0 !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .${HTML_EXPORT_CLASS} .strategy-principle-card + .strategy-principle-card {
      border-left: 1px solid #dedbd6 !important;
    }

    .${HTML_EXPORT_CLASS} .concept-row {
      break-inside: auto !important;
      page-break-inside: auto !important;
      break-after: auto !important;
      page-break-after: auto !important;
    }

    .${HTML_EXPORT_CLASS} .concept-layout {
      display: grid !important;
      grid-template-columns: minmax(0, 40%) minmax(0, 60%) !important;
      grid-template-areas: "image copy" "image intent" !important;
      gap: 22px 28px !important;
      align-items: start !important;
    }

    .${HTML_EXPORT_CLASS} .concept-image-wrap,
    .${HTML_EXPORT_CLASS} .concept-label,
    .${HTML_EXPORT_CLASS} .concept-tags,
    .${HTML_EXPORT_CLASS} .legacy-section-title,
    .${HTML_EXPORT_CLASS} .concept-block h4 {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .${HTML_EXPORT_CLASS} .legacy-section-title,
    .${HTML_EXPORT_CLASS} .concept-label,
    .${HTML_EXPORT_CLASS} .concept-block h4 {
      break-after: avoid;
      page-break-after: avoid;
    }

    .${HTML_EXPORT_CLASS} .concept-copy,
    .${HTML_EXPORT_CLASS} .concept-block,
    .${HTML_EXPORT_CLASS} .concept-block p {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }

    .${HTML_EXPORT_CLASS} .concept-image,
    .${HTML_EXPORT_CLASS} .concept-image-empty {
      width: 100% !important;
      height: auto !important;
      aspect-ratio: auto !important;
      object-fit: contain !important;
      object-position: center !important;
    }

    .${HTML_EXPORT_CLASS} .summary-section {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }

    /* 화면은 탭 하나만 보여주지만, 인쇄에서는 5개 상세 항목이 모두 보여야
       누락 없이 전체 내용을 확인할 수 있다. */
    .${HTML_EXPORT_CLASS} .request-summary-detail-tabs {
      display: none !important;
    }

    .${HTML_EXPORT_CLASS} [data-summary-panel] {
      display: block !important;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .${HTML_EXPORT_CLASS} .request-summary-detail-panel-heading {
      display: block !important;
      break-after: avoid;
      page-break-after: avoid;
    }

    .${HTML_EXPORT_CLASS} .summary-table tbody tr { break-inside: avoid; }
    .${HTML_EXPORT_CLASS} .summary-table thead { display: table-header-group; }

    .${HTML_EXPORT_CLASS} .footer-bar {
      break-inside: avoid;
      page-break-inside: avoid;
      break-after: auto !important;
      page-break-after: auto !important;
    }

    .${HTML_EXPORT_CLASS} > :last-child {
      break-after: auto !important;
      page-break-after: auto !important;
    }
  }
`;

const optimizeImages = async (clone) => {
  const images = Array.from(clone.querySelectorAll('img'));
  const warnings = [];

  await runLimited(images, IMAGE_OPTIMIZE_CONCURRENCY, async (image) => {
    if (!image.src) return;

    const { dataUrl, warning, keepOriginal } = await optimizeForHtml(image, { maxLongSidePx: MAX_IMAGE_LONG_SIDE_PX });
    if (dataUrl) {
      image.src = dataUrl;
      return;
    }
    if (keepOriginal) {
      // Optimization failed but the original URL still loads — leave it in place
      // rather than dropping the image; the saved file just won't be fully
      // self-contained for this one image.
      warnings.push({ alt: image.alt || '', reason: warning || 'kept-original' });
      return;
    }

    warnings.push({ alt: image.alt || '', reason: warning || 'unknown' });
    image.removeAttribute('src');
    image.classList.add('html-export-image-failed');
  });

  return warnings;
};

const escapeHtml = (value) => String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const createProposalHtml = async ({ element, proposal }) => {
  if (!element || !proposal) return { warnings: [] };

  const clone = element.cloneNode(true);
  clone.classList.add(HTML_EXPORT_CLASS);
  stripSelectableAffordanceAttributes(clone);

  const warnings = await optimizeImages(clone);

  const styleText = `${stripExternalFontFaceCss(collectStyles())}
    body { margin: 0; padding: 32px 16px; background: #f4f1ec; }
    .html-export-image-failed { display: block; background: #f4f1ec; min-height: 120px; }
    ${stripInteractiveAffordanceCss(HTML_EXPORT_CLASS)}
    ${stripRequestSummaryToggleCss(HTML_EXPORT_CLASS)}
    ${stripRequestSummaryDetailWrapperToggleCss(HTML_EXPORT_CLASS)}
    ${stripConceptDetailToggleCss(HTML_EXPORT_CLASS)}
    ${buildStaticDocumentCss()}
    ${buildPrintCss()}
  `;

  const title = escapeHtml(proposal.project.title || proposal.project.client || '기획안');
  const html = `<!doctype html>
<html lang="ko">
<head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'sha256-Jj4JnNRhfx597yTkpOCpfaLfmS+8i5GDZnvardcvDis='">
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<style>${styleText}</style>
</head>
<body>
${clone.outerHTML}
<script>${requestSummaryTabScript}</script>
</body>
</html>
`;

  return { html, warnings };
};

export const exportProposalHtml = async ({ element, proposal }) => {
  const result = await createProposalHtml({ element, proposal });
  if (!result.html) return result;
  const blob = new Blob([result.html], { type: 'text/html;charset=utf-8' });
  downloadBlob(blob, buildExportFileName(proposal, 'html'));
  return result;
};
