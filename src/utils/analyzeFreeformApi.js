export async function requestFreeformAnalysis(text) {
  const extract = pattern => text.match(pattern)?.[0] || '';
  const field = label => text.match(new RegExp('(?:'+label+')\\s*[:：]\\s*([^\\n]+)'))?.[1]?.trim() || '';
  return {
    treatmentService:field('진료|시술') || extract(/치아교정|교정|임플란트|심미치료|미백|충치|스케일링/),
    brandTone:extract(/깔끔한|따뜻한|신뢰감 있는|고급스러운/),
    colorGuide:extract(/블루|그린|베이지|화이트|파란색|초록색/),
    targetProfile:field('타깃|대상') || extract(/직장인|가족|학생|어린이|인근 주민/),
    marketingGoal:field('목적') || extract(/신규 환자 유입|진료 안내|인지도 향상/),
    requiredNotice:field('필수 문구'), prohibitedExpressions:field('금지 문구')
  };
}
