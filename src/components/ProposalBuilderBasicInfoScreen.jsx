import { useState } from 'react';
import ProposalBuilderStepHeader from './ProposalBuilderStepHeader.jsx';
import AiPreviewPanel from './AiPreviewPanel.jsx';
import ManualConceptPreviewPanel from './ManualConceptPreviewPanel.jsx';
import proposalBuilderIcon from '../assets/proposal-builder-icon.png';
import ProposalMaterialsSection from './ProposalMaterialsSection.jsx';
import ProjectSettingsCard from './ProjectSettingsCard.jsx';

function ProposalBuilderBasicInfoScreen({
  formData,
  onChange,
  hospitalLookup,
  onHospitalSelect,
  inputMode,
  onBackToModeSelect,
  onResetInput,
  onAnalyzeFreeform,
  onGenerate,
  isAnalyzingFreeform,
  isFreeformAnalysisRunning,
  isPreparingReview,
  isGenerating,
  generationError,
  projectTypeInvalid,
  freeformAnalyzeError,
  freeformAnalyzeStatus,
  manualConceptCount,
  manualConceptDrafts,
  manualActiveConceptNumber,
  onManualActiveConceptChange,
  onManualConceptFieldChange,
  onDistributePastedText,
  onApplyManualConcepts,
  onOpenUpdateHistory,
  viewType,
  onViewTypeChange
}) {
  const isManual = inputMode === 'manual';
  const isAiBusy = isAnalyzingFreeform || isPreparingReview || isFreeformAnalysisRunning || isGenerating;
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  return (
    <div className="pb-shell pb-basic-info-shell">
      <div className="pb-topbar">
        <div className="pb-topbar-brand">
          <span className="pb-topbar-logo" aria-hidden="true">
            <img src={proposalBuilderIcon} alt="" />
          </span>
          <div>
            <strong>제안서 빌더</strong>
            <span>병원 제안서 작성</span>
          </div>
        </div>
        <div className="pb-topbar-actions">
          <button type="button" className="pb-update-history-button" onClick={onOpenUpdateHistory}>
            업데이트 내역
          </button>
          <button type="button" className="pb-reset-button" onClick={() => onResetInput?.()}>
            입력 내용 초기화
          </button>
          <button type="button" className="pb-back-button" onClick={() => onBackToModeSelect?.()}>
            ← 뒤로가기
          </button>
        </div>
      </div>

      <ProposalBuilderStepHeader
        currentStep={2}
        onNavigateToStep={() => onBackToModeSelect?.()}
      />

      <div className="pb-basic-info-columns">
        <div className="pb-basic-info-left">
          <ProjectSettingsCard formData={formData} onChange={onChange} hospitalLookup={hospitalLookup} onHospitalSelect={onHospitalSelect} projectTypeInvalid={projectTypeInvalid} open={isSettingsOpen} onOpenChange={setIsSettingsOpen} />

          <ProposalMaterialsSection
            formData={formData}
            onChange={onChange}
            inputMode={inputMode}
            onDistributePastedText={onDistributePastedText}
            onAnalyze={onAnalyzeFreeform}
            isAiBusy={isAiBusy}
            isAnalyzing={isAnalyzingFreeform || isFreeformAnalysisRunning}
            analyzeError={freeformAnalyzeError}
            analyzeStatus={freeformAnalyzeStatus}
          />
        </div>

        <div className="pb-basic-info-right">
          {isManual ? (
            <ManualConceptPreviewPanel
              viewType={viewType}
              formData={formData}
              conceptCount={manualConceptCount}
              activeNumber={manualActiveConceptNumber}
              drafts={manualConceptDrafts}
              onActiveChange={onManualActiveConceptChange}
              onFieldChange={onManualConceptFieldChange}
              onApply={onApplyManualConcepts}
            />
          ) : (
            <AiPreviewPanel
              formData={formData}
              conceptCount={formData.conceptCount || 1}
              onGenerate={onGenerate}
              isGenerateDisabled={isAiBusy}
              generationError={generationError}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default ProposalBuilderBasicInfoScreen;
