import { formatDesignerSizes } from './designerSizes.js';

const escapeHtml = (value) => String(value || '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#039;');

const lines = (value) => escapeHtml(value).replace(/\r?\n/g, '<br>') || '-';

export const resolveDesignerRequestSize = formatDesignerSizes;

export const fileToDataUrl = (file) => new Promise((resolve, reject) => {
  if (!file) return resolve('');
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result || ''));
  reader.onerror = () => reject(new Error('레퍼런스 이미지를 읽지 못했습니다.'));
  reader.readAsDataURL(file);
});

export const createDesignerRequestHtml = ({ form, planSections = [], productType = '', referenceDataUrl = '', referenceDataUrls = [], planReferenceDataUrls = [] }) => {
const fallbackNotes = String(form.requiredRequest || '');
const requiredMarker = '[필수 요청사항]';
const optionalMarker = '[기타 요청사항]';
const requiredIndex = fallbackNotes.indexOf(requiredMarker);
const optionalIndex = fallbackNotes.indexOf(optionalMarker);
const fallbackPlan = {
  ...form,
  requiredFacts: form.requiredFacts || (requiredIndex >= 0
    ? fallbackNotes.slice(requiredIndex + requiredMarker.length, optionalIndex >= 0 ? optionalIndex : undefined).trim()
    : fallbackNotes),
  meetingNotes: form.meetingNotes || (optionalIndex >= 0
    ? fallbackNotes.slice(optionalIndex + optionalMarker.length).trim()
    : '')
};
const plans = planSections.length ? planSections : [fallbackPlan];
const fallbackReferences = referenceDataUrls.length ? referenceDataUrls : [referenceDataUrl].filter(Boolean);
const planBlocks = plans.map((plan, index) => {
  const urls = planReferenceDataUrls.length ? (planReferenceDataUrls[index] || []) : (index === 0 ? fallbackReferences : []);
  const images = urls.map((url, imageIndex) => `<img src="${url}" alt="기획 ${index + 1} 레퍼런스 이미지 ${imageIndex + 1}">`).join('');
  return `<section class="plan"><p class="summary">기획 ${index + 1}</p><div class="plan-grid"><table class="copy"><tr><th>메인</th><td>${lines(plan.mainCopy)}</td></tr><tr><th>서브 1</th><td>${lines(plan.subCopy1)}</td></tr><tr><th>서브 2</th><td>${lines(plan.subCopy2)}</td></tr><tr><th>서브 3</th><td>${lines(plan.subCopy3)}</td></tr><tr><th>서브 4</th><td>${lines(plan.subCopy4)}</td></tr></table><div class="plan-reference"><h2>레퍼런스 ${index + 1}</h2>${images || '<div class="empty">첨부된 레퍼런스 없음</div>'}</div><div class="required plan-required"><strong>기획 ${index + 1} 제작 요청사항</strong><strong>컬러 가이드</strong>${lines(plan.designGuide)}<br><br><strong>필수 요청사항</strong>${lines(plan.requiredFacts)}<br><br><strong>기타 요청사항</strong>${lines(plan.meetingNotes)}</div></div></section>`;
}).join('');
return `<!doctype html>
<html lang="ko"><head>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; img-src data: blob:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'none'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(form.workName || productType || '디자인 요청 기획안')}</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f3f5f9;color:#17233d;font-family:Pretendard,"Noto Sans KR",Arial,sans-serif}.page{width:1100px;margin:40px auto;padding:54px;background:#fff}.eyebrow{color:#3263df;font-size:13px;font-weight:800;letter-spacing:.14em}.page h1{margin:8px 0 32px;font-size:34px}.bar{padding:16px;background:#565a62;color:#fff;text-align:center;font-weight:800}.work{display:grid;min-height:150px;place-items:center;border:1px solid #b8c0cc;border-top:0;font-size:42px;font-weight:800}.meta,.spec{width:100%;border-collapse:collapse}.meta th{width:180px;background:#565a62;color:#fff}.spec th{width:88px;background:#565a62;color:#fff}.meta th,.meta td,.spec th,.spec td{padding:11px 14px;border:1px solid #30343a;text-align:left}.spec{width:400px;margin:36px auto 0}.spec td{white-space:nowrap}.plans{margin-top:48px}.plan+.plan{margin-top:42px}.plan-grid{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(230px,.7fr) minmax(250px,.8fr);gap:0}.copy{width:100%;border-collapse:collapse}.copy th{width:86px;background:#565a62;color:#fff}.copy th,.copy td{padding:14px;border:1px solid #30343a;vertical-align:top}.copy td{height:78px}.summary{margin:0 0 10px;font-weight:800}.plan-reference{padding:20px;background:#f1f1f1}.plan-reference h2{margin:0 0 12px;padding:7px;background:#aaa;color:#fff;font-size:14px;text-align:center}.plan-reference img{display:block;width:100%;max-height:280px;margin-bottom:10px;object-fit:contain;background:#ddd}.empty{display:grid;height:260px;place-items:center;background:#f7f8fa;color:#78849a;font-weight:800;text-align:center}.required{padding:22px;background:#1d2027;color:#fff;line-height:1.7}.required strong{display:block;margin-bottom:10px}.plan-required{margin-top:0;padding:18px;font-size:13px;overflow-wrap:anywhere}.plan-required>strong:first-child{display:inline-block;padding:6px 8px;background:#fff;color:#111;white-space:nowrap}.muted{color:#78849a;font-size:12px}
</style></head><body><main class="page"><p class="eyebrow">DESIGN REQUEST GUIDE</p><h1>디자인 요청 기획안</h1>
<div class="bar">디자인 요청 내용</div><div class="work">${escapeHtml(form.workName)}</div>
<table class="meta"><tr><th>병원</th><td>${escapeHtml(form.hospital)}</td></tr><tr><th>마케팅 담당자</th><td>${escapeHtml(form.marketer)}</td></tr><tr><th>요청일자</th><td>${escapeHtml(form.requestDate)}</td></tr></table>
<table class="spec"><tr><th>사이즈</th><td>${escapeHtml(resolveDesignerRequestSize(form)) || '-'}</td></tr><tr><th>PDF</th><td>${escapeHtml(form.pdfNeeded) || 'X'}</td></tr><tr><th>출력 여부</th><td>${escapeHtml(form.printNeeded) || '-'}</td></tr><tr><th>게시 위치</th><td>${escapeHtml(form.publishLocation) || '-'}</td></tr></table>
<div class="plans">${planBlocks}</div>
</main></body></html>`;
};
