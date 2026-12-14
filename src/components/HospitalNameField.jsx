import { useEffect, useState } from 'react';

// 병원명 원본 표시값은 그대로 두고, 비교(정확 일치/신선도 판단)에만 쓰는
// 정규화 — 앞뒤 공백 제거 + 대소문자 무시(영문 병원명 대비).
const normalizeHospitalNameForCompare = (value) => String(value || '').trim().toLowerCase();

function HospitalNameField({ value, onChange, hospitalLookup, onHospitalSelect, placeholder, required = false, hasError = false }) {
  const [hospitalEnterMessage, setHospitalEnterMessage] = useState('');
  const [activeHospitalResultIndex, setActiveHospitalResultIndex] = useState(-1);

  useEffect(() => {
    setHospitalEnterMessage('');
    setActiveHospitalResultIndex(-1);
  }, [value]);

  useEffect(() => {
    setActiveHospitalResultIndex((current) => {
      if (!hospitalLookup?.results?.length) return -1;
      if (current < 0) return -1;
      return Math.min(current, hospitalLookup.results.length - 1);
    });
  }, [hospitalLookup?.results]);

  const hasSelectedHospital = Boolean(hospitalLookup?.selectedId);
  const isLoadingHospitalDetail = Boolean(hospitalLookup?.isLoadingDetail);
  const canShowHospitalLookup =
    value.trim().length >= 2 && (!hasSelectedHospital || isLoadingHospitalDetail || Boolean(hospitalLookup?.error));
  const hospitalResults = hospitalLookup?.results || [];
  const activeHospitalResult =
    activeHospitalResultIndex >= 0 && activeHospitalResultIndex < hospitalResults.length
      ? hospitalResults[activeHospitalResultIndex]
      : null;

  const handleHospitalNameKeyDown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Enter'].includes(event.key)) return;
    // 한글 등 IME 조합 중 Enter는 무시 — 조합 확정용 키 입력을 병원 선택으로
    // 오인하지 않도록 한다. preventDefault도 하지 않아 브라우저의 조합 처리를
    // 그대로 둔다(브라우저가 조합 중 Enter의 기본 submit 동작은 이미 억제함).
    if (event.nativeEvent?.isComposing || event.isComposing) return;

    // form submit(기획안 생성)으로 이어지지 않도록 여기서 막는다.
    event.preventDefault();

    // 검색 중이거나 이미 상세 조회 중이면 무시 — 중복 선택/중복 조회 방지.
    if (hospitalLookup?.isSearching || hospitalLookup?.isLoadingDetail) return;

    const typedName = value.trim();
    if (!typedName) return;

    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (hospitalResults.length === 0) return;
      setHospitalEnterMessage('');
      setActiveHospitalResultIndex((current) => {
        const baseIndex = current < 0 ? (event.key === 'ArrowDown' ? -1 : 0) : current;
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        return (baseIndex + delta + hospitalResults.length) % hospitalResults.length;
      });
      return;
    }

    if (hospitalResults.length === 0) {
      setHospitalEnterMessage('일치하는 병원을 찾을 수 없습니다. 병원명을 다시 확인해 주세요.');
      return;
    }

    // hospitalResults가 지금 이 입력값을 검색한 결과인지 확인한다. debounce가
    // 아직 반영되기 전(타이핑 직후~요청 시작 전)에는 hospitalLookup.query가
    // 이전 입력값 그대로라 hospitalResults도 이전 검색어 기준이다 — 이 경우
    // 첫 번째 후보를 잘못 선택하지 않도록 선택 자체를 막는다.
    const normalizedTyped = normalizeHospitalNameForCompare(typedName);
    const normalizedQuery = normalizeHospitalNameForCompare(hospitalLookup?.query);
    if (normalizedQuery !== normalizedTyped) {
      setHospitalEnterMessage('현재 입력값에 맞는 검색 결과가 아직 준비되지 않았습니다. 잠시 후 다시 Enter를 눌러 주세요.');
      return;
    }

    setHospitalEnterMessage('');
    const exactMatch = hospitalResults.find(
      (hospital) => normalizeHospitalNameForCompare(hospital.hospitalName) === normalizedTyped
    );
    onHospitalSelect?.(activeHospitalResult || exactMatch || hospitalResults[0]);
  };

  const hospitalConnectionMessage =
    hasSelectedHospital && !isLoadingHospitalDetail && !hospitalLookup?.error
      ? '데모 병원 정보 연결됨 · 병원 기본 정보가 자동 반영되었습니다.'
      : '';

  return (
    <label className={`core-field hospital-name-field${hasError ? ' has-error' : ''}`}>
      <span className="builder-field-title">병원명{required && <em className="required-mark">필수</em>}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleHospitalNameKeyDown}
        placeholder={placeholder || '예: 데모파랑치과의원'}
        required={required}
        aria-invalid={hasError || undefined}
      />
      {hospitalEnterMessage && <p className="field-error">{hospitalEnterMessage}</p>}
      {canShowHospitalLookup && (
        <div className="hospital-lookup" role="status" aria-live="polite">
          {hospitalLookup?.isSearching && <p className="field-help">병원 정보를 검색하는 중입니다.</p>}
          {hospitalLookup?.error && <p className="field-error">{hospitalLookup.error}</p>}
          {!hospitalLookup?.isSearching && !hospitalLookup?.error && hospitalResults.length === 0 && (
            <p className="field-help">검색 결과가 없습니다.</p>
          )}
          {hospitalResults.length > 0 && (
            <div className="hospital-result-list" role="listbox" aria-label="병원 검색 결과">
              {hospitalResults.map((hospital, index) => (
                <button
                  key={hospital.id}
                  type="button"
                  className={`hospital-result-item ${
                    hospitalLookup?.selectedId === hospital.id || activeHospitalResultIndex === index ? 'selected' : ''
                  }`}
                  onClick={() => onHospitalSelect?.(hospital)}
                  disabled={hospitalLookup?.isLoadingDetail}
                  role="option"
                  aria-selected={hospitalLookup?.selectedId === hospital.id || activeHospitalResultIndex === index}
                >
                  <span>{hospital.hospitalName}</span>
                  {hospitalLookup?.selectedId === hospital.id && hospitalLookup?.isLoadingDetail && (
                    <small>불러오는 중</small>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {isLoadingHospitalDetail && <p className="hospital-connection-status">데모에서 병원 정보를 불러오는 중입니다...</p>}
      {hospitalConnectionMessage && <p className="hospital-connection-status">{hospitalConnectionMessage}</p>}
    </label>
  );
}

export default HospitalNameField;
