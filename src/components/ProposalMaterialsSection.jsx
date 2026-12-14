import { useState } from 'react';
import { ASSET_MAX_COUNT } from '../utils/requiredAssets.js';

const INPUT_EXAMPLE = `CONCEPT 01
메인 문구: 예시동 약 100평 규모 치과
서브 문구 1: 화·목 야간진료 저녁 8시 30분까지
서브 문구 2: 예시초등학교 인근 · 건물 주차 가능
타깃: 퇴근 후 진료가 필요한 직장인, 자녀와 함께 방문하는 가족 환자, 인근 주민
카피 기획 의도: 규모는 쾌적한 진료 환경으로, 야간진료와 주차는 실제 방문 편의로 자연스럽게 연결합니다.
디자인 기획 의도: 넓고 따뜻한 베이지 인테리어를 배경으로 하고, 100평과 화·목 야간을 시인성 높은 블루 라벨로 처리합니다.
필수 문구: 예시동 약 100평 규모 / 화·목 야간진료 20:30까지 / 주차 2시간 무료 / 예시초등학교 인근 / 데모파랑치과의원
`;

const ACCEPTED_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);


const makeAssetId = () => `asset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function AssetUploader({ title, description, importance, assets, onAdd, onRemove }) {
  const handleFiles = (event) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    files.filter((file) => ACCEPTED_TYPES.has(file.type)).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => onAdd({
        id: makeAssetId(),
        name: file.name,
        category: 'other',
        importance,
        preferredPlacement: 'ai',
        description: importance === 'reference' ? '디자인 분위기와 레이아웃 참고용' : '실제 디자인에 사용할 병원 자료',
        mimeType: file.type,
        previewUrl: String(reader.result || '')
      });
      reader.readAsDataURL(file);
    });
  };

  return (
    <div className="pb-asset-uploader">
      <div className="pb-asset-uploader-head">
        <div><strong>{title}</strong><p>{description}</p></div>
        <label className="pb-secondary-upload-button">
          이미지 추가
          <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleFiles} />
        </label>
      </div>
      {assets.length > 0 ? (
        <div className="pb-asset-preview-grid">
          {assets.map((asset) => (
            <figure key={asset.id} className="pb-asset-preview">
              <img src={asset.previewUrl} alt={asset.name || title} />
              <figcaption title={asset.name}>{asset.name || '이미지'}</figcaption>
              <button type="button" onClick={() => onRemove(asset.id)} aria-label={`${asset.name || '이미지'} 삭제`}>×</button>
            </figure>
          ))}
        </div>
      ) : <p className="pb-empty-assets">등록된 이미지가 없습니다.</p>}
    </div>
  );
}

function ProposalMaterialsSection({
  formData,
  onChange,
  inputMode,
  onDistributePastedText,
  onAnalyze,
  isAiBusy,
  isAnalyzing,
  analyzeError,
  analyzeStatus
}) {
  const [showExample, setShowExample] = useState(true);
  const [distributionResult, setDistributionResult] = useState(null);
  const assets = Array.isArray(formData.requiredAssets) ? formData.requiredAssets : [];
  const referenceAssets = assets.filter((asset) => asset.importance === 'reference');
  const productionAssets = assets.filter((asset) => asset.importance !== 'reference');
  const updateAssets = (next) => onChange({ ...formData, requiredAssets: next.slice(0, ASSET_MAX_COUNT) });
  const addAsset = (asset) => updateAssets([...assets, asset]);
  const removeAsset = (id) => updateAssets(assets.filter((asset) => asset.id !== id));
  const isManual = inputMode === 'manual';
  const hasSourceText = Boolean(String(formData.freeformRequest || '').trim());
  // Distribution only parses the pasted concept text. Project settings are
  // validated later when the proposal is applied/generated, so they must not
  // block this local parsing step.
  const canDistribute = hasSourceText;
  const disabledGuide = !hasSourceText
    ? '분배할 문구를 입력해 주세요.'
    : '';
  const distribute = () => {
    if (!canDistribute) return;
    setDistributionResult(onDistributePastedText?.(formData.freeformRequest) || null);
  };

  return (
    <section className="pb-card pb-materials-card">
      <div className="pb-section-heading"><div><h3>병원 전달 내용 및 기획 자료</h3><p>전달받은 원문과 제작에 필요한 자료를 구분해 입력해 주세요.</p></div></div>
      <div className="pb-field pb-field-full">
        <div className="pb-source-input-heading">
          <label className="pb-field-label" htmlFor="pb-source-request">기획안 생성 내용 입력</label>
          <div className="pb-source-input-actions">
            <button type="button" className="pb-ghost-button pb-gpt-link" disabled={hasSourceText} onClick={() => onChange({...formData, freeformRequest: isManual ? INPUT_EXAMPLE : "직장인을 위한 치아교정 진료 안내를 깔끔한 블루 톤으로 제작해 주세요."})}>데모 예시 입력</button>
            {isManual && <button type="button" className="pb-ghost-button" onClick={() => setShowExample((current) => !current)} aria-expanded={showExample}>{showExample ? '입력 예시 접기' : '입력 예시 보기'}</button>}
          </div>
        </div>
        <span className="pb-field-help">{isManual
          ? '병원 또는 마케팅팀에서 전달받은 내용을 입력해 주세요. 입력한 내용을 바탕으로 CONCEPT별 문구와 디자인 방향을 정리합니다.'
          : '전달받은 내용이 충분하지 않은 경우에도 알고 있는 정보와 제작 목적을 입력해 주세요. AI가 입력 내용을 바탕으로 기획안 항목을 구성합니다.'}
        </span>
        {isManual && showExample && (
          <div className="pb-template-preview pb-source-example" role="region" aria-label="CONCEPT 입력 예시">
            <div className="pb-source-example-heading">
              <strong>입력 예시</strong>
              <span>아래 형식을 참고해 전달받은 내용을 입력해 주세요.</span>
            </div>
            <pre>{INPUT_EXAMPLE}</pre>
          </div>
        )}
        <textarea id="pb-source-request" rows="9" maxLength={4000} value={formData.freeformRequest || ''} onChange={(e) => { setDistributionResult(null); onChange({ ...formData, freeformRequest: e.target.value }); }} placeholder="전달받은 문구, 일정, 강조 내용, 대상, 제작 목적 등을 자유롭게 입력해 주세요." />
        <span className="pb-char-count">{(formData.freeformRequest || '').length} / 4000</span>
        {!isManual && (
          <div className="pb-ai-source-actions">
            <p className="pb-field-help">입력한 내용과 아래 요청사항을 바탕으로 오른쪽 기획 항목이 자동으로 채워집니다.</p>
            <button type="button" className="pb-primary-cta pb-full-width" onClick={onAnalyze} disabled={isAiBusy || !hasSourceText || !formData.projectType}>
              ✦ {isAnalyzing ? 'AI가 정리하는 중입니다...' : analyzeStatus === 'success' ? 'AI 기획 항목 다시 채우기' : 'AI로 기획 항목 채우기'}
            </button>
            {!formData.projectType && <p className="pb-ai-requirements-hint">AI 정리를 사용하려면 위 프로젝트 설정의 필수 항목을 완료해 주세요.</p>}
            {analyzeError && <p className="pb-field-error">{analyzeError}</p>}
            {!analyzeError && analyzeStatus === 'success' && <p className="pb-field-help">정리된 항목을 오른쪽 미리보기에서 확인하고 수정할 수 있어요.</p>}
          </div>
        )}
        {isManual && <><button type="button" className="pb-primary-cta pb-full-width pb-distribute-cta" onClick={distribute} disabled={!canDistribute}>✦ CONCEPT에 문구 분배하기</button>{disabledGuide && <p className="pb-field-help pb-distribute-guide">{disabledGuide}</p>}{distributionResult?.success && <p className="pb-field-help pb-distribute-success" role="status">입력한 문구를 CONCEPT에 분배했습니다. 오른쪽 미리보기에서 확인하고 수정할 수 있습니다.</p>}{distributionResult && !distributionResult.success && !distributionResult.cancelled && <p className="pb-field-help pb-distribute-error" role="alert">문구를 자동 분배하지 못했습니다. CONCEPT 번호와 항목명을 확인해 주세요.</p>}</>}
      </div>
      <div className="pb-material-text-grid">
        <label className="pb-field">
          <span className="pb-field-label">필수 요청사항</span>
          <span className="pb-field-help">정확히 유지할 사실과 반드시 지켜야 할 제작 조건을 적어 주세요.</span>
          <textarea rows="5" value={formData.requiredFacts || ''} onChange={(e) => onChange({ ...formData, requiredFacts: e.target.value })} placeholder={'병원 로고 사용\n진료 시간 정확히 표기\n인물 사진 보정 금지'} />
        </label>
        <label className="pb-field">
          <span className="pb-field-label">기타 요청사항 <em>선택</em></span>
          <span className="pb-field-help">제작 과정에서 참고할 부가 설명을 적어 주세요.</span>
          <textarea rows="5" value={formData.meetingNotes || ''} onChange={(e) => onChange({ ...formData, meetingNotes: e.target.value })} placeholder="일정 협의 내용이나 추가 참고사항을 입력해 주세요." />
        </label>
      </div>
      <div className="pb-material-upload-grid">
        <AssetUploader title="참고 이미지" description="디자인 분위기와 레이아웃 참고용" importance="reference" assets={referenceAssets} onAdd={addAsset} onRemove={removeAsset} />
        <AssetUploader title="사용할 자료" description="실제 디자인에 사용해야 하는 병원 사진 또는 소재" importance="required" assets={productionAssets} onAdd={addAsset} onRemove={removeAsset} />
      </div>
    </section>
  );
}

export default ProposalMaterialsSection;
