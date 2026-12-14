import { useEffect, useRef, useState } from 'react';
import { devLog } from '../utils/devLog.js';
import ProposalModeSelectionScreen from './ProposalModeSelectionScreen.jsx';
import ProposalRecipientSelectionScreen from './ProposalRecipientSelectionScreen.jsx';
import DesignerRequestGuideScreen from './DesignerRequestGuideScreen.jsx';
import ProposalBuilderBasicInfoScreen from './ProposalBuilderBasicInfoScreen.jsx';
import { mergeFreeformAnalysisPatch } from '../utils/asyncFreeformMerge.js';

function InputForm({
  formData,
  onChange,
  hospitalLookup,
  onHospitalSelect,
  onGenerate,
  onAnalyzeFreeform,
  onReset,
  isGenerating,
  isPreparingReview,
  isFreeformAnalysisRunning,
  generationError,
  projectTypeInvalid,
  onFreeformNeedCheckChange,
  inputMode,
  onInputModeChange,
  manualConceptCount,
  manualConceptDrafts,
  manualActiveConceptNumber,
  onManualActiveConceptChange,
  onManualConceptFieldChange,
  onOpenManualReviewModal,
  onDistributePastedText,
  builderStep,
  onBuilderStepChange,
  onOpenUpdateHistory,
  onOpenProposalHistory
  ,viewType,
  onViewTypeChange,
  proposal,
  onDesignerConceptFieldChange,
  onOpenDirectorView,
  onDesignerNotionUploadSuccess
}) {
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [isAnalyzingFreeform, setIsAnalyzingFreeform] = useState(false);
  const [freeformAnalyzeError, setFreeformAnalyzeError] = useState('');
  const [freeformAnalyzeStatus, setFreeformAnalyzeStatus] = useState('idle');
  const [freeformNeedCheck, setFreeformNeedCheck] = useState([]);
  const isAnalyzingFreeformRef = useRef(false);
  const latestFormDataRef = useRef(formData);
  latestFormDataRef.current = formData;

  const setBuilderStep = (nextStep) => onBuilderStepChange?.(nextStep);

  useEffect(() => {
    onFreeformNeedCheckChange?.(freeformNeedCheck);
  }, [freeformNeedCheck, onFreeformNeedCheckChange]);

  const handleAnalyzeFreeform = async () => {
    if (isAnalyzingFreeformRef.current || isAnalyzingFreeform || isPreparingReview || isFreeformAnalysisRunning || isGenerating) return;

    const requestFormData = latestFormDataRef.current;
    const text = (requestFormData.freeformRequest || '').trim();
    if (!text) {
      setFreeformAnalyzeError('분석할 내용을 입력해 주세요.');
      return;
    }

    isAnalyzingFreeformRef.current = true;
    setIsAnalyzingFreeform(true);
    setFreeformAnalyzeError('');
    setFreeformAnalyzeStatus('idle');
    setFreeformNeedCheck([]);

    try {
      const { patch, needCheck, fromCache, isStale } = await onAnalyzeFreeform(
        requestFormData.freeformRequest,
        requestFormData
      );
      if (isStale) return;
      devLog('handleAnalyzeFreeform merge result', {
        fromCache,
        targetProfile: patch.targetProfile,
        desiredCompletionDate: patch.desiredCompletionDate,
        actualUseDate: patch.actualUseDate,
        needCheckCount: needCheck.length
      });

      onChange((currentFormData) => mergeFreeformAnalysisPatch({
        requestFormData,
        currentFormData,
        patch
      }));
      setFreeformNeedCheck(needCheck);
      setFreeformAnalyzeStatus('success');
    } catch (error) {
      setFreeformAnalyzeError('AI가 요청 내용을 정리하지 못했습니다. 입력 내용은 유지되어 있으니 다시 시도해 주세요.');
      setFreeformAnalyzeStatus('error');
    } finally {
      isAnalyzingFreeformRef.current = false;
      setIsAnalyzingFreeform(false);
    }
  };

  const handleBasicInfoResetClick = () => {
    const currentMode = inputMode === 'manual' ? 'manual' : 'ai';
    setFreeformNeedCheck([]);
    onReset();
    onInputModeChange?.(currentMode);
    setBuilderStep('basic');
  };

  if (builderStep === 'recipient') {
    return (
      <ProposalRecipientSelectionScreen
        selectedRecipient={selectedRecipient}
        onSelectRecipient={setSelectedRecipient}
        onContinue={(recipient) => setBuilderStep(recipient === 'designer' ? 'designer-guide' : 'mode')}
        onOpenUpdateHistory={onOpenUpdateHistory}
        onOpenProposalHistory={onOpenProposalHistory}
      />
    );
  }

  if (builderStep === 'designer-guide') {
    return (
      <DesignerRequestGuideScreen
        onBack={() => setBuilderStep('recipient')}
        onOpenProposalHistory={onOpenProposalHistory}
        onOpenDirectorView={onOpenDirectorView}
        sharedFormData={formData}
        onSharedFormChange={onChange}
        hospitalLookup={hospitalLookup}
        onHospitalSelect={onHospitalSelect}
        proposal={proposal}
        onConceptFieldChange={onDesignerConceptFieldChange}
        onNotionUploadSuccess={onDesignerNotionUploadSuccess}
      />
    );
  }

  if (builderStep === 'mode') {
    return (
      <ProposalModeSelectionScreen
        selectedMode={inputMode}
        onSelectMode={(mode) => onInputModeChange?.(mode)}
        onContinue={() => setBuilderStep('basic')}
        onBack={() => setBuilderStep('recipient')}
        onOpenUpdateHistory={onOpenUpdateHistory}
        onOpenProposalHistory={onOpenProposalHistory}
      />
    );
  }

  return (
    <ProposalBuilderBasicInfoScreen
      formData={formData}
      onChange={onChange}
      hospitalLookup={hospitalLookup}
      onHospitalSelect={onHospitalSelect}
      inputMode={inputMode === 'manual' ? 'manual' : 'ai'}
      onBackToModeSelect={() => setBuilderStep('mode')}
      onResetInput={handleBasicInfoResetClick}
      onAnalyzeFreeform={handleAnalyzeFreeform}
      onGenerate={onGenerate}
      isAnalyzingFreeform={isAnalyzingFreeform}
      isFreeformAnalysisRunning={isFreeformAnalysisRunning}
      isPreparingReview={isPreparingReview}
      isGenerating={isGenerating}
      generationError={generationError}
      projectTypeInvalid={projectTypeInvalid}
      freeformAnalyzeError={freeformAnalyzeError}
      freeformAnalyzeStatus={freeformAnalyzeStatus}
      manualConceptCount={manualConceptCount}
      manualConceptDrafts={manualConceptDrafts}
      manualActiveConceptNumber={manualActiveConceptNumber}
      onManualActiveConceptChange={onManualActiveConceptChange}
      onManualConceptFieldChange={onManualConceptFieldChange}
      onDistributePastedText={onDistributePastedText}
      onApplyManualConcepts={onOpenManualReviewModal}
      onOpenUpdateHistory={onOpenUpdateHistory}
      viewType={viewType}
      onViewTypeChange={onViewTypeChange}
    />
  );
}

export default InputForm;
