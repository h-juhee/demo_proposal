import { getDesignerSizeState, formatDesignerSizes } from '../utils/designerSizes.js';
import { useEffect, useRef, useState } from 'react';
import designerIcon from '../assets/designer-icon.png';
import { PRODUCT_SIZE_PRESETS } from '../data/productSizeGuide.js';
import { downloadProposal } from '../api/downloadProposal.js';
import { createDesignerRequestHtml, fileToDataUrl } from '../utils/designerRequestHtml.js';
import { CUSTOM_PROJECT_TYPE, resolveProjectType } from '../utils/projectTypes.js';
import { resolveConceptImage } from '../utils/imageAnnotations.js';
import { buildDesignerRequestNotes, parseDesignerRequestNotes } from '../utils/designerRequestNotes.js';
import { compressImageDataUrl, compressImageFile } from '../utils/compressImage.js';

const getToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const PRODUCT_TYPE_NAMES = Object.keys(PRODUCT_SIZE_PRESETS).filter((name) => name !== '기타');
const SIZE_OPTIONS = [
  'A4(가로)', 'A4(세로)', '팝업', 'DID(가로)', 'DID(세로)',
  '블로그 스킨 (PC/MO)', '블로그 썸네일', '플레이스', '인스타그램',
  '엑스배너', '미니배너', '직접 입력'
];
const REQUIRED_COPY_FIELDS = new Set(['mainCopy', 'subCopy1']);
const COPY_FIELDS = [
  ['mainCopy', '메인', '핵심 메인 문구를 입력해 주세요'],
  ['subCopy1', '서브 1', '보조 문구를 입력해 주세요'],
  ['subCopy2', '서브 2', '추가 보조 문구를 입력해 주세요'],
  ['subCopy3', '서브 3', '추가 보조 문구를 입력해 주세요'],
  ['subCopy4', '서브 4', '추가 보조 문구를 입력해 주세요']
];
const createEmptyPlan = () => ({
  designGuide: '', requiredFacts: '', meetingNotes: '',
  mainCopy: '', subCopy1: '', subCopy2: '', subCopy3: '', subCopy4: ''
});
const findProductPreset = (workName) => {
  const normalized = String(workName || '').trim().toLowerCase();
  const matchedName = PRODUCT_TYPE_NAMES.find((name) => name.toLowerCase() === normalized);
  return matchedName ? PRODUCT_SIZE_PRESETS[matchedName] : null;
};

const resizeRequestTextarea = (textarea) => {
  if (!textarea) return;
  textarea.style.height = 'auto';
  textarea.style.height = `${textarea.scrollHeight}px`;
  textarea.style.overflowY = 'hidden';
};

const toDesignerPlan = (concept = {}) => ({
  designGuide: concept.designIntent || concept.designDirection || '',
  requiredFacts: concept.designerRequiredFacts || '',
  meetingNotes: concept.designerMeetingNotes || '',
  mainCopy: concept.mainCopy || concept.copyHierarchyMain || '',
  subCopy1: concept.subCopy1 || concept.copyHierarchySub1 || '',
  subCopy2: concept.subCopy2 || concept.copyHierarchySub2 || '',
  subCopy3: concept.subCopy3 || '',
  subCopy4: concept.subCopy4 || ''
});

const getSharedReferences = (sharedFormData, proposal) => {
  const assetReferences = (sharedFormData?.requiredAssets || [])
    .filter((asset) => asset.previewUrl)
    .map((asset) => ({
      assetId: asset.id,
      planIndex: Number.isInteger(asset.designerPlanIndex) ? asset.designerPlanIndex : 0,
      file: null,
      name: asset.name,
      url: asset.previewUrl,
      dataUrl: asset.previewUrl
    }));
  const conceptReferences = (proposal?.concepts || []).flatMap((concept, index) => {
    const image = resolveConceptImage(concept);
    if (!image.url) return [];
    return [{
      assetId: `concept-image-${concept.id || index}`,
      conceptImage: true,
      planIndex: index,
      file: null,
      name: concept.imageFileName || `concept-${index + 1}.png`,
      url: image.url,
      dataUrl: image.url
    }];
  });
  const seen = new Set();
  return [...conceptReferences, ...assetReferences].filter((reference) => {
    if (seen.has(reference.url)) return false;
    seen.add(reference.url);
    return true;
  });
};

function DesignerRequestGuideScreen({ onBack, onOpenDirectorView, sharedFormData, onSharedFormChange, hospitalLookup, onHospitalSelect, proposal, onConceptFieldChange, onNotionUploadSuccess }) {
  const formRef = useRef(null);
  const sizeMenuRef = useRef(null);

  useEffect(() => {
    const closeSizeMenuOutside = (event) => {
      const menu = sizeMenuRef.current;
      if (menu?.open && !menu.contains(event.target)) menu.open = false;
    };
    const closeSizeMenuOnEscape = (event) => {
      const menu = sizeMenuRef.current;
      if (event.key === 'Escape' && menu?.open) {
        menu.open = false;
        menu.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', closeSizeMenuOutside, true);
    document.addEventListener('keydown', closeSizeMenuOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeSizeMenuOutside, true);
      document.removeEventListener('keydown', closeSizeMenuOnEscape);
    };
  }, []);
  const proposalPlans = Array.isArray(proposal?.concepts) ? proposal.concepts.map(toDesignerPlan) : [];
  const storedPlans = Array.isArray(sharedFormData?.designerRequestPlans) ? sharedFormData.designerRequestPlans : [];
  const sharedPlans = proposalPlans.length ? proposalPlans : storedPlans;
  const primaryConcept = sharedPlans[0] || createEmptyPlan();
  const [form, setForm] = useState({
    workName: resolveProjectType(sharedFormData),
    hospital: sharedFormData?.hospitalName || '',
    marketer: sharedFormData?.marketerName || '',
    requestDate: sharedFormData?.requestDate || getToday(),
    summary: '',
    designGuide: primaryConcept.designGuide || '',
    mainCopy: primaryConcept.mainCopy,
    subCopy1: primaryConcept.subCopy1,
    subCopy2: primaryConcept.subCopy2,
    subCopy3: primaryConcept.subCopy3,
    subCopy4: primaryConcept.subCopy4,
    width: '',
    height: '',
    unit: '',
    ...getDesignerSizeState(sharedFormData),
    pdfNeeded: (sharedFormData?.fileFormat || []).includes?.('PDF') ? 'O' : 'X',
    printNeeded: '',
    publishLocation: sharedFormData?.publishMedium || '',
    requiredRequest: buildDesignerRequestNotes(sharedFormData?.requiredFacts, sharedFormData?.meetingNotes)
  });
  const [requestNotes, setRequestNotes] = useState(() => ({
    requiredFacts: primaryConcept.requiredFacts || sharedFormData?.requiredFacts || '',
    meetingNotes: primaryConcept.meetingNotes || sharedFormData?.meetingNotes || ''
  }));
  // References are edited locally while this screen is open. Do not replace
  // this array from props after each shared-form update: a delayed parent
  // snapshot can contain only the latest file and erase the previous preview.
  const [references, setReferences] = useState(() => getSharedReferences(sharedFormData, proposal));
  const [additionalPlans, setAdditionalPlans] = useState(() => sharedPlans.slice(1));
  const [saved, setSaved] = useState(false);
  const [isProductListOpen, setIsProductListOpen] = useState(false);
  const [selectedProductType, setSelectedProductType] = useState(() => {
    const projectType = resolveProjectType(sharedFormData);
    return PRODUCT_TYPE_NAMES.includes(projectType) ? projectType : '';
  });
  const [isUploading, setIsUploading] = useState(false);
  const [isExportingHtml, setIsExportingHtml] = useState(false);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(true);
  const [uploadMessage, setUploadMessage] = useState(null);
  const matchedProductPreset = selectedProductType ? PRODUCT_SIZE_PRESETS[selectedProductType] : null;
  const normalizedWorkName = form.workName.trim().toLowerCase();
  const filteredProductTypeNames = matchedProductPreset || !normalizedWorkName
    ? PRODUCT_TYPE_NAMES
    : PRODUCT_TYPE_NAMES.filter((name) => name.toLowerCase().includes(normalizedWorkName));

  const handleOpenDirectorReview = () => {
    const plans = [{
      designGuide: form.designGuide,
      requiredFacts: requestNotes.requiredFacts,
      meetingNotes: requestNotes.meetingNotes,
      mainCopy: form.mainCopy,
      subCopy1: form.subCopy1,
      subCopy2: form.subCopy2,
      subCopy3: form.subCopy3,
      subCopy4: form.subCopy4
    }, ...additionalPlans];
    onOpenDirectorView?.({ form, plans, proposal });
  };

  useEffect(() => {
    setForm((current) => ({
      ...current,
      hospital: sharedFormData?.hospitalName || current.hospital,
      marketer: sharedFormData?.marketerName || current.marketer,
      requestDate: sharedFormData?.requestDate || current.requestDate,
      ...getDesignerSizeState(sharedFormData),
      publishLocation: sharedFormData?.publishMedium || current.publishLocation,
      requiredRequest: buildDesignerRequestNotes(sharedFormData?.requiredFacts, sharedFormData?.meetingNotes),
      pdfNeeded: (sharedFormData?.fileFormat || []).includes?.('PDF') ? 'O' : current.pdfNeeded
    }));
  }, [
    sharedFormData?.hospitalName,
    sharedFormData?.marketerName,
    sharedFormData?.requestDate,
    sharedFormData?.displaySize,
    sharedFormData?.sizeOption,
    sharedFormData?.sizeOptions,
    sharedFormData?.customSizeText,
    sharedFormData?.publishMedium,
    sharedFormData?.requiredFacts,
    sharedFormData?.meetingNotes,
    sharedFormData?.fileFormat,
    sharedFormData?.isPrintNeeded,
    proposal?.concepts
  ]);

  useEffect(() => {
    setRequestNotes({
      requiredFacts: sharedFormData?.requiredFacts || '',
      meetingNotes: sharedFormData?.meetingNotes || ''
    });
  }, [sharedFormData?.requiredFacts, sharedFormData?.meetingNotes]);

  useEffect(() => {
    formRef.current
      ?.querySelectorAll('.pb-designer-request-field textarea')
      .forEach(resizeRequestTextarea);
  }, [form.designGuide, requestNotes.requiredFacts, requestNotes.meetingNotes]);

  const updateSharedField = (field, value) => {
    if (field === 'requiredRequest') {
      const requestNotes = parseDesignerRequestNotes(value);
      onSharedFormChange?.((current) => ({ ...current, ...requestNotes }));
      return;
    }
    const fieldMap = {
      marketer: 'marketerName',
      requestDate: 'requestDate',
      designGuide: 'colorGuide',
      publishLocation: 'publishMedium'
    };
    const sharedField = fieldMap[field];
    if (sharedField) onSharedFormChange?.((current) => ({ ...current, [sharedField]: value }));
    if (field === 'pdfNeeded') {
      onSharedFormChange?.((current) => ({
        ...current,
        fileFormat: value === 'O'
          ? Array.from(new Set([...(current.fileFormat || []), 'PDF']))
          : (current.fileFormat || []).filter((item) => item !== 'PDF')
      }));
    }
    if (field === 'printNeeded') {
      onSharedFormChange?.((current) => ({ ...current, isPrintNeeded: value === 'O' ? '필요' : '불필요' }));
    }
  };

  const updateRequestNote = (field) => (event) => {
    const nextNotes = { ...requestNotes, [field]: event.target.value };
    const requiredRequest = buildDesignerRequestNotes(nextNotes.requiredFacts, nextNotes.meetingNotes);
    setSaved(false);
    setUploadMessage(null);
    setRequestNotes(nextNotes);
    setForm((current) => ({ ...current, requiredRequest }));
    onSharedFormChange?.((current) => ({ ...current, ...nextNotes }));
  };

  const updateSharedPlan = (planIndex, field, value) => {
    onSharedFormChange?.((current) => {
      const plans = Array.isArray(current.designerRequestPlans)
        ? current.designerRequestPlans.map((plan) => ({ ...plan }))
        : [];
      while (plans.length <= planIndex) plans.push(createEmptyPlan());
      plans[planIndex] = { ...plans[planIndex], [field]: value };
      return { ...current, designerRequestPlans: plans };
    });
  };

  const update = (field) => (event) => {
    const value = event.target.value;
    setSaved(false);
    setUploadMessage(null);
    setForm((current) => ({ ...current, [field]: value }));
    updateSharedField(field, value);
    if (COPY_FIELDS.some(([copyField]) => copyField === field) || field === 'designGuide') {
      updateSharedPlan(0, field, value);
      onConceptFieldChange?.(0, field === 'designGuide' ? 'designIntent' : field, value);
    }
  };

  const updateAdditionalPlan = (planIndex, field) => (event) => {
    const value = event.target.value;
    setSaved(false);
    setUploadMessage(null);
    setAdditionalPlans((current) => current.map((plan, index) => index === planIndex ? { ...plan, [field]: value } : plan));
    updateSharedPlan(planIndex + 1, field, value);
    onConceptFieldChange?.(planIndex + 1, field === 'designGuide' ? 'designIntent' : field, value);
  };

  const updateSizes = (sizeOptions, sizeText = form.sizeText) => {
    setSaved(false);
    setUploadMessage(null);
    setForm((current) => ({ ...current, sizeOptions, sizeText }));
    onSharedFormChange?.((current) => ({
      ...current, sizeOptions, customSizeText: sizeText,
      sizeOption: sizeOptions.length === 1 ? sizeOptions[0] : '',
      displaySize: formatDesignerSizes({ sizeOptions, sizeText })
    }));
  };

  const updatePrimaryPlanRequest = (field) => (event) => {
    if (field === 'designGuide') {
      update('designGuide')(event);
      return;
    }
    updateRequestNote(field)(event);
    updateSharedPlan(0, field, event.target.value);
  };

  const handleAddPlan = () => {
    setAdditionalPlans((current) => [...current, createEmptyPlan()]);
    onSharedFormChange?.((current) => ({
      ...current,
      designerRequestPlans: [...(current.designerRequestPlans || [{ ...createEmptyPlan(), ...form }]), createEmptyPlan()]
    }));
    setSaved(false);
    setUploadMessage(null);
  };

  const handleRemovePlan = (planIndex) => {
    const removedPlanIndex = planIndex + 1;
    setAdditionalPlans((current) => current.filter((_, index) => index !== planIndex));
    setReferences((current) => current
      .filter((reference) => reference.planIndex !== removedPlanIndex)
      .map((reference) => reference.planIndex > removedPlanIndex
        ? { ...reference, planIndex: reference.planIndex - 1 }
        : reference));
    onSharedFormChange?.((current) => ({
      ...current,
      designerRequestPlans: (current.designerRequestPlans || []).filter((_, index) => index !== removedPlanIndex),
      requiredAssets: (current.requiredAssets || [])
        .filter((asset) => asset.designerPlanIndex !== removedPlanIndex)
        .map((asset) => asset.designerPlanIndex > removedPlanIndex
          ? { ...asset, designerPlanIndex: asset.designerPlanIndex - 1 }
          : asset)
    }));
    setSaved(false);
    setUploadMessage(null);
  };

  const handleHospitalChange = (event) => {
    const hospital = event.target.value;
    setSaved(false);
    setUploadMessage(null);
    setForm((current) => ({ ...current, hospital }));
    onSharedFormChange?.((current) => ({ ...current, hospitalName: hospital }));
  };

  const handleHospitalSelect = async (hospital) => {
    setForm((current) => ({ ...current, hospital: hospital?.hospitalName || '' }));
    await onHospitalSelect?.(hospital);
  };

  const handleReferenceChange = (planIndex) => async (event) => {
    const files = Array.from(event.target.files || []);
    if (!files.length) return;
    event.target.value = '';
    const added = await Promise.all(files.map(async (file, index) => {
      const compressed = await compressImageFile(file);
      const dataUrl = compressed.dataUrl;
      const assetId = `designer-reference-${Date.now()}-${index}`;
      return { assetId, planIndex, file: compressed.blob, name: compressed.filename, url: dataUrl, dataUrl };
    }));
    setReferences((current) => [...current, ...added]);
    onSharedFormChange?.((current) => ({
      ...current,
      requiredAssets: [
        ...(current.requiredAssets || []),
        ...added.map((reference) => ({
          id: reference.assetId,
          designerPlanIndex: planIndex,
          name: reference.name,
          category: 'other',
          importance: 'reference',
          preferredPlacement: 'ai',
          description: '디자인 분위기와 레이아웃 참고용',
          mimeType: reference.file?.type || 'image/webp',
          previewUrl: reference.dataUrl
        }))
      ]
    }));
    setSaved(false);
  };

  const handleReferenceRemove = (event, assetId) => {
    event.preventDefault();
    event.stopPropagation();
    setReferences((current) => current.filter((reference) => reference.assetId !== assetId));
    onSharedFormChange?.((current) => ({
      ...current,
      requiredAssets: (current.requiredAssets || []).filter((asset) => asset.id !== assetId)
    }));
    setSaved(false);
    setUploadMessage(null);
  };

  const handleWorkNameChange = (event) => {
    const workName = event.target.value;
    setSaved(false);
    setIsProductListOpen(true);
    setSelectedProductType('');
    setForm((current) => ({ ...current, workName }));
    onSharedFormChange?.((current) => ({
      ...current,
      projectType: PRODUCT_TYPE_NAMES.includes(workName) ? workName : CUSTOM_PROJECT_TYPE,
      customProjectType: PRODUCT_TYPE_NAMES.includes(workName) ? '' : workName
    }));
  };

  const buildCurrentDesignerHtml = async () => {
    const referencesWithData = await Promise.all(references.map(async (reference) => {
      const source = reference.dataUrl || await fileToDataUrl(reference.file);
      if (!source.startsWith('data:image/')) return { ...reference, dataUrl: source };
      const compressed = await compressImageDataUrl(source, { filename: reference.name });
      return { ...reference, name: compressed.filename, dataUrl: compressed.dataUrl };
    }));
    const planSections = [{
      designGuide: form.designGuide,
      requiredFacts: requestNotes.requiredFacts,
      meetingNotes: requestNotes.meetingNotes,
      mainCopy: form.mainCopy,
      subCopy1: form.subCopy1,
      subCopy2: form.subCopy2,
      subCopy3: form.subCopy3,
      subCopy4: form.subCopy4
    }, ...additionalPlans];
    const planReferenceDataUrls = planSections.map((_, planIndex) => referencesWithData
      .filter((reference) => reference.planIndex === planIndex)
      .map((reference) => reference.dataUrl));
    const html = createDesignerRequestHtml({ form, planSections, productType: selectedProductType, planReferenceDataUrls });
    return { html, planSections, referencesWithData };
  };

  const handleExportHtml = async () => {
    if (isExportingHtml) return;
    setIsExportingHtml(true);
    setUploadMessage(null);
    try {
      const { html } = await buildCurrentDesignerHtml();
      const safeName = (form.workName || '디자인-요청-기획안')
        .trim()
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '-');
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${safeName || '디자인-요청-기획안'}.html`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setUploadMessage({ type: 'error', text: error?.message || 'HTML 저장에 실패했습니다.' });
    } finally {
      setIsExportingHtml(false);
    }
  };

  const handleProductSelect = (workName) => {
    const preset = findProductPreset(workName);
    const hasPresetSize = preset.width !== '' && preset.height !== '';
    setSelectedProductType(workName);
    setForm((current) => ({
      ...current,
      workName,
      width: hasPresetSize ? String(preset.width) : '',
      height: hasPresetSize ? String(preset.height) : '',
      unit: hasPresetSize ? preset.unit : '',
      sizeOptions: [],
      sizeText: ''
    }));
    onSharedFormChange?.((current) => ({
      ...current,
      projectType: workName,
      customProjectType: '',
      sizeOption: '',
      sizeOptions: [],
      customSizeText: '',
      displaySize: ''
    }));
    setSaved(false);
    setIsProductListOpen(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isUploading) return;
    setUploadMessage(null);
    if (!hospitalLookup?.selectedId) {
      setUploadMessage({ type: 'error', text: '검색 결과에서 병원을 선택해 데모 거래처를 연결해 주세요.' });
      return;
    }
    if (!form.marketer.trim()) {
      setUploadMessage({ type: 'error', text: '마케팅 담당자를 입력해 주세요.' });
      return;
    }
    setIsUploading(true);
    try {
      const { html } = await buildCurrentDesignerHtml();
      downloadProposal({
        hospitalName: hospitalLookup.selectedName || form.hospital,
        html
      });
      setSaved(true);
      const historyResult = await onNotionUploadSuccess?.();
      setUploadMessage({ type: 'success', text: historyResult?.warning || '디자인 요청서 HTML 다운로드를 요청했습니다.' });
    } catch (error) {
      setUploadMessage({ type: 'error', text: error?.message || '데모 저장에 실패했습니다.' });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="pb-shell pb-designer-guide-shell">
      <form ref={formRef} className="pb-designer-guide-card" onSubmit={handleSubmit}>
        <div className="pb-designer-guide-top-actions">
          <button type="button" className="pb-update-history-button" onClick={handleOpenDirectorReview}>원장 검토 화면</button>
          <button type="button" className="pb-update-history-button" onClick={handleExportHtml} disabled={isExportingHtml}>
            {isExportingHtml ? 'HTML 저장 중...' : 'HTML로 저장'}
          </button>
        </div>

        <div className="pb-designer-guide-heading">
          <img src={designerIcon} alt="" aria-hidden="true" />
          <div>
            <p className="pb-eyebrow">DESIGN REQUEST GUIDE</p>
            <h1>디자인 요청 기획안 작성</h1>
            <p>디자이너가 바로 작업할 수 있도록 필요한 내용을 입력해 주세요.</p>
          </div>
        </div>

        <div className="pb-designer-document">
          <div className="pb-designer-document-title">업무명<span className="pb-required-mark">*</span></div>
          <div className="pb-designer-placeholder pb-designer-field-area">
            <label className="pb-visually-hidden" htmlFor="designer-work-name">제작물명</label>
            <input
              id="designer-work-name"
              value={form.workName}
              onChange={handleWorkNameChange}
              onFocus={() => setIsProductListOpen(true)}
              onBlur={() => setIsProductListOpen(false)}
              placeholder="예) 네이버 플레이스 이미지, 카드뉴스"
              autoComplete="off"
              aria-expanded={isProductListOpen}
              aria-controls="designer-product-list"
              required
            />
            {isProductListOpen && (
              <div className="pb-product-type-menu" id="designer-product-list" role="listbox">
                {(filteredProductTypeNames.length ? filteredProductTypeNames : PRODUCT_TYPE_NAMES).map((name) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={selectedProductType === name}
                    key={name}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => handleProductSelect(name)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="pb-designer-meta pb-designer-meta-form">
            <div className="pb-designer-hospital-row">
              <label htmlFor="designer-hospital"><span>병원<span className="pb-required-mark">*</span></span></label>
              <span className="pb-designer-hospital-cell">
                <input id="designer-hospital" value={form.hospital} onChange={handleHospitalChange} placeholder="병원명을 입력해 검색해 주세요" autoComplete="off" required />
                {form.hospital.trim().length >= 2 && !hospitalLookup?.selectedId && (
                  <span className="pb-designer-hospital-menu">
                    {hospitalLookup?.isSearching && <small>병원을 검색하는 중입니다.</small>}
                    {!hospitalLookup?.isSearching && (hospitalLookup?.results || []).map((hospital) => (
                      <button type="button" key={hospital.id} onClick={() => handleHospitalSelect(hospital)}>{hospital.hospitalName}</button>
                    ))}
                    {!hospitalLookup?.isSearching && !(hospitalLookup?.results || []).length && <small>검색 결과가 없습니다.</small>}
                  </span>
                )}
                {hospitalLookup?.selectedId && <small className="pb-designer-hospital-connected">가상 병원 선택됨</small>}
              </span>
            </div>
            <div><label htmlFor="designer-marketer"><span>마케팅 담당자<span className="pb-required-mark">*</span></span></label><span className="pb-meta-input-cell"><input id="designer-marketer" value={form.marketer} onChange={update('marketer')} placeholder="담당자 이름" required /><em>기획안 작성자 (담당자)</em></span></div>
            <div><label htmlFor="designer-request-date">요청일자</label><span className="pb-meta-input-cell"><input id="designer-request-date" type="text" value={form.requestDate} onChange={update('requestDate')} placeholder="예) 2026-08-13" /><em>긴급건인 경우 사유와 희망 완료일, 실제 사용일 구분하여 작성</em></span></div>
          </div>

          <div className="pb-designer-original-layout">
            <section className="pb-designer-copy-sheet pb-designer-plan-list">
              {[createEmptyPlan(), ...additionalPlans].map((plan, planIndex) => {
                const isPrimary = planIndex === 0;
                const values = isPrimary ? form : plan;
                const change = (field) => isPrimary ? update(field) : updateAdditionalPlan(planIndex - 1, field);
                const requestValues = isPrimary ? requestNotes : plan;
                const requestChange = (field) => isPrimary
                  ? updatePrimaryPlanRequest(field)
                  : updateAdditionalPlan(planIndex - 1, field);
                const planReferences = references.filter((reference) => reference.planIndex === planIndex);
                return (
                  <div className="pb-copy-plan" key={isPrimary ? 'primary' : `plan-${planIndex}`}>
                    <div className="pb-copy-sheet-heading">
                      {isPrimary ? (
                        <button type="button" className="pb-copy-plan-add" onClick={handleAddPlan}>+ 기획 추가</button>
                      ) : (
                        <button type="button" className="pb-copy-plan-remove" onClick={() => handleRemovePlan(planIndex - 1)}>삭제</button>
                      )}
                    </div>
                    <div className="pb-plan-content-grid">
                    <div className="pb-plan-copy-fields">
                    {COPY_FIELDS.map(([field, label, placeholder]) => (
                      <div className="pb-original-copy-row" key={field}>
                        <label htmlFor={`designer-${field}-${planIndex}`}><span>{label}{REQUIRED_COPY_FIELDS.has(field) && <span className="pb-required-mark">*</span>}</span></label>
                        <textarea id={`designer-${field}-${planIndex}`} value={values[field]} onChange={change(field)} placeholder={placeholder} rows="2" required={REQUIRED_COPY_FIELDS.has(field)} />
                      </div>
                    ))}
                    </div>
                    <section className="pb-plan-reference-sheet">
                      <div className="pb-reference-title">레퍼런스 {planIndex + 1}</div>
                      <div className={`pb-reference-upload ${planReferences.length ? 'has-image' : ''}`}>
                        {planReferences.length ? (
                          <span className="pb-reference-preview-grid">
                            {planReferences.map((reference, index) => (
                              <span className="pb-reference-preview-item" key={reference.assetId || `${reference.name}-${index}`}>
                                <img src={reference.url} alt={`기획 ${planIndex + 1} 레퍼런스 ${index + 1}`} />
                                {!reference.conceptImage && (
                                  <button type="button" onClick={(event) => handleReferenceRemove(event, reference.assetId)} aria-label={`레퍼런스 이미지 ${index + 1} 삭제`}>×</button>
                                )}
                              </span>
                            ))}
                            <label className="pb-reference-add-control">
                              <strong>+ 이미지 추가</strong>
                              <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleReferenceChange(planIndex)} />
                            </label>
                          </span>
                        ) : (
                          <label className="pb-reference-add-control pb-reference-add-control-empty">
                            <strong>클릭하여 이 기획의 이미지를 첨부해 주세요</strong>
                            <input type="file" accept="image/png,image/jpeg,image/webp" multiple onChange={handleReferenceChange(planIndex)} />
                          </label>
                        )}
                      </div>
                    </section>
                    <section className="pb-designer-request-sheet pb-plan-request-sheet">
                      <div className="pb-required-guide pb-required-input">
                        <strong>기획 {planIndex + 1} 제작 요청사항 <em>선택</em></strong>
                        <span className="pb-designer-request-fields">
                          <label className="pb-designer-request-field">
                            <b>컬러 가이드</b>
                            <textarea value={values.designGuide || ''} onChange={requestChange('designGuide')} onInput={(event) => resizeRequestTextarea(event.currentTarget)} placeholder={'사용할 컬러와 선호하는 톤을 입력해 주세요\n예: 블루 계열, 밝고 전문적인 분위기'} rows="3" />
                          </label>
                          <label className="pb-designer-request-field">
                            <b>필수 요청사항</b>
                            <textarea value={requestValues.requiredFacts || ''} onChange={requestChange('requiredFacts')} onInput={(event) => resizeRequestTextarea(event.currentTarget)} placeholder="반드시 지켜야 할 제작 조건" rows="3" />
                          </label>
                          <label className="pb-designer-request-field">
                            <b>기타 요청사항</b>
                            <textarea value={requestValues.meetingNotes || ''} onChange={requestChange('meetingNotes')} onInput={(event) => resizeRequestTextarea(event.currentTarget)} placeholder="제작 시 참고할 설명" rows="3" />
                          </label>
                        </span>
                      </div>
                    </section>
                    </div>
                  </div>
                );
              })}
            </section>

            <aside className={`pb-designer-size-guide ${isSizeGuideOpen ? 'is-open' : 'is-collapsed'}`} aria-label="기획안 사이즈 및 출력 여부 기입 안내">
              <button
                type="button"
                className="pb-designer-size-guide-toggle"
                aria-expanded={isSizeGuideOpen}
                aria-controls="designer-size-guide-content"
                onClick={() => setIsSizeGuideOpen((open) => !open)}
              >
                <span>기획안 사이즈 및 출력 여부<br />기입 안내</span>
                <b aria-hidden="true">{isSizeGuideOpen ? '접기' : '펼치기'}</b>
              </button>
              {isSizeGuideOpen && (
                <div id="designer-size-guide-content" className="pb-designer-size-guide-content">
                  <p>기획안 작성 시 사이즈와 출력 여부를 아래 기준에 맞춰 정확하게 기입해 주세요.</p>
                  <h3>1. 사이즈 표기 기준</h3>
                  <strong>체어모니터, 옥외광고물 등 특수 규격이 있는 경우</strong>
                  <p>→ 실제 제작되는 정확한 사이즈를 기입</p>
                  <p className="pb-designer-size-guide-example">예) 문자 메시지 640×960</p>
                  <strong>그 외 일반 제작물은 제작물 종류 중심으로 표기</strong>
                  <ul>
                    <li>A4 (가로 / 세로)</li>
                    <li>팝업</li>
                    <li>DID (가로 / 세로)</li>
                  </ul>
                  <h3>2. 출력 여부 체크</h3>
                  <p>포트폴리오에서 직접 출력하지 않는 경우라도, 실제로 인쇄·출력되는 제작물이라면 반드시 ‘출력 여부’에 체크해 주세요.</p>
                  <p>인쇄물은 화면용 이미지와 색상 및 제작 파일 설정이 달라 별도의 파일 작업이 필요합니다.</p>
                  <p>외부 업체에서 출력하는 경우를 포함하여 출력 예정인 모든 제작물은 반드시 출력 여부를 체크해 주세요!</p>
                </div>
              )}
            </aside>

            <section className="pb-designer-production-sheet">
              <div className="pb-production-size-row">
                <strong>사이즈<small>(mm/px/cm)</small></strong>
                <div>
                  <details ref={sizeMenuRef} className="pb-size-multiselect">
                    <summary aria-label="제작 사이즈 복수 선택">
                      {form.sizeOptions.length ? form.sizeOptions.join(', ') : '선택 (복수 선택 가능)'}
                    </summary>
                    <div className="pb-size-options" role="group" aria-label="제작 사이즈">
                      {SIZE_OPTIONS.map((option) => (
                        <label key={option}>
                          <input type="checkbox" aria-label={option} checked={form.sizeOptions.includes(option)}
                            onChange={(event) => updateSizes(event.target.checked
                              ? [...form.sizeOptions, option]
                              : form.sizeOptions.filter((value) => value !== option))} />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                  </details>
                  {form.sizeOptions.includes('직접 입력') && (
                    <input
                      className="pb-size-direct-input"
                      aria-label="직접 입력 제작 사이즈"
                      value={form.sizeText}
                      onChange={(event) => updateSizes(form.sizeOptions, event.target.value)}
                      placeholder="예) 1080*1080px"
                    />
                  )}
                </div>
              </div>
              <label className="pb-file-format-row">
                <strong>PDF</strong>
                <span className="pb-file-format-input">
                  <select value={form.pdfNeeded} onChange={update('pdfNeeded')}>
                    <option value="X">X</option>
                    <option value="O">O</option>
                  </select>
                </span>
              </label>
              <label><strong>출력 여부<span className="pb-required-mark">*</span></strong><select value={form.printNeeded} onChange={update('printNeeded')} required><option value="">선택</option><option value="X">X</option><option value="O">O</option></select></label>
              <label><strong>게시 위치</strong><input value={form.publishLocation} onChange={update('publishLocation')} placeholder="예: 네이버 플레이스" /></label>
            </section>

          </div>
        </div>

        {uploadMessage && <p className={`pb-designer-save-status ${uploadMessage.type}`} role="status">{uploadMessage.text}</p>}
        <div className="pb-designer-guide-actions">
          <button type="button" className="pb-secondary-button" onClick={onBack}>이전으로</button>
          <button type="submit" className="pb-primary-cta" disabled={isUploading}>{isUploading ? '저장 중...' : '데모 저장'}</button>
        </div>
      </form>
    </div>
  );
}

export default DesignerRequestGuideScreen;
