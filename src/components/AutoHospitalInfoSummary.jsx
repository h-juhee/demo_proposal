const SUMMARY_ITEMS = [
  {
    key: 'primaryTreatments',
    label: '주력 진료',
    separator: ' · ',
    fallback: '병원 정보에서 진료과목을 가져오면 표시됩니다.'
  },
  {
    key: 'brandTone',
    label: '브랜드 톤',
    separator: ' · ',
    fallback: '브랜드 톤 정보가 있으면 표시됩니다.'
  },
  {
    key: 'colorGuide',
    label: '컬러 가이드',
    separator: ' · ',
    fallback: '컬러 가이드가 있으면 표시됩니다.'
  },
  {
    key: 'bannedExpressions',
    label: '사용 금지 표현',
    separator: ' / ',
    fallback: '최고 / 최초 / 유일'
  }
];

const MAX_VISIBLE_VALUES = 3;

const toDisplayText = (items, separator, fallback) => {
  const list = Array.isArray(items) ? items.filter((item) => typeof item === 'string' && item.trim()) : [];
  if (!list.length) return fallback;
  return list.slice(0, MAX_VISIBLE_VALUES).join(separator);
};

function AutoHospitalInfoSummary({ primaryTreatments, brandTone, colorGuide, bannedExpressions }) {
  const values = { primaryTreatments, brandTone, colorGuide, bannedExpressions };

  return (
    <section className="pb-hospital-summary">
      <div className="pb-hospital-summary-header">
        <span className="pb-hospital-summary-icon" aria-hidden="true">
          i
        </span>
        <div>
          <p className="pb-hospital-summary-title">자동 반영된 병원 정보</p>
          <p className="pb-hospital-summary-desc">데모 병원 데이터에서 가져온 정보가 함께 반영됩니다.</p>
        </div>
      </div>

      <div className="pb-hospital-summary-grid">
        {SUMMARY_ITEMS.map(({ key, label, separator, fallback }) => (
          <div className="pb-hospital-summary-item" key={key}>
            <span className="pb-hospital-summary-item-label">{label}</span>
            <span className="pb-hospital-summary-item-value">{toDisplayText(values[key], separator, fallback)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default AutoHospitalInfoSummary;
