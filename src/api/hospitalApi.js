const clients = [
  ['데모파랑치과의원','치아교정','신뢰감 있는','블루'],
  ['데모봄빛치과의원','심미치료','따뜻한','베이지'],
  ['데모초록치과의원','임플란트','깔끔한','그린']
].map(([hospitalName, treatment, tone, colorGuideText], i) => ({
  id: 'demo-'+i, hospitalName, treatment:[treatment], brandToneKeywords:[tone],
  brandToneText:tone, colorGuideText, designPurpose:'진료 안내', hasBI:false,
  meetingNotes:treatment+' 상담 정보를 처음 방문하는 분도 쉽게 읽을 수 있게 구성해 주세요.'
}));
export async function requestHospitals({search='',signal}={}) {
  signal?.throwIfAborted();
  return clients.filter(c=>c.hospitalName.includes(search.trim()));
}
export async function requestHospitalClient({id,signal}={}) {
  signal?.throwIfAborted();
  return clients.find(c=>c.id===id) ?? null;
}
