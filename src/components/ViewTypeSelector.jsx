export const VIEW_TYPES = {
  INTERNAL: 'internal',
  DIRECTOR: 'director'
};

function ViewTypeSelector({ value = null, onChange, compact = false }) {
  return (
    <fieldset className={`view-type-selector ${compact ? 'is-compact' : ''}`}>
      <legend>보기 유형</legend>
      <div className="view-type-options">
        <label className={value === VIEW_TYPES.INTERNAL ? 'is-selected' : ''}>
          <input
            type="radio"
            name={compact ? 'result-view-type' : 'view-type'}
            value={VIEW_TYPES.INTERNAL}
            checked={value === VIEW_TYPES.INTERNAL}
            onChange={() => onChange?.(VIEW_TYPES.INTERNAL)}
          />
          <span>내부 제작용</span>
        </label>
        <label className={value === VIEW_TYPES.DIRECTOR ? 'is-selected' : ''}>
          <input
            type="radio"
            name={compact ? 'result-view-type' : 'view-type'}
            value={VIEW_TYPES.DIRECTOR}
            checked={value === VIEW_TYPES.DIRECTOR}
            onChange={() => onChange?.(VIEW_TYPES.DIRECTOR)}
          />
          <span>원장 공유용</span>
        </label>
      </div>
      {!compact && <p>같은 기획안을 유지한 채 화면과 저장본의 노출 범위만 변경합니다.</p>}
    </fieldset>
  );
}

export default ViewTypeSelector;
