export function downloadProposal({ html, hospitalName }) {
  if (!html) throw new Error('저장할 기획안이 없습니다.');
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = (hospitalName || 'demo') + '-기획안.html';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
