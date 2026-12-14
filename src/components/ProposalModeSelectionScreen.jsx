import { useState } from 'react';
import aiIcon from '../assets/ai-icon.png';
import checkIcon from '../assets/check-icon.png';

const MODE_OPTIONS = [
  {
    value: 'ai',
    title: 'AI로 기획 내용 채우기 (데모)',
    description: (
      <>
        입력 키워드와 예시 문구로 타깃, 핵심 메시지,
        <br />
        문구 위계, 필수 문구, 디자인 방향을 정리합니다.
      </>
    ),
    badge: '문구가 아직 정해지지 않은 경우',
    icon: 'ai'
  },
  {
    value: 'manual',
    title: '병원 제공 문구 반영하기',
    description: (
      <>
        병원이나 마케팅팀이 전달한 확정 문구를
        <br />
        선택한 CONCEPT 항목에 그대로 분배해 반영합니다.
      </>
    ),
    badge: '이미 확정 문구가 있는 경우',
    icon: 'document'
  }
];

function AiModeIcon() {
  return <img className="pb-mode-illustration pb-mode-ai-image" src={aiIcon} alt="" aria-hidden="true" />;
}

function DocumentModeIcon() {
  return <img className="pb-mode-illustration pb-mode-document-image" src={checkIcon} alt="" aria-hidden="true" />;
}

function ModeIcon({ type }) {
  return type === 'ai' ? <AiModeIcon /> : <DocumentModeIcon />;
}

function ProposalModeSelectionScreen({ selectedMode, onSelectMode, onContinue, onBack, onOpenUpdateHistory, onOpenProposalHistory }) {
  const [localSelection, setLocalSelection] = useState(
    selectedMode === 'ai' || selectedMode === 'manual' ? selectedMode : null
  );

  const handleSelect = (value) => {
    setLocalSelection(value);
    onSelectMode?.(value);
  };

  const handleContinue = () => {
    if (!localSelection) return;
    onSelectMode?.(localSelection);
    onContinue?.();
  };

  return (
    <div className="pb-shell pb-mode-select-shell">
      <div className="pb-mode-select-card">
        <div className="pb-mode-utility-actions">
          <button type="button" className="pb-update-history-button" onClick={onOpenProposalHistory}>내 작성 기록</button>
          <button type="button" className="pb-update-history-button" onClick={onOpenUpdateHistory}>업데이트 내역</button>
        </div>
        <p className="pb-eyebrow pb-mode-eyebrow">PROPOSAL BUILDER</p>

        <div className="pb-mode-heading">
          <h1 className="pb-mode-select-title">기획안 만들기</h1>
          <p className="pb-mode-select-subtitle">기획안 작성 방식을 먼저 선택해 주세요.</p>
        </div>

        <div className="pb-mode-option-grid">
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`pb-mode-option ${localSelection === option.value ? 'selected' : ''}`}
              onClick={() => handleSelect(option.value)}
              disabled={option.disabled}
            >
              <span className="pb-mode-option-icon" aria-hidden="true">
                <ModeIcon type={option.icon} />
              </span>
              <span className="pb-mode-option-title">{option.title}</span>
              <span className="pb-mode-option-desc">{option.description}</span>
              <span className="pb-mode-option-badge">
                <strong>추천</strong>
                <span aria-hidden="true">·</span>
                {option.badge}
              </span>
            </button>
          ))}
        </div>

        <div className="pb-info-banner">
          <span className="pb-info-banner-icon" aria-hidden="true">
            i
          </span>
          <p>
            문구가 정해지지 않았다면 AI가 기획 항목을 채우고,
            <br />
            병원 제공 문구가 있다면 그대로 반영할 수 있습니다.
          </p>
        </div>

        <div className="pb-mode-footer-actions">
          <button type="button" className="pb-secondary-button" onClick={onBack}>이전으로</button>
          <button
            type="button"
            className="pb-primary-cta pb-mode-cta"
            onClick={handleContinue}
            disabled={!localSelection}
          >
            선택 후 계속
            <span className="pb-cta-arrow" aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProposalModeSelectionScreen;
