import { useEffect, useRef, useState } from 'react';
import CloseButton from './CloseButton.jsx';
import ProposalBasicInfoSection from './ProposalBasicInfoSection.jsx';

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const text = (value) => String(value || '').trim() || '미설정';

function ProjectSettingsModal({ formData, onChange, hospitalLookup, onHospitalSelect, projectTypeInvalid, onClose, triggerRef }) {
  const [draft, setDraft] = useState(() => ({ ...formData }));
  const [projectTypeError, setProjectTypeError] = useState(false);
  const [requiredFieldErrors, setRequiredFieldErrors] = useState({});
  const snapshotRef = useRef(formData);
  const dialogRef = useRef(null);
  const titleRef = useRef(null);
  const stepOneTitleRef = useRef(null);
  const wasLoadingHospitalDetailRef = useRef(Boolean(hospitalLookup?.isLoadingDetail));

  useEffect(() => {
    const wasLoading = wasLoadingHospitalDetailRef.current;
    const isLoading = Boolean(hospitalLookup?.isLoadingDetail);
    wasLoadingHospitalDetailRef.current = isLoading;

    if (!wasLoading || isLoading || !hospitalLookup?.selectedId || hospitalLookup?.error) return;

    setDraft((current) => ({
      ...current,
      ...formData
    }));
  }, [formData, hospitalLookup?.error, hospitalLookup?.isLoadingDetail, hospitalLookup?.selectedId]);

  useEffect(() => {
    document.body.classList.add('pb-modal-open');
    titleRef.current?.focus();
    const handleKey = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); handleCancel(); return; }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE) || []).filter((node) => node.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => { document.body.classList.remove('pb-modal-open'); window.removeEventListener('keydown', handleKey); };
  }, []);

  const finishClose = () => { onClose(); requestAnimationFrame(() => triggerRef.current?.focus()); };
  const handleCancel = () => { onChange(snapshotRef.current); finishClose(); };
  const handleDraftChange = (nextOrUpdater) => setDraft((current) => {
    const next = typeof nextOrUpdater === 'function' ? nextOrUpdater(current) : nextOrUpdater;
    if (next.hospitalName !== current.hospitalName) onChange({ ...formData, hospitalName: next.hospitalName });
    return next;
  });
  const hasValidProjectType = Boolean(
    String(draft.projectType || '').trim() &&
    (draft.projectType !== '기타 · 직접 입력' || String(draft.customProjectType || '').trim())
  );
  const handleSave = () => {
    const errors = {
      hospitalName: !String(draft.hospitalName || '').trim(),
      projectType: !hasValidProjectType,
      marketerName: !String(draft.marketerName || '').trim()
    };
    if (Object.values(errors).some(Boolean)) {
      setRequiredFieldErrors(errors);
      setProjectTypeError(errors.projectType);
      requestAnimationFrame(() => {
        const selector = errors.hospitalName
          ? '.hospital-name-field input'
          : errors.projectType
            ? '.project-type-input'
            : 'input[aria-invalid="true"]';
        dialogRef.current?.querySelector(selector)?.focus();
      });
      return;
    }
    setRequiredFieldErrors({});
    setProjectTypeError(false);
    onChange({ ...formData, ...draft });
    finishClose();
  };

  return (
    <div className="pb-settings-modal-overlay" onMouseDown={handleCancel}>
      <section ref={dialogRef} className="pb-settings-modal" role="dialog" aria-modal="true" aria-labelledby="project-settings-title" onMouseDown={(e) => e.stopPropagation()}>
        <header className="pb-settings-modal-header">
          <div><h2 id="project-settings-title" ref={titleRef} tabIndex={-1}>프로젝트 설정</h2><p>프로젝트 기본 정보를 설정해 주세요.</p></div>
          <CloseButton label="프로젝트 설정 닫기" onClick={handleCancel} />
        </header>
        <div className="pb-settings-modal-body">
          <div className="pb-settings-modal-section" aria-labelledby="settings-basic-step-title">
            <h3 id="settings-basic-step-title" className="pb-settings-step-title" ref={stepOneTitleRef} tabIndex={-1}>기본 정보</h3>
            <ProposalBasicInfoSection formData={draft} onChange={(next) => { setProjectTypeError(false); setRequiredFieldErrors({}); handleDraftChange(next); }} hospitalLookup={hospitalLookup} onHospitalSelect={onHospitalSelect} projectTypeInvalid={projectTypeInvalid || projectTypeError} requiredFieldErrors={requiredFieldErrors} />
            {Object.values(requiredFieldErrors).some(Boolean) && <p className="pb-settings-validation-error" role="alert">병원명, 프로젝트 유형, 담당 마케터를 모두 입력해 주세요.</p>}
          </div>
        </div>
        <footer className="pb-settings-modal-footer">
          <button type="button" className="neutral-button" onClick={handleCancel}>취소</button><button type="button" className="primary-button" onClick={handleSave}>설정 저장</button>
        </footer>
      </section>
    </div>
  );
}

function ProjectSettingsCard(props) {
  const { formData } = props;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = props.open ?? internalOpen;
  const setOpen = props.onOpenChange || setInternalOpen;
  const triggerRef = useRef(null);
  const hasSettings = Boolean(String(formData.hospitalName || '').trim() || String(formData.projectType || '').trim() || String(formData.marketerName || '').trim());
  const items = [
    ['병원명', text(formData.hospitalName)], ['프로젝트 유형', text(formData.projectType === '기타 · 직접 입력' ? formData.customProjectType : formData.projectType)],
    ['규격/사이즈', text(formData.displaySize)], ['담당 마케터', text(formData.marketerName)],
    ['요청일자', text(formData.requestDate)], ['파일 형식', text(Array.isArray(formData.fileFormat) ? formData.fileFormat.join(', ') : formData.fileFormat)],
    ['콘셉트 개수', formData.conceptCount ? `${formData.conceptCount}개` : '미설정']
  ];
  return <>
    <section className="pb-card pb-settings-summary-card"><div className="pb-section-heading"><div><h3>프로젝트 설정</h3><p>기본 정보를 확인해 주세요.</p></div><button ref={triggerRef} type="button" className="pb-settings-open-button" onClick={() => setOpen(true)}>{hasSettings ? '설정 수정' : '설정 입력'}</button></div><dl className="pb-settings-summary-grid">{items.map(([label,value]) => <div key={label}><dt>{label}</dt><dd className={value === '미설정' ? 'is-empty' : ''}>{value}</dd></div>)}</dl></section>
    {open && <ProjectSettingsModal {...props} onClose={() => setOpen(false)} triggerRef={triggerRef} />}
  </>;
}

export default ProjectSettingsCard;
