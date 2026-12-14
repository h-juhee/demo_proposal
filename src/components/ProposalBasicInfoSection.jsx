import { useEffect, useState } from 'react';
import ProjectTypeSelect from './ProjectTypeSelect.jsx';
import DateField from './DateField.jsx';
import HospitalNameField from './HospitalNameField.jsx';
import { createProjectTypeHandlers } from '../utils/projectTypeFormHandlers.js';
import { MIN_CONCEPT_COUNT } from '../utils/conceptCount.js';

const SIZE_OPTIONS = [
  'A4(가로)', 'A4(세로)', '팝업', 'DID(가로)', 'DID(세로)',
  '블로그 스킨 (PC/MO)', '블로그 썸네일', '플레이스', '인스타그램',
  '엑스배너', '미니배너', '직접 입력'
];

function FileFormatInput({ value, onChange }) {
  const normalizedValue = Array.isArray(value) ? value.join(', ') : String(value || '');
  const [draft, setDraft] = useState(normalizedValue);
  useEffect(() => setDraft(normalizedValue), [normalizedValue]);
  const handleChange = (nextValue) => {
    setDraft(nextValue);
    onChange(nextValue);
  };

  return (
    <label className="pb-field pb-file-format-field">
      <span className="pb-field-label">파일 형식</span>
      <input value={draft} onChange={(event) => handleChange(event.target.value)} placeholder="예) JPG, PSD" />
      <span className="pb-field-help">여러 형식은 쉼표로 구분해 입력해 주세요.</span>
    </label>
  );
}

function ProposalBasicInfoSection({
  formData,
  onChange,
  hospitalLookup,
  onHospitalSelect,
  projectTypeInvalid,
  requiredFieldErrors = {}
}) {
  const patchForm = (patch) => onChange({ ...formData, ...patch });
  const updateField = (field, value) => onChange({ ...formData, [field]: value });
  const patchProjectType = (patch) => patchForm({ ...patch, sizeOption: '', displaySize: '' });
  const { handleProjectTypeChange, handleProjectTypeOptionChange } = createProjectTypeHandlers(formData, patchProjectType);

  useEffect(() => {
    if (!SIZE_OPTIONS.includes(formData.sizeOption) && formData.displaySize) {
      onChange({ ...formData, sizeOption: '', displaySize: '' });
    }
  }, []);

  const handleSizeOptionChange = (event) => {
    const sizeOption = event.target.value;
    patchForm({
      sizeOption,
      sizeMode: 'manual',
      dimensions: [],
      displaySize: sizeOption === '직접 입력' ? '' : sizeOption,
      productWidth: '',
      productHeight: '',
      productUnit: ''
    });
  };

  return (
    <section className="pb-basic-info-section">
      <h3 className="pb-card-title">기본 정보</h3>
      <div className="pb-field-grid pb-field-grid-4">
        <HospitalNameField
          value={formData.hospitalName}
          onChange={(value) => updateField('hospitalName', value)}
          hospitalLookup={hospitalLookup}
          onHospitalSelect={onHospitalSelect}
          placeholder="예) 데모파랑치과의원"
          required
          hasError={Boolean(requiredFieldErrors.hospitalName)}
        />

        <label className="pb-field core-field">
          <span className="pb-field-label">프로젝트 유형 <em className="required-mark">필수</em></span>
          <ProjectTypeSelect
            value={formData.projectType}
            customValue={formData.customProjectType}
            optionValue={formData.projectTypeOption}
            onChange={handleProjectTypeChange}
            onOptionChange={handleProjectTypeOptionChange}
            onCustomChange={(value) => updateField('customProjectType', value)}
            hasError={projectTypeInvalid || Boolean(requiredFieldErrors.projectType)}
          />
        </label>

        <label className="pb-field pb-size-field">
          <span className="pb-field-label">규격 / 사이즈</span>
          <select value={formData.sizeOption || ''} onChange={handleSizeOptionChange}>
            <option value="">선택</option>
            {SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
          </select>
          {formData.sizeOption === '직접 입력' && (
            <input value={formData.displaySize || ''} onChange={(event) => patchForm({ sizeMode: 'manual', dimensions: [], displaySize: event.target.value, productWidth: '', productHeight: '', productUnit: '' })} placeholder="예) 1080*1080px" aria-label="직접 입력 규격 / 사이즈" />
          )}
        </label>
        <label className="pb-field">
          <span className="pb-field-label">담당 마케터 <em className="required-mark">필수</em></span>
          <input
            value={formData.marketerName || ''}
            onChange={(e) => updateField('marketerName', e.target.value)}
            placeholder="이름을 입력해 주세요"
            required
            aria-invalid={Boolean(requiredFieldErrors.marketerName) || undefined}
          />
        </label>
        <label className="pb-field">
          <span className="pb-field-label">요청일자</span>
          <DateField value={formData.requestDate} onChange={(value) => updateField('requestDate', value)} />
        </label>
        <label className="pb-field">
          <span className="pb-field-label">희망 완료일</span>
          <DateField value={formData.desiredCompletionDate} onChange={(value) => updateField('desiredCompletionDate', value)} />
        </label>
        <label className="pb-field">
          <span className="pb-field-label">실제 사용일 <em>선택</em></span>
          <DateField value={formData.actualUseDate} onChange={(value) => updateField('actualUseDate', value)} />
        </label>
        <FileFormatInput value={formData.fileFormat} onChange={(value) => updateField('fileFormat', value)} />
        <div className="pb-field pb-concept-inline-field">
          <span className="pb-field-label">콘셉트 개수</span>
          <div className="pb-concept-count-input-wrap">
            <input
              className="pb-concept-count-input"
              type="number"
              inputMode="numeric"
              min={MIN_CONCEPT_COUNT}
              step="1"
              value={formData.conceptCount ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                updateField('conceptCount', value === '' ? null : Number(value));
              }}
              onBlur={(event) => {
                const value = Number(event.target.value);
                if (!Number.isSafeInteger(value) || value < MIN_CONCEPT_COUNT) {
                  updateField('conceptCount', MIN_CONCEPT_COUNT);
                }
              }}
              aria-label="콘셉트 개수"
            />
            <span className="pb-concept-count-unit">개</span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ProposalBasicInfoSection;
