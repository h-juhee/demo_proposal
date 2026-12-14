import { useEffect, useMemo, useRef, useState } from 'react';
import { requestHospitalClient, requestHospitals } from './api/hospitalApi.js';
import { normalizeProposal } from './utils/normalizeProposal.js';
import { normalizeConceptCount } from './utils/conceptCount.js';
import { findConceptById, updateConceptById } from './utils/conceptIdentity.js';
import {
  buildInitialManualConceptDrafts,
  buildManualConceptPlanItems,
  countManualDraftMerges,
  buildLockedManualConcepts,
  hasManualDraftContent,
  replaceConceptsWithManualDrafts,
  commitManualRegenerationDrafts,
  createEmptyManualConceptDraft,
  buildGlobalGuideFormDataPatch
} from './utils/manualConceptDraft.js';
import { parseManualConceptPaste, truncateParsedFields, MANUAL_CONCEPT_PASTE_MAX_LENGTH } from './utils/manualConceptPasteParser.js';
import {
  requestProposalPlan,
  buildPayload,
  validatePayload,
  validateRequiredBasicInfo,
  ProposalValidationError
} from './utils/proposalApi.js';
import { resolveProjectType } from './utils/projectTypes.js';
import { cloneFormDataForReview } from './utils/reviewFormData.js';
import { requestFreeformAnalysis } from './utils/analyzeFreeformApi.js';
import { buildFreeformAnalysisPatch } from './utils/freeformAnalysisMerge.js';
import { syncCampaignBriefFromFormEdit } from './utils/campaignDisplayBrief.js';
import { createLatestRequestGuard, mergeFreeformAnalysisPatch } from './utils/asyncFreeformMerge.js';
import { devLog, summarizeError } from './utils/devLog.js';
import { createEmptyKeywordGroups, createEmptyCustomKeywordInputs } from './utils/keywordUtils.js';
import { createProposalHtml, exportProposalHtml } from './utils/exportHtml.js';
import { downloadProposal } from './api/downloadProposal.js';
import {
  clearProposalAuthorName,
  loadProposalAuthorName,
  normalizeProposalAuthorName,
  resolveProposalAuthorName,
  syncProposalAuthorFromMarketer,
  saveProposalAuthorName
} from './utils/proposalAuthor.js';
import { revokeAssetPreviewUrl } from './utils/requiredAssets.js';
import {
  getDefaultProjectTypeOption,
  getProjectTypePreset,
  getProjectTypeProductionFields,
  EMPTY_PRODUCTION_FIELDS
} from './utils/projectTypePresets.js';
import { DEFAULT_PROHIBITED_PHRASES } from './utils/copyConstraints.js';
import { normalizePrintStatus } from './utils/printStatus.js';
import { updateProposalPrintStatus } from './utils/proposalPrintStatus.js';
import { patchConceptField } from './utils/conceptCopySync.js';
import { normalizeExistingDesignRelation } from './utils/existingDesignRelation.js';
import { normalizeMedicalAdReviewStatus } from './utils/medicalAdReviewStatus.js';
import {
  createFormDataSources,
  markUserEditedSources,
  mergeHospitalDataIntoForm,
  isHospitalChange,
  buildHospitalChangeResetState
} from './utils/hospitalFormMerge.js';
import InputForm from './components/InputForm.jsx';
import ProposalPreview from './components/ProposalPreview.jsx';
import EditPanel from './components/EditPanel.jsx';
import EmptyState from './components/EmptyState.jsx';
import ResultActionBar from './components/ResultActionBar.jsx';
import GenerationOverlay from './components/GenerationOverlay.jsx';
import GenerationReviewModal from './components/GenerationReviewModal.jsx';
import { VIEW_TYPES } from './components/ViewTypeSelector.jsx';
import ManualConceptReviewModal from './components/ManualConceptReviewModal.jsx';
import UpdateHistoryModal from './components/UpdateHistoryModal.jsx';
import ProposalHistoryModal from './components/ProposalHistoryModal.jsx';
import { clearProposalSession, resolveLegacyManualSourceText } from './utils/proposalSession.js';
import { saveStoredProposalHistory } from './utils/proposalHistoryStore.js';
import { buildDesignerDirectorProposal } from './utils/designerDirectorProposal.js';

const GENERATION_STAGE_STEPS = {
  'input-ready': 1,
  'request-sent': 2,
  'draft-ready': 3
};

const DEFAULT_PROJECT_TYPE = '';
const normalizeHospitalLookupName = (value) => String(value || '').trim().toLowerCase();
const getTodayDate = () => {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
};

const createEmptyForm = () => {
  // Derived from PROJECT_TYPE_PRESETS rather than hardcoded, so the initial
  // state never drifts out of sync with what selecting this same project type
  // from the dropdown would produce (see InputForm.jsx's handleProjectTypeChange).
  const defaultProjectTypeOption = getDefaultProjectTypeOption(DEFAULT_PROJECT_TYPE);
  const preset = getProjectTypePreset(DEFAULT_PROJECT_TYPE, defaultProjectTypeOption);
  const productionFields = getProjectTypeProductionFields(DEFAULT_PROJECT_TYPE, defaultProjectTypeOption) || EMPTY_PRODUCTION_FIELDS;

  return {
    conceptCount: null,
    hospitalName: '',
    marketerName: '',
    requestDate: getTodayDate(),
    fileFormat: [],
    projectType: DEFAULT_PROJECT_TYPE,
    projectTypeOption: defaultProjectTypeOption,
    customProjectType: '',
    treatment: '',
    // AI 자유입력(InputForm의 "AI로 빠르게 입력하기" textarea) 원문. 생성 버튼
    // 클릭 시 handleGenerate가 이 값으로 자동 분석을 실행한다(analyze-freeform).
    freeformRequest: '',
    // AI 자유입력 분석(targetProfile)의 저장 전용 필드 — 아직 입력 UI는 없고
    // handleAnalyzeFreeform이 비어 있을 때만 채운다. formData 필드명/구조를
    // 그대로 유지하기 위해 다른 짧은 텍스트 필드와 동일한 위치에 둔다.
    targetProfile: '',
    keywordGroups: createEmptyKeywordGroups(),
    customKeywordInputs: createEmptyCustomKeywordInputs(),
    selectedKeywords: [],
    meetingNotes: '',
    hasBI: null,
    logoUrl: '',
    logoFileName: '',
    colorGuide: '',
    documentSize: 'a4',
    pageSize: 'a4',
    sizeMode: preset?.sizeMode || 'manual',
    dimensions: preset?.dimensions || [],
    displaySize: preset?.displaySize || '',
    brandTone: '',
    ...productionFields,
    // Keep the initial production choice visually unselected. Project-type
    // presets can still populate this after the user makes a selection.
    isPrintNeeded: '',
    printFormat: '',
    useLogo: null,
    publishMediumManuallyEdited: false,
    existingDesignNotes: '',
    designPurpose: '',
    existingDesignRelation: '',
    medicalAdReviewStatus: '',
    desiredCompletionDate: '',
    actualUseDate: '',
    copyPriority: 'ai',
    requiredFacts: '',
    requiredNotices: '',
    // Real formData value (not a placeholder) — protects generation by default
    // even if the user never opens this field. See copyConstraints.js.
    prohibitedPhrases: DEFAULT_PROHIBITED_PHRASES.join('\n'),
    brandAssets: [],
    requiredAssets: []
  };
};

const buildRequestSummaryEditModel = (requestSummary, productionInfo) => {
  const production = requestSummary?.production || {};
  const info = productionInfo || {};
  return {
    medium: production.medium || '',
    usageDate: production.usageDate || '',
    printStatus: info.isPrintNeeded || production.printStatus || '',
    medicalAdReviewStatus: info.medicalAdReviewStatus || '',
    requiredFacts: info.requiredFacts || '',
    prohibitedPhrases: info.prohibitedPhrases || '',
    meetingNotes: info.meetingNotes || '',
    fileFormat: info.fileFormat || ''
  };
};

const getSelectedItem = (proposal, selection) => {
  if (!proposal || !selection) return null;
  if (selection.type === 'project') {
    const production = proposal.requestSummary?.production || {};
    return {
      client: proposal.project?.client || '',
      title: proposal.project?.title || '',
      intro: proposal.requestSummary?.overview?.purpose || proposal.project?.subtitle || '',
      projectType: production.projectType || proposal.project?.category || '',
      size: production.size || proposal.productionInfo?.size || '',
      requestDate: proposal.project?.date || '',
      usageDate: production.usageDate || proposal.productionInfo?.actualUseDate || '',
      medicalAdReviewStatus: proposal.productionInfo?.medicalAdReviewStatus || '',
      printStatus: proposal.productionInfo?.isPrintNeeded || '',
      medium: production.medium || proposal.productionInfo?.publishMedium || ''
    };
  }
  if (selection.type === 'concept') return findConceptById(proposal.concepts, selection.id);
  if (selection.type === 'summaryRow') return proposal.summaryRows?.find((row) => row.number === selection.id) || null;
  if (selection.type === 'requestSummary') return buildRequestSummaryEditModel(proposal.requestSummary, proposal.productionInfo);
  return null;
};

const formatExportWarning = (warnings) =>
  warnings && warnings.length
    ? `일부 이미지가 최적화되지 못했습니다 (${warnings.length}개). 원본 화질이거나 표시되지 않았을 수 있습니다.`
    : '';

function App() {
  const restoredSession = null;

  useEffect(() => {
    clearProposalSession();
  }, []);

  const [formData, setFormData] = useState(() => ({ ...createEmptyForm(), ...(restoredSession?.formData || {}) }));
  const formDataRef = useRef(formData);
  formDataRef.current = formData;
  const [formDataSources, setFormDataSources] = useState(createFormDataSources);
  const [formMergeMeta, setFormMergeMeta] = useState({});
  const formDataSourcesRef = useRef(formDataSources);
  formDataSourcesRef.current = formDataSources;
  const formMergeMetaRef = useRef(formMergeMeta);
  formMergeMetaRef.current = formMergeMeta;
  // InputForm의 자유입력 분석에서 나온 "확인 필요" 항목(freeformNeedCheck)을
  // 그대로 보관한다. formData의 일반 입력 필드로 화면에 중복 노출하지 않고,
  // 생성 요청 시점에만 payload에 합쳐 보낸다.
  const [analysisNeedCheck, setAnalysisNeedCheck] = useState([]);
  const [proposal, setProposal] = useState(() => restoredSession?.proposal ?? null);
  const [viewType, setViewType] = useState(VIEW_TYPES.DIRECTOR);
  const [selection, setSelection] = useState(null);
  const [isExportingHtml, setIsExportingHtml] = useState(false);
  const [exportWarning, setExportWarning] = useState('');
  const [isUploadingToNotion, setIsUploadingToNotion] = useState(false);
  const [notionUploadMessage, setNotionUploadMessage] = useState(null);
  const [authorName, setAuthorName] = useState(() => resolveProposalAuthorName({
    sessionAuthorName: restoredSession?.authorName,
    marketerName: restoredSession?.formData?.marketerName,
    storedAuthorName: loadProposalAuthorName() || '데모 기획자'
  }));
  const [authorEditedByUser, setAuthorEditedByUser] = useState(() =>
    restoredSession?.authorEditedByUser ?? Boolean(
      normalizeProposalAuthorName(restoredSession?.authorName)
    )
  );
  const [authorNameError, setAuthorNameError] = useState('');
  const authorNameInputRef = useRef(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isFreeformAnalysisRunning, setIsFreeformAnalysisRunning] = useState(false);
  // handleGenerate가 검토 모달을 열기 전 자유입력(freeformRequest)을 자동
  // 분석하는 동안 true — 실제 기획안 생성(isGenerating)과는 별개 단계라
  // GenerationOverlay는 이 상태를 구독하지 않는다(생성 버튼 중복 클릭 방지용).
  const [isPreparingReview, setIsPreparingReview] = useState(false);
  const [generationError, setGenerationError] = useState('');
  // generationError가 프로젝트 유형 미입력 때문일 때만 true — 기본 정보 입력
  // 화면의 프로젝트 유형 필드에 오류 강조(테두리)와 스크롤/포커스를 주기 위함.
  // 다른 검증 실패(예: 입력 내용 전체 없음)에는 영향을 주지 않는다.
  const [projectTypeInvalid, setProjectTypeInvalid] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);
  const [isUpdateHistoryOpen, setIsUpdateHistoryOpen] = useState(false);
  const [isProposalHistoryOpen, setIsProposalHistoryOpen] = useState(false);
  const [reviewFormData, setReviewFormData] = useState(null);
  // 직접 입력 모드 전용 확인 모달 — AI 모드의 isReviewModalOpen/reviewFormData와
  // 별개다. formData/manualConceptDrafts는 이미 App이 들고 있는 값을 그대로
  // 모달에 넘기므로 별도 복사본(reviewFormData 같은) state는 두지 않는다.
  const [isManualReviewModalOpen, setIsManualReviewModalOpen] = useState(false);
  const [generationCompletedSteps, setGenerationCompletedSteps] = useState(0);
  const [generationSignal, setGenerationSignal] = useState(0);
  const [isInputPanelOpen, setIsInputPanelOpen] = useState(() => !restoredSession?.proposal);
  const [inputMode, setInputMode] = useState(() => restoredSession?.proposal?.generationMode ?? null);
  // 새 3단계 온보딩 플로우("입력 방식 선택" → "기본 정보 입력" → "요청사항
  // 작성")의 현재 위치. 'mode'/'basic'일 때는(그리고 아직 proposal이 없을 때)
  // InputForm이 기존 사이드바 대신 전체 화면 온보딩 화면을 그린다 — 레이아웃
  // 전환 여부를 App이 판단해야 하므로 여기서 상태를 소유하고 InputForm에는
  // props로만 내려준다(리마운트 없이 같은 위치에서 렌더 트리만 바뀐다).
  const [builderStep, setBuilderStep] = useState('recipient');
  const [manualConceptDrafts, setManualConceptDrafts] = useState(() => restoredSession?.manualConceptDrafts ?? null);
  const [manualRawInput, setManualRawInput] = useState(() => restoredSession?.manualRawInput ?? '');
  const legacyManualInputFallbackAppliedRef = useRef(false);
  const [manualActiveConceptNumber, setManualActiveConceptNumber] = useState(1);
  // ManualConceptInputSection의 붙여넣기 textarea/분배 결과는 그 컴포넌트
  // 내부 useState라서 formData/manualConceptDrafts를 초기화해도 저절로
  // 비워지지 않는다 — "입력 내용 초기화"를 누를 때마다 이 값을 올려
  // ManualConceptInputSection을 key로 리마운트시켜 확실히 비운다.
  const [manualPasteResetSignal, setManualPasteResetSignal] = useState(0);
  const [hospitalLookup, setHospitalLookup] = useState({
    isSearching: false,
    isLoadingDetail: false,
    results: [],
    error: '',
    selectedId: '',
    selectedName: '',
    // results가 어떤 검색어에 대한 결과인지 표시 — debounce가 아직 반영되기
    // 전 순간에 Enter로 이전 검색어의 stale한 results를 잘못 선택하지 않도록
    // InputForm의 Enter 핸들러가 formData.hospitalName과 비교하는 용도로만 쓴다.
    query: ''
  });

  const saveUploadedProposalHistory = () => saveStoredProposalHistory({
    formData,
    proposal,
    authorName,
    authorEditedByUser,
    manualConceptDrafts,
    manualRawInput,
    viewType,
    builderStep,
    isInputPanelOpen,
    hospitalLookup: {
      selectedId: hospitalLookup.selectedId,
      selectedName: hospitalLookup.selectedName
    }
  });

  const handleRestoreProposalHistory = (entry) => {
    const restoredHospitalId = entry.hospitalLookup?.selectedId || '';
    const restoredHospitalName = entry.hospitalLookup?.selectedName || entry.formData?.hospitalName || '';
    selectedHospitalIdRef.current = restoredHospitalId;
    selectedHospitalNameRef.current = restoredHospitalName;
    hospitalSearchTermRef.current = restoredHospitalName;
    restoredHospitalSearchSuppressedRef.current = true;
    setFormData({ ...createEmptyForm(), ...(entry.formData || {}) });
    setFormDataSources(createFormDataSources());
    setFormMergeMeta({});
    setAnalysisNeedCheck([]);
    setProposal(entry.proposal || null);
    setAuthorName(entry.authorName || entry.formData?.marketerName || '');
    setAuthorEditedByUser(Boolean(entry.authorEditedByUser));
    setManualConceptDrafts(entry.manualConceptDrafts || null);
    setManualRawInput(entry.manualRawInput || '');
    setHospitalLookup({
      isSearching: false,
      isLoadingDetail: false,
      results: [],
      error: '',
      selectedId: restoredHospitalId,
      selectedName: restoredHospitalName,
      query: restoredHospitalName
    });
    setInputMode(entry.proposal?.generationMode || 'ai');
    setViewType(entry.viewType || VIEW_TYPES.DIRECTOR);
    setSelection(null);
    const isDesignerRecord = entry.builderStep === 'designer-guide';
    setBuilderStep(isDesignerRecord ? 'designer-guide' : 'details');
    setIsInputPanelOpen(isDesignerRecord);
    setIsProposalHistoryOpen(false);
  };

  useEffect(() => {
    setAuthorName((current) => syncProposalAuthorFromMarketer(current, formData.marketerName, authorEditedByUser));
  }, [formData.marketerName, authorEditedByUser]);
  const proposalRef = useRef(null);
  const generateCallCount = useRef(0);
  const lastFocusedElementRef = useRef(null);
  const hospitalDetailRequestSeq = useRef(0);
  const hospitalDetailAbortController = useRef(null);
  const selectedHospitalIdRef = useRef('');
  const selectedHospitalNameRef = useRef('');
  const hospitalSearchTermRef = useRef('');
  const restoredHospitalSearchSuppressedRef = useRef(false);
  const requiredAssetsRef = useRef([]);
  // 마지막으로 성공한 자유입력 분석의 { text, fields }를 기억해, 생성 버튼을
  // freeformRequest 변경 없이 다시 눌러도 analyze-freeform을 재호출하지 않는다.
  const freeformAnalysisCacheRef = useRef({ text: '', fields: null });
  const freeformAnalysisInFlightRef = useRef({ text: '', promise: null });
  const freeformAnalysisRequestGuardRef = useRef(createLatestRequestGuard());
  const inputPanelId = 'input-sidebar-panel';

  const selectedItem = useMemo(() => getSelectedItem(proposal, selection), [proposal, selection]);

  useEffect(() => {
    requiredAssetsRef.current = formData.requiredAssets;
  }, [formData.requiredAssets]);

  // 프로젝트 유형 오류로 강조된 상태에서 사용자가 값을 채우면, 다시 생성
  // 버튼을 누르길 기다리지 않고 그 즉시 강조/메시지를 해제한다.
  useEffect(() => {
    if (!projectTypeInvalid) return;
    if (resolveProjectType(formData)) {
      setProjectTypeInvalid(false);
      setGenerationError('');
    }
  }, [formData.projectType, formData.customProjectType, projectTypeInvalid]);

  useEffect(() => {
    const hasBrandAssets = (formData.brandAssets || []).length > 0;
    setProposal((current) => {
      if (!current || current.brandInfo?.hasBrandAssets === hasBrandAssets) return current;
      return { ...current, brandInfo: { ...current.brandInfo, hasBrandAssets } };
    });
  }, [formData.brandAssets]);

  // Revoke every remaining Object URL on unmount only — reads the ref (not
  // formData) so it always sees the latest array regardless of when unmount
  // actually happens, without re-subscribing this effect on every keystroke.
  useEffect(
    () => () => {
      (requiredAssetsRef.current || []).forEach(revokeAssetPreviewUrl);
    },
    []
  );

  useEffect(() => {
    if (!selection) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelection(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selection]);

  useEffect(() => {
    const search = formData.hospitalName.trim();
    hospitalSearchTermRef.current = search;

    if (restoredHospitalSearchSuppressedRef.current) {
      if (normalizeHospitalLookupName(selectedHospitalNameRef.current) === normalizeHospitalLookupName(search)) {
        setHospitalLookup((current) => ({
          ...current,
          isSearching: false,
          results: [],
          error: '',
          query: search
        }));
        return undefined;
      }
      restoredHospitalSearchSuppressedRef.current = false;
    }

    if (hospitalLookup.isLoadingDetail) {
      setHospitalLookup((current) => ({
        ...current,
        isSearching: false,
        results: [],
        error: ''
      }));
      return undefined;
    }

    if (search.length < 2) {
      selectedHospitalIdRef.current = '';
      selectedHospitalNameRef.current = '';
      setHospitalLookup((current) => ({
        ...current,
        isSearching: false,
        results: [],
        error: '',
        selectedId: '',
        selectedName: '',
        query: ''
      }));
      return undefined;
    }

    if (
      selectedHospitalIdRef.current &&
      normalizeHospitalLookupName(selectedHospitalNameRef.current) === normalizeHospitalLookupName(search)
    ) {
      setHospitalLookup((current) => ({
        ...current,
        selectedId: selectedHospitalIdRef.current,
        selectedName: selectedHospitalNameRef.current,
        isSearching: false,
        results: [],
        error: '',
        query: search
      }));
      return undefined;
    }

    selectedHospitalIdRef.current = '';
    selectedHospitalNameRef.current = '';

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setHospitalLookup((current) => ({ ...current, isSearching: true, error: '', selectedId: '', selectedName: '' }));
      try {
        const results = await requestHospitals({ search, signal: controller.signal });
        if (hospitalSearchTermRef.current !== search) return;
        // query는 results와 항상 같은 setState 호출에서 함께 갱신한다 — 이
        // search가 이번 결과가 실제로 어떤 입력값에 대한 것인지 나타내는
        // 유일한 기준이 되도록 하기 위함(Enter 핸들러의 stale 방지용).
        setHospitalLookup((current) => ({ ...current, isSearching: false, results, error: '', selectedName: '', query: search }));
      } catch (error) {
        if (controller.signal.aborted) return;
        if (hospitalSearchTermRef.current !== search) return;
        setHospitalLookup((current) => ({
          ...current,
          isSearching: false,
          results: [],
          error: error.message || '병원 정보를 검색하지 못했습니다.',
          selectedName: '',
          query: ''
        }));
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [formData.hospitalName, hospitalLookup.selectedId, hospitalLookup.selectedName, hospitalLookup.isLoadingDetail]);

  const handleHospitalSelect = async (hospital) => {
    if (!hospital?.id) return;

    setNotionUploadMessage(null);
    selectedHospitalIdRef.current = hospital.id;
    selectedHospitalNameRef.current = hospital.hospitalName || '';
    hospitalSearchTermRef.current = hospital.hospitalName || formData.hospitalName.trim();
    hospitalDetailRequestSeq.current += 1;
    const requestId = hospitalDetailRequestSeq.current;
    hospitalDetailAbortController.current?.abort();
    const controller = new AbortController();
    hospitalDetailAbortController.current = controller;

    setHospitalLookup((current) => ({
      ...current,
      isLoadingDetail: true,
      error: '',
      selectedId: hospital.id,
      selectedName: hospital.hospitalName || ''
    }));
    try {
      const client = await requestHospitalClient({ id: hospital.id, signal: controller.signal });
      if (requestId !== hospitalDetailRequestSeq.current || selectedHospitalIdRef.current !== hospital.id) return;
      const selectedName = client?.hospitalName || hospital.hospitalName || '';
      selectedHospitalNameRef.current = selectedName;
      hospitalSearchTermRef.current = selectedName;

      // 첫 병원 선택/같은 병원 재선택과 "다른 병원으로 변경"을 구분한다 — 병원
      // 변경일 때만 이전 병원에 종속된 값(브랜드 톤/진료·서비스/마케팅 목적/
      // 컬러 가이드/미팅 기록/금지 표현/브랜드 자료/로고/keywordGroups/자유
      // 입력 등)을 모두 초기화하고, 프로젝트 유형·실제 사용일·희망 완료일만
      // 이어서 유지한다.
      const hospitalChanged = isHospitalChange(formMergeMetaRef.current.hospitalId, hospital.id);
      if (hospitalChanged) {
        // 자유 입력 AI 분석 캐시/진행 중 요청/needCheck도 이전 병원 문장 기준이므로
        // 함께 비워, 새 병원의 분석·기획안 생성에 A 병원 흔적이 섞이지 않게 한다.
        freeformAnalysisCacheRef.current = { text: '', fields: null };
        freeformAnalysisInFlightRef.current = { text: '', promise: null };
        setAnalysisNeedCheck([]);
        // 직접 입력 draft도 이전 병원의 콘셉트 문구 기준이므로 함께 비워, 새
        // 병원으로 넘어갔을 때 다시 직접 입력 모드에 들어가면 새 기획안(또는
        // 빈 draft)에서 다시 초기화되게 한다.
        setManualConceptDrafts(null);
        setInputMode('ai');
      }

      // mergeHospitalDataIntoForm never touches requiredAssets itself — on an
      // actual hospital change we clear them here instead (see
      // buildHospitalChangeResetState, which now resets requiredAssets along
      // with the other hospital-dependent fields), revoking each asset's
      // Object URL first so the old hospital's blob: previews don't leak.
      setFormData((current) => {
        if (hospitalChanged) (current.requiredAssets || []).forEach(revokeAssetPreviewUrl);

        const base = hospitalChanged
          ? buildHospitalChangeResetState(current, createEmptyForm())
          : { formData: current, sources: formDataSourcesRef.current, meta: formMergeMetaRef.current };

        const merged = mergeHospitalDataIntoForm(base.formData, client || hospital, base.sources, base.meta);
        setFormDataSources(merged.sources);
        setFormMergeMeta(merged.meta);
        return merged.formData;
      });
      setHospitalLookup((current) => ({
        ...current,
        isLoadingDetail: false,
        results: [],
        error: '',
        selectedId: hospital.id,
        selectedName: selectedName || current.selectedName || '',
        query: selectedName || current.query
      }));
    } catch (error) {
      if (controller.signal.aborted) return;
      if (requestId !== hospitalDetailRequestSeq.current || selectedHospitalIdRef.current !== hospital.id) return;
      setHospitalLookup((current) => ({
        ...current,
        isLoadingDetail: false,
        error: error.message || '병원 상세 정보를 불러오지 못했습니다.'
      }));
    }
  };

  const analyzeFreeformWithCache = async (freeformRequest, sourceFormData = formData) => {
    const requestId = freeformAnalysisRequestGuardRef.current.begin();
    const text = String(freeformRequest || '').trim();
    if (!text) {
      return { fields: {}, patch: {}, needCheck: [], fromCache: false, isStale: false };
    }

    const cache = freeformAnalysisCacheRef.current;
    let fields = cache.fields;
    let fromCache = false;

    if (cache.text === text && fields) {
      fromCache = true;
      devLog('analyzeFreeformWithCache skipped (cached)', { length: text.length });
    } else {
      const inFlight = freeformAnalysisInFlightRef.current;
      let promise = inFlight.text === text ? inFlight.promise : null;

      if (!promise) {
        devLog('analyzeFreeformWithCache start', { length: text.length });
        promise = requestFreeformAnalysis(text);
        freeformAnalysisInFlightRef.current = { text, promise };
      } else {
        devLog('analyzeFreeformWithCache reused in-flight request', { length: text.length });
      }

      setIsFreeformAnalysisRunning(true);
      try {
        fields = await promise;
        if (freeformAnalysisRequestGuardRef.current.isLatest(requestId)) {
          freeformAnalysisCacheRef.current = { text, fields };
        }
      } catch (error) {
        if (!freeformAnalysisRequestGuardRef.current.isLatest(requestId)) {
          return { fields: {}, patch: {}, needCheck: [], fromCache, isStale: true };
        }
        throw error;
      } finally {
        if (freeformAnalysisInFlightRef.current.promise === promise) {
          freeformAnalysisInFlightRef.current = { text: '', promise: null };
          setIsFreeformAnalysisRunning(false);
        }
      }
    }

    if (!freeformAnalysisRequestGuardRef.current.isLatest(requestId)) {
      return { fields: {}, patch: {}, needCheck: [], fromCache, isStale: true };
    }

    const { patch, needCheck } = buildFreeformAnalysisPatch(sourceFormData, freeformRequest, fields);
    return { fields, patch, needCheck, fromCache, isStale: false };
  };

  // 생성 버튼을 누르면 바로 API를 호출하지 않는다. freeformRequest(자유입력
  // 원문)가 있으면 먼저 analyze-freeform을 자동 실행해 그 결과를 formData
  // 복사본에 병합하고, 그 복사본으로 기존 QA-002 validation
  // (hasMeaningfulUserInput)을 확인한 뒤 최종 확인 모달을 연다 — 실제 생성
  // 요청은 handleConfirmGenerate에서만 보낸다. formData 원본은 여기서 절대
  // 갱신하지 않는다(모달에서 취소하면 상세 값이 그대로 보존되어야 하므로).
  const handleGenerate = async () => {
    if (isGenerating || isPreparingReview) return;

    if (proposal?.generationMode === 'manual') {
      setIsManualReviewModalOpen(true);
      return;
    }

    const requestFormData = formDataRef.current;
    const freeformRequest = requestFormData.freeformRequest || '';
    const trimmedFreeformRequest = freeformRequest.trim();

    setGenerationError('');

    let workingFormData = requestFormData;
    let workingNeedCheck = analysisNeedCheck;

    if (trimmedFreeformRequest) {
      setIsPreparingReview(true);
      try {
        const { patch, needCheck, fromCache, isStale } = await analyzeFreeformWithCache(freeformRequest, requestFormData);
        if (isStale) return;
        devLog('handleGenerate() analyze-freeform merge result', {
          fromCache,
          needCheckCount: needCheck.length
        });
        workingFormData = mergeFreeformAnalysisPatch({
          requestFormData,
          currentFormData: formDataRef.current,
          patch
        });
        workingNeedCheck = needCheck;
      } catch (error) {
        devLog('handleGenerate() analyze-freeform failed', summarizeError(error));
        setGenerationError(error.message || '입력 내용 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
        return;
      } finally {
        setIsPreparingReview(false);
      }
    }

    try {
      const mergedFormData = { ...workingFormData, analysisNeedCheck: workingNeedCheck };
      validatePayload(buildPayload(mergedFormData), mergedFormData);
    } catch (error) {
      setGenerationError(
        error instanceof ProposalValidationError
          ? error.message
          : error.message || '기획안 생성 중 오류가 발생했습니다. 입력 내용을 확인하고 다시 시도해 주세요.'
      );
      setProjectTypeInvalid(error instanceof ProposalValidationError && error.field === 'projectType');
      return;
    }

    lastFocusedElementRef.current = document.activeElement;
    setAnalysisNeedCheck(workingNeedCheck);
    setReviewFormData(cloneFormDataForReview(workingFormData));
    setIsReviewModalOpen(true);
  };

  const handleAnalyzeFreeformFromInput = async (freeformRequest, sourceFormData) => {
    const result = await analyzeFreeformWithCache(freeformRequest, sourceFormData);
    devLog('handleAnalyzeFreeformFromInput merge result', {
      fromCache: result.fromCache,
      targetProfile: result.patch.targetProfile,
      desiredCompletionDate: result.patch.desiredCompletionDate,
      actualUseDate: result.patch.actualUseDate,
      needCheckCount: result.needCheck.length
    });
    return result;
  };

  const handleCancelReview = () => {
    if (isGenerating) return;
    setIsReviewModalOpen(false);
    setReviewFormData(null);
    lastFocusedElementRef.current?.focus?.();
    lastFocusedElementRef.current = null;
  };

  const handleReviewFormChange = (nextData) => {
    setReviewFormData((current) => syncCampaignBriefFromFormEdit(current || {}, nextData));
  };

  const handleConfirmGenerate = async (options = {}) => {
    const config = options?.nativeEvent ? {} : options;
    generateCallCount.current += 1;
    const callId = generateCallCount.current;
    devLog(`handleConfirmGenerate() call #${callId}`, { isGenerating });

    const finalFormData = config.formData ?? reviewFormData;
    const generationMode = config.generationMode ?? proposal?.generationMode ?? inputMode ?? 'ai';
    const sourceManualDrafts = config.manualDrafts ?? manualConceptDrafts;

    if (isGenerating || !finalFormData) {
      devLog(`handleConfirmGenerate() call #${callId} skipped — isGenerating already true or no reviewFormData`);
      return;
    }

    const shouldLockManualConcepts = generationMode === 'manual' && hasManualDraftContent(sourceManualDrafts);
    const lockedManualConcepts = shouldLockManualConcepts ? buildLockedManualConcepts(sourceManualDrafts) : [];

    setIsGenerating(true);
    setGenerationError('');
    setGenerationCompletedSteps(0);
    try {
      const plan = await requestProposalPlan(
        {
          ...finalFormData,
          analysisNeedCheck,
          ...(lockedManualConcepts.length > 0 ? { lockedManualConcepts } : {})
        },
        (stage) => {
          const step = GENERATION_STAGE_STEPS[stage];
          if (step) setGenerationCompletedSteps((current) => Math.max(current, step));
        }
      );
      devLog(`handleConfirmGenerate() call #${callId} normalizeProposal start`);
      setFormData(finalFormData);

      const normalized = normalizeProposal(plan, finalFormData);
      const finalConcepts = shouldLockManualConcepts
        ? replaceConceptsWithManualDrafts(normalized.concepts, sourceManualDrafts)
        : normalized.concepts;
      const { mergedConceptCount, mergedFieldCount } = shouldLockManualConcepts
        ? countManualDraftMerges(normalized.concepts, sourceManualDrafts)
        : { mergedConceptCount: 0, mergedFieldCount: 0 };
      devLog(`handleConfirmGenerate() call #${callId} manual concept preservation`, {
        shouldLockManualConcepts,
        mergedConceptCount,
        mergedFieldCount
      });

      setProposal({
        ...normalized,
        concepts: finalConcepts,
        generationMode,
        ...(generationMode === 'manual' ? { manualInput: formData.freeformRequest || proposal?.manualInput || manualRawInput } : {})
      });
      devLog(`handleConfirmGenerate() call #${callId} normalizeProposal done`);
      setGenerationCompletedSteps(4);
      setSelection(null);
      // 새로 생성된 콘셉트 기준으로 다시 초기화되도록 이전 직접 입력 draft를
      // 비운다 — 다음에 직접 입력 모드에 들어가면 이번에 새로 생성된(그리고
      // 방금 확정 문구가 우선 반영된) concept 값을 초기값으로 보여준다.
      setManualConceptDrafts(generationMode === 'manual' ? sourceManualDrafts : null);
      setGenerationSignal((current) => current + 1);
      setIsReviewModalOpen(false);
      setIsManualReviewModalOpen(false);
      setReviewFormData(null);
      lastFocusedElementRef.current = null;
      // AI 생성이 실제로 성공해 새 proposal이 반영된 시점에만 접는다.
      // 생성 실패/validation 실패 경로는 이 줄을
      // 지나지 않으므로 왼쪽 패널 상태에 영향을 주지 않는다.
      setIsInputPanelOpen(false);
      // "기본 정보 입력" 온보딩 화면(builderStep==='basic')에서 새로 추가된
      // "기획안 생성하기" 버튼으로 생성했을 수도 있으므로, 생성 성공 시점에
      // details로 넘겨 온보딩을 벗어난다 — handleConfirmManualReview와 동일한
      // 패턴. 이미 details여도 그대로이므로 레거시 흐름에는 영향 없다.
      setBuilderStep('details');
      await new Promise((resolve) => setTimeout(resolve, 350));
    } catch (error) {
      devLog(`handleConfirmGenerate() call #${callId} caught error`, summarizeError(error));
      // validation 실패든 API 실패든 모달을 열어 둔 채 수정값을 유지해 재시도할
      // 수 있게 한다(reviewFormData/isReviewModalOpen을 건드리지 않음).
      setGenerationError(
        error instanceof ProposalValidationError
          ? error.message
          : error.message || '기획안 생성 중 오류가 발생했습니다. 입력 내용을 확인하고 다시 시도해 주세요.'
      );
      setProjectTypeInvalid(error instanceof ProposalValidationError && error.field === 'projectType');
    } finally {
      setIsGenerating(false);
      setGenerationCompletedSteps(0);
      devLog(`handleConfirmGenerate() call #${callId} finished`);
    }
  };

  const handleReset = () => {
    clearProposalSession();
    clearProposalAuthorName();
    (formData.requiredAssets || []).forEach(revokeAssetPreviewUrl);
    setFormData(createEmptyForm());
    setFormDataSources(createFormDataSources());
    setFormMergeMeta({});
    setAnalysisNeedCheck([]);
    setProposal(null);
    setAuthorName('');
    setAuthorEditedByUser(false);
    setAuthorNameError('');
    setSelection(null);
    setGenerationError('');
    setExportWarning('');
    setIsInputPanelOpen(true);
    setIsReviewModalOpen(false);
    setReviewFormData(null);
    setManualConceptDrafts(null);
    setManualPasteResetSignal((current) => current + 1);
    setInputMode('ai');
    setBuilderStep('recipient');
    setViewType(VIEW_TYPES.DIRECTOR);
  };

  const handleBackToInput = () => {
    setSelection(null);
    setBuilderStep('basic');
    setIsInputPanelOpen(true);
  };

  const handleFormChange = (nextDataOrUpdater) => {
    const previousData = formDataRef.current;
    const nextData = typeof nextDataOrUpdater === 'function'
      ? nextDataOrUpdater(previousData)
      : nextDataOrUpdater;
    const nextExistingDesignRelation = normalizeExistingDesignRelation(nextData.existingDesignRelation);
    const currentExistingDesignRelation = normalizeExistingDesignRelation(previousData.existingDesignRelation);
    const nextMedicalAdReviewStatus = normalizeMedicalAdReviewStatus(nextData.medicalAdReviewStatus);
    const currentMedicalAdReviewStatus = normalizeMedicalAdReviewStatus(previousData.medicalAdReviewStatus);

    setFormDataSources((current) => markUserEditedSources(current, previousData, nextData));
    formDataRef.current = nextData;
    setFormData(nextData);

    if (
      nextExistingDesignRelation !== currentExistingDesignRelation ||
      nextMedicalAdReviewStatus !== currentMedicalAdReviewStatus
    ) {
      setProposal((current) =>
        current
          ? {
              ...current,
              productionInfo: {
                ...current.productionInfo,
                existingDesignRelation: nextExistingDesignRelation,
                medicalAdReviewStatus: nextMedicalAdReviewStatus
              }
            }
          : current
      );
    }
  };

  const handleExportHtml = async () => {
    if (!proposal || !proposalRef.current || isExportingHtml) return;

    setIsExportingHtml(true);
    setExportWarning('');
    try {
      const { warnings } = await exportProposalHtml({
        element: proposalRef.current,
        proposal
      });
      setExportWarning(formatExportWarning(warnings));
    } finally {
      setIsExportingHtml(false);
    }
  };

  const handleOpenDesignerGuide = () => {
    setSelection(null);
    setIsInputPanelOpen(true);
    setBuilderStep('designer-guide');
  };

  const handleOpenDirectorView = (designerDraft) => {
    setSelection(null);
    if (designerDraft?.form && Array.isArray(designerDraft.plans)) {
      const result = buildDesignerDirectorProposal(
        formDataRef.current,
        designerDraft.form,
        designerDraft.plans,
        designerDraft.proposal || proposal
      );
      setFormData(result.formData);
      setProposal(result.proposal);
      setViewType(VIEW_TYPES.DIRECTOR);
      setGenerationSignal((current) => current + 1);
      setIsInputPanelOpen(false);
      return;
    }
    if (proposal) {
      setViewType(VIEW_TYPES.DIRECTOR);
      setIsInputPanelOpen(false);
      return;
    }
    setIsInputPanelOpen(true);
    setBuilderStep(inputMode ? 'basic' : 'mode');
  };

  const notionUploadHint = !proposal
    ? '기획안을 먼저 생성해 주세요.'
    : !hospitalLookup.selectedId
      ? '검색 목록에서 데모 병원을 선택해 주세요.'
      : !proposalRef.current
        ? 'HTML 파일을 생성할 수 없습니다.'
        : '';

  const handleUploadToNotion = async () => {
    if (isUploadingToNotion) return;
    const normalizedAuthorName = normalizeProposalAuthorName(authorName);
    if (!normalizedAuthorName) {
      setAuthorNameError('작성자 이름을 입력해 주세요.');
      authorNameInputRef.current?.focus();
      return;
    }
    setIsUploadingToNotion(true);
    setNotionUploadMessage(null);
    setAuthorNameError('');
    try {
      if (!proposal) throw new Error('기획안을 먼저 생성해 주세요.');
      if (!hospitalLookup.selectedId) throw new Error('검색 목록에서 데모 병원을 선택해 주세요.');

      const { html, warnings } = await createProposalHtml({ element: proposalRef.current, proposal });
      if (!html) throw new Error('HTML 파일 생성에 실패했습니다.');
      downloadProposal({
        hospitalName: hospitalLookup.selectedName || formData.hospitalName,
        html
      });
      const savedAuthorName = saveProposalAuthorName(normalizedAuthorName);
      setAuthorName(savedAuthorName);
      const historyResult = await saveUploadedProposalHistory();
      setExportWarning(formatExportWarning(warnings));
      setNotionUploadMessage({
        type: 'success',
        text: historyResult.warning || '기획안 HTML 다운로드를 요청했습니다.'
      });
    } catch (error) {
      console.error('[demo-download]', { code: error?.code || 'client_error', type: error?.name || 'Error' });
      if (String(error?.code || '').startsWith('AUTHOR_NAME_')) {
        setAuthorNameError(error.message);
        authorNameInputRef.current?.focus();
      }
      setNotionUploadMessage({ type: 'error', text: error?.message || '잠시 후 다시 시도해 주세요.' });
    } finally {
      setIsUploadingToNotion(false);
    }
  };

  const handleAuthorNameChange = (value) => {
    setAuthorName(value);
    setAuthorEditedByUser(true);
    if (value.trim()) setAuthorNameError('');
  };

  // 표지(project)의 mainColor/subColor/textColor/heroTextColor는 더 이상
  // 사용자가 편집할 수 있는 필드가 아니다 — 기획안 문서 테마는 항상 고정값
  // (buildProjectMeta의 DEFAULT_MAIN_COLOR/DEFAULT_SUB_COLOR)에서만 나오므로
  // palette를 다시 계산할 필요가 없다.
  const handleProjectChange = (field, value) => {
    setProposal((current) => {
      if (!current) return current;

      if (field === 'printStatus') return updateProposalPrintStatus(current, value);

      if (field === 'fileFormat') {
        return { ...current, productionInfo: { ...(current.productionInfo || {}), fileFormat: value } };
      }

      if (field === 'intro') {
        return {
          ...current,
          project: { ...current.project, subtitle: value },
          requestSummary: {
            ...(current.requestSummary || {}),
            overview: { ...(current.requestSummary?.overview || {}), purpose: value }
          }
        };
      }

      if (['projectType', 'size', 'usageDate', 'medium'].includes(field)) {
        return {
          ...current,
          requestSummary: {
            ...(current.requestSummary || {}),
            production: { ...(current.requestSummary?.production || {}), [field]: value }
          }
        };
      }

      if (field === 'medicalAdReviewStatus') {
        return { ...current, productionInfo: { ...(current.productionInfo || {}), medicalAdReviewStatus: value } };
      }

      const projectField = field === 'requestDate' ? 'date' : field;
      return {
        ...current,
        project: { ...current.project, [projectField]: value }
      };
    });
  };

  const handleConceptChange = (conceptId, field, value) => {
    setProposal((current) => {
      if (!current) return current;

      const nextValue = field === 'targets' ? value.split(/[\n,]/).map((tag) => tag.trim()).filter(Boolean) : value;
      const nextConcepts = updateConceptById(current.concepts, conceptId, (item) => patchConceptField(item, field, nextValue));

      // 콘셉트 상세와 하단 시안 요약이 서로 다른 복사본을 들고 있어 편집 후
      // 내용이 어긋나지 않도록, 요약 생성 시 사용하는 대응 필드를 함께 갱신한다.
      const summaryFieldByConceptField = {
        copyHierarchyMain: 'keyCopy',
        mainCopy: 'keyCopy',
        targets: 'target',
        copyIntent: 'designCore'
      };
      const summaryField = summaryFieldByConceptField[field];
      if (!summaryField) return { ...current, concepts: nextConcepts };

      const editedConcept = nextConcepts.find((concept) => concept.id === conceptId);
      const summaryValue = field === 'targets' ? nextValue.join('\n') : nextValue;
      const nextSummaryRows = (current.summaryRows || []).map((row) =>
        row.number === editedConcept?.number ? { ...row, [summaryField]: summaryValue } : row
      );

      return { ...current, concepts: nextConcepts, summaryRows: nextSummaryRows };
    });
  };

  const handleConceptAnnotationsChange = (conceptId, annotations) => {
    setProposal((current) => {
      if (!current) return current;
      const nextConcepts = updateConceptById(current.concepts, conceptId, (item) => ({
        ...item,
        imageAnnotations: annotations,
        // A newly edited vector overlay is now the final state; an older
        // flattened render must not continue to win the display fallback.
        annotatedImageUrl: ''
      }));
      return { ...current, concepts: nextConcepts };
    });
  };

  const handleConceptImageChange = (conceptId, imageUrl, imageFileName) => {
    setProposal((current) => {
      if (!current) return current;

      const nextConcepts = updateConceptById(current.concepts, conceptId, (item) => ({
        ...item,
        imageUrl,
        imageFileName,
        annotatedImageUrl: '',
        previewUrl: ''
      }));
      return { ...current, concepts: nextConcepts };
    });
  };

  // 아직 기획안이 없을 때 직접 입력 대시보드가 보여줄 CONCEPT 탭 개수의
  // 기본값 — normalizeProposal의 콘셉트 최대 개수 규칙
  // (MAX_CONCEPT_COUNT)을 그대로 재사용한다(별도 숫자를 하드코딩하지 않음).
  const manualConceptCount = normalizeConceptCount(formData.conceptCount);

  useEffect(() => {
    if (inputMode !== 'manual' || legacyManualInputFallbackAppliedRef.current) return;
    legacyManualInputFallbackAppliedRef.current = true;
    const legacyText = String(manualRawInput || '').trim();
    if (!legacyText) return;
    setFormData((current) => {
      const sourceText = resolveLegacyManualSourceText(current.freeformRequest, manualRawInput);
      return sourceText === current.freeformRequest ? current : { ...current, freeformRequest: sourceText };
    });
  }, [inputMode, manualRawInput]);

  useEffect(() => {
    setManualActiveConceptNumber((current) => Math.min(current, manualConceptCount));
    setManualConceptDrafts((current) => current
      ? Object.fromEntries(Object.entries(current).filter(([number]) => Number(number) <= manualConceptCount))
      : current);
  }, [manualConceptCount]);

  // 직접 입력 모드에 처음 들어올 때만 draft를 현재 proposal 값으로 초기화한다
  // (이미 draft가 있으면 그대로 둔다 — 모드를 오가며 작성 중인 내용이 사라지지
  // 않아야 하므로).
  const handleInputModeChange = (nextMode) => {
    if (nextMode === 'manual' && !manualConceptDrafts) {
      setManualConceptDrafts(buildInitialManualConceptDrafts(proposal, manualConceptCount));
      setManualActiveConceptNumber(1);
    }
    setInputMode(nextMode);
  };

  const handleManualConceptFieldChange = (number, field, value) => {
    setManualConceptDrafts((current) => {
      const base = current || buildInitialManualConceptDrafts(proposal, manualConceptCount);
      const existingDraft = base[number] || createEmptyManualConceptDraft();
      return { ...base, [number]: { ...existingDraft, [field]: value } };
    });
  };

  // "붙여넣은 내용 자동 분배" — CONCEPT별 필드를 하나씩 입력하는 수고를 줄이기
  // 위한 보조 기능. 전적으로 클라이언트 문자열 파싱(parseManualConceptPaste)
  // 만 쓰고 fetch/axios/XMLHttpRequest 등 어떤 네트워크 호출도 하지 않는다 —
  // 아래 함수 어디에도 API 호출이 없다는 점이 이 요구사항을 코드로 보장한다.
  // 결과는 manualConceptDrafts에만 반영되고(proposal은 절대 건드리지 않음),
  // 실제 기획안 반영은 항상 "입력 내용 그대로 반영하기"(handleApplyManualConcepts)를
  // 사용자가 눌렀을 때만 일어난다.
  const handleDistributePastedText = (rawText) => {
    const trimmed = String(rawText || '').slice(0, MANUAL_CONCEPT_PASTE_MAX_LENGTH);
    const { byConcept, unassignedLines, globalGuide } = parseManualConceptPaste(trimmed, manualActiveConceptNumber);
    const { byConcept: limited, truncatedFieldKeys } = truncateParsedFields(byConcept);
    const conceptNumbers = Object.keys(limited)
      .map(Number)
      .sort((a, b) => a - b);

    // 붙여넣은 원문 전체나 분배된 문구는 로그에 남기지 않는다 — 존재 여부/
    // 길이/개수만 기록한다(민감정보가 섞여 있을 수 있으므로).
    devLog('handleDistributePastedText()', {
      hasInput: Boolean(trimmed),
      inputLength: trimmed.length,
      distributedConceptCount: conceptNumbers.length,
      unassignedLineCount: unassignedLines.length,
      truncatedFieldCount: truncatedFieldKeys.length,
      globalGuideFieldCount: Object.keys(globalGuide || {}).length
    });

    if (!conceptNumbers.length) {
      return { success: false, cancelled: false, appliedConceptNumbers: [], unassignedLines, truncatedFieldKeys };
    }

    const base = manualConceptDrafts || buildInitialManualConceptDrafts(proposal, manualConceptCount);

    // 이미 입력된 값이 있는 필드를 덮어쓰게 되는 경우에는 먼저 사용자에게
    // 확인한다 — 조용히 기존 입력을 지우지 않기 위함이다.
    const hasExistingConflict = conceptNumbers.some((number) =>
      Object.keys(limited[number]).some((field) => Boolean(String(base[number]?.[field] || '').trim()))
    );

    if (hasExistingConflict) {
      const confirmed = window.confirm(
        '이미 입력된 내용이 있는 CONCEPT 항목이 있습니다. 붙여넣은 내용으로 덮어쓰시겠습니까?'
      );
      if (!confirmed) {
        return { success: false, cancelled: true, appliedConceptNumbers: [], unassignedLines, truncatedFieldKeys };
      }
    }

    const nextDrafts = { ...base };
    conceptNumbers.forEach((number) => {
      nextDrafts[number] = { ...createEmptyManualConceptDraft(), ...limited[number] };
    });

    setManualConceptDrafts(nextDrafts);

    // 전체 디자인 톤/색상 가이드/사용 금지 표현은 특정 CONCEPT에 속하지 않는
    // 문서 전역 정보이므로 draft가 아니라 formData의 해당 필드(brandTone/
    // colorGuide/prohibitedPhrases)로 바로 보낸다 — 기존 값은 지우지 않고
    // 뒤에 이어 붙인다(buildGlobalGuideFormDataPatch 참고).
    const globalGuidePatch = buildGlobalGuideFormDataPatch(formData, globalGuide);
    if (Object.keys(globalGuidePatch).length > 0) {
      setFormData((current) => ({ ...current, ...globalGuidePatch }));
    }

    return { success: true, cancelled: false, appliedConceptNumbers: conceptNumbers, unassignedLines, truncatedFieldKeys };
  };

  // "입력 내용 그대로 반영하기" — AI API를 절대 호출하지 않는다. 기획안이 아직
  // 없으면 draft만으로 새 기획안을 만들고(normalizeProposal이 concepts 외
  // 나머지 섹션은 formData 기반 기본값으로 채운다), 이미 기획안이 있으면 각
  // concept의 텍스트 필드만 draft 값으로 덮어쓴다(빈 필드는 기존값 유지,
  // bold/이미지 등 텍스트가 아닌 필드는 그대로 유지 — mergeManualDraftIntoConcept).
  const handleApplyManualConcepts = (confirmedDrafts = manualConceptDrafts) => {
    devLog('handleApplyManualConcepts()', {
      hasExistingProposal: Boolean(proposal),
      conceptCount: manualConceptCount,
      hasDraftState: Boolean(confirmedDrafts)
    });

    if (!proposal) {
      const planConcepts = buildManualConceptPlanItems(confirmedDrafts, manualConceptCount);
      setProposal({
        ...normalizeProposal({ concepts: planConcepts }, formData),
        generationMode: 'manual',
        manualInput: formData.freeformRequest || manualRawInput
      });
      setSelection(null);
      setGenerationSignal((current) => current + 1);
      setIsInputPanelOpen(false);
      return;
    }

    setProposal((current) => {
      if (!current) return current;
      const fallbackConcepts = normalizeProposal(
        { concepts: buildManualConceptPlanItems(confirmedDrafts, manualConceptCount) },
        formData
      ).concepts;
      const resizedConcepts = Array.from(
        { length: manualConceptCount },
        (_, index) => current.concepts?.[index] || fallbackConcepts[index]
      );
      return {
        ...current,
        generationMode: 'manual',
        manualInput: formData.freeformRequest || current.manualInput || manualRawInput,
        concepts: replaceConceptsWithManualDrafts(resizedConcepts, confirmedDrafts),
        conceptCount: manualConceptCount
      };
    });
    setIsInputPanelOpen(false);
  };

  // "입력 문구 그대로 반영하기" 버튼은 이제 handleApplyManualConcepts를 바로
  // 실행하지 않고 먼저 이 확인 모달을 연다 — 실제 반영(setProposal)은 모달의
  // "이 내용으로 반영하기"에서 handleConfirmManualReview가 호출할 때만 일어난다.
  const handleOpenManualReviewModal = () => {
    try {
      validateRequiredBasicInfo(formDataRef.current);
      setGenerationError('');
    } catch (error) {
      setGenerationError(error.message || '병원명, 프로젝트 유형, 담당 마케터를 입력해 주세요.');
      setProjectTypeInvalid(error instanceof ProposalValidationError && error.field === 'projectType');
      return;
    }
    setIsManualReviewModalOpen(true);
  };

  const handleCancelManualReview = () => {
    setIsManualReviewModalOpen(false);
  };

  const handleConfirmManualReview = (reviewDrafts) => {
    if (proposal?.generationMode === 'manual' && !isInputPanelOpen) {
      const latestDrafts = reviewDrafts || buildInitialManualConceptDrafts(
        proposal,
        proposal.concepts?.length || normalizeConceptCount(formData.conceptCount)
      );
      setProposal((current) => {
        return commitManualRegenerationDrafts(current, latestDrafts);
      });
      setManualConceptDrafts(latestDrafts);
      setSelection(null);
      setGenerationSignal((current) => current + 1);
      setIsManualReviewModalOpen(false);
      return;
    }
    setIsManualReviewModalOpen(false);
    setManualConceptDrafts(reviewDrafts);
    handleApplyManualConcepts(reviewDrafts);
    // "기본 정보 입력" 온보딩 단계에서 반영을 확정한 경우에만 "요청사항
    // 작성" 단계로 넘어간다 — 기존 InputForm의 basic 단계 wrapper가 하던
    // setBuilderStep('details') 호출을 그대로 옮긴 것이다.
    setBuilderStep('details');
  };

  const handleSummaryRowChange = (number, field, value) => {
    setProposal((current) => {
      if (!current) return current;

      const nextRows = current.summaryRows.map((row) => (row.number === number ? { ...row, [field]: value } : row));

      return { ...current, summaryRows: nextRows };
    });
  };

  const handleRequestSummaryChange = (field, value) => {
    setProposal((current) => {
      if (!current) return current;

      if (field === 'printStatus') return updateProposalPrintStatus(current, value);

      if (field === 'medium' || field === 'usageDate') {
        return {
          ...current,
          requestSummary: {
            ...(current.requestSummary || {}),
            production: { ...(current.requestSummary?.production || {}), [field]: value }
          }
        };
      }

      if (['requiredFacts', 'prohibitedPhrases', 'meetingNotes', 'fileFormat', 'medicalAdReviewStatus'].includes(field)) {
        return { ...current, productionInfo: { ...(current.productionInfo || {}), [field]: value } };
      }
      return current;
    });
  };

  const handleEdit = (field, value) => {
    if (!selection) return;
    if (selection.type === 'requestSummary' && field === 'fileFormat') {
      handleFormChange((current) => ({ ...current, fileFormat: value }));
    }
    if (selection.type === 'project') handleProjectChange(field, value);
    if (selection.type === 'concept') handleConceptChange(selection.id, field, value);
    if (selection.type === 'summaryRow') handleSummaryRowChange(selection.id, field, value);
    if (selection.type === 'requestSummary') handleRequestSummaryChange(field, value);
  };

  // 생성 버튼(InputForm/EmptyState)만 이 합성 플래그로 막는다 — GenerationOverlay와
  // 검토 모달은 실제 기획안 생성(isGenerating) 단계만 구독해야 하므로 그대로 둔다.
  const isGenerateButtonBusy = isGenerating || isPreparingReview || isFreeformAnalysisRunning;

  // 결과 화면 여부 — 기획안이 생성되어 있고, 입력 패널이 접혀 있을 때만 true.
  // 이 값이 true인 동안에는 InputForm/aside를 아예 렌더링하지 않는다(단순
  // width:0 접기가 아니라 DOM에서 완전히 제외). "이전 단계로 돌아가기"를
  // 눌러 isInputPanelOpen이 true가 되어야만 다시 렌더링된다 — formData는
  // App state에 그대로 남아 있으므로 재마운트되어도 입력값은 유지된다.
  const isResultView = Boolean(proposal) && !isInputPanelOpen;

  // 저장된 proposal 세션을 새로고침으로 복원하면 builderStep의 초기값은
  // 'mode'지만 결과 화면이 먼저 열린다. 이때 onboarding 클래스까지 붙으면
  // proposal 미리보기(.preview-shell)가 display:none이 되어 빈 화면이 되므로,
  // 온보딩 레이아웃은 결과 화면이 아닐 때만 적용한다.
  const isBuilderOnboarding = !isResultView && builderStep !== 'details';

  return (
    <>
    <div
      className={`app-shell ${selection && selectedItem ? 'has-edit-panel is-edit-panel-open' : ''} ${
        isResultView ? 'result-view' : ''
      } ${isBuilderOnboarding ? 'builder-onboarding' : ''}`}
    >
      {!isResultView && (
        <aside
          className={`input-sidebar ${isBuilderOnboarding ? 'input-sidebar-onboarding' : ''}`}
          id={inputPanelId}
        >
          <InputForm
            formData={formData}
            onChange={handleFormChange}
            hospitalLookup={hospitalLookup}
            onHospitalSelect={handleHospitalSelect}
            onGenerate={handleGenerate}
            onAnalyzeFreeform={handleAnalyzeFreeformFromInput}
            onReset={handleReset}
            isGenerating={isGenerating}
            isPreparingReview={isPreparingReview}
            isFreeformAnalysisRunning={isFreeformAnalysisRunning}
            generationError={generationError}
            projectTypeInvalid={projectTypeInvalid}
            onFreeformNeedCheckChange={setAnalysisNeedCheck}
            inputMode={inputMode}
            onInputModeChange={handleInputModeChange}
            manualConceptCount={manualConceptCount}
            manualConceptDrafts={manualConceptDrafts}
            manualActiveConceptNumber={manualActiveConceptNumber}
            onManualActiveConceptChange={setManualActiveConceptNumber}
            onManualConceptFieldChange={handleManualConceptFieldChange}
            onOpenManualReviewModal={handleOpenManualReviewModal}
            onDistributePastedText={handleDistributePastedText}
            builderStep={builderStep}
            onBuilderStepChange={setBuilderStep}
            onOpenUpdateHistory={() => setIsUpdateHistoryOpen(true)}
            onOpenProposalHistory={() => setIsProposalHistoryOpen(true)}
            viewType={viewType}
            onViewTypeChange={setViewType}
            proposal={proposal}
            onDesignerConceptFieldChange={(conceptIndex, field, value) => {
              const conceptId = proposal?.concepts?.[conceptIndex]?.id;
              if (conceptId) handleConceptChange(conceptId, field, value);
            }}
            onOpenDirectorView={handleOpenDirectorView}
            onDesignerNotionUploadSuccess={saveUploadedProposalHistory}
          />
        </aside>
      )}

      <main className="preview-shell">
        {isResultView && (
          <ResultActionBar
            onBackToInput={handleBackToInput}
            onRegenerate={handleGenerate}
            onExportHtml={handleExportHtml}
            onUploadToNotion={handleUploadToNotion}
            authorName={authorName}
            authorNameError={authorNameError}
            authorNameInputRef={authorNameInputRef}
            onAuthorNameChange={handleAuthorNameChange}
            onReset={handleReset}
            isExportingHtml={isExportingHtml}
            isUploadingToNotion={isUploadingToNotion}
            isNotionUploadDisabled={isUploadingToNotion}
            notionUploadHint={notionUploadHint}
            notionUploadMessage={notionUploadMessage}
            isRegenerateDisabled={isGenerateButtonBusy}
            generationError={generationError}
            exportWarning={exportWarning}
            onOpenUpdateHistory={() => setIsUpdateHistoryOpen(true)}
            onOpenProposalHistory={() => setIsProposalHistoryOpen(true)}
            onOpenDesignerGuide={handleOpenDesignerGuide}
            viewType={viewType}
            onViewTypeChange={setViewType}
          />
        )}
        {proposal ? (
          <ProposalPreview
            proposal={proposal}
            authorName={authorName}
            selection={selection}
            onSelect={setSelection}
            documentSize={formData.documentSize || formData.pageSize}
            displaySize={formData.displaySize}
            sizeMode={formData.sizeMode}
            dimensions={formData.dimensions}
            generationSignal={generationSignal}
            onUpdateConceptAnnotations={handleConceptAnnotationsChange}
            onUpdateConceptImage={handleConceptImageChange}
            viewType={viewType}
            ref={proposalRef}
          />
        ) : (
          <EmptyState
            onGenerate={handleGenerate}
            isGenerating={isGenerateButtonBusy}
            generationError={generationError}
          />
        )}
      </main>

      <EditPanel
        selection={selection}
        selectedItem={selectedItem}
        onEdit={handleEdit}
        isOpen={Boolean(selection && selectedItem)}
        onClose={() => setSelection(null)}
        hideTargets={viewType === VIEW_TYPES.DIRECTOR}
        hideReferencePurpose={viewType === VIEW_TYPES.DIRECTOR}
      />
    </div>
    {/* app-shell 바깥에 둔다 — .app-shell.builder-onboarding일 때 .preview-shell이
        display:none이라, 그 안에 두면 "기본 정보 입력"(온보딩 2단계) 화면에서
        모달이 DOM에는 있어도 화면에 보이지 않는다. AI 모드에 새로 추가된
        "기획안 생성하기" 버튼도 이 온보딩 단계(builderStep==='basic')에서
        GenerationReviewModal/GenerationOverlay를 열어야 하므로 함께 옮겼다. */}
    <ManualConceptReviewModal
      isOpen={isManualReviewModalOpen}
      formData={formData}
      proposal={proposal?.generationMode === 'manual' && !isInputPanelOpen ? proposal : null}
      manualConceptDrafts={manualConceptDrafts}
      conceptCount={manualConceptCount}
      rawInput={formData.freeformRequest || manualRawInput}
      onCancel={handleCancelManualReview}
      onConfirm={handleConfirmManualReview}
      isRegeneration={Boolean(proposal?.generationMode === 'manual' && !isInputPanelOpen)}
      isGenerating={isGenerating}
      viewType={viewType}
      onViewTypeChange={setViewType}
    />
    <GenerationOverlay visible={isGenerating} completedSteps={generationCompletedSteps} />
    <GenerationReviewModal
      isOpen={isReviewModalOpen}
      formData={reviewFormData}
      onChange={handleReviewFormChange}
      onCancel={handleCancelReview}
      onConfirm={handleConfirmGenerate}
      isGenerating={isGenerating}
      generationError={generationError}
      hasExistingProposal={Boolean(proposal)}
      analysisNeedCheck={analysisNeedCheck}
      viewType={viewType}
      onViewTypeChange={setViewType}
    />
    <UpdateHistoryModal isOpen={isUpdateHistoryOpen} onClose={() => setIsUpdateHistoryOpen(false)} />
    <ProposalHistoryModal
      isOpen={isProposalHistoryOpen}
      onClose={() => setIsProposalHistoryOpen(false)}
      onRestore={handleRestoreProposalHistory}
    />
    </>
  );
}

export default App;
