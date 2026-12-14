import { useState } from 'react';
import designerIcon from '../assets/designer-icon.png';
import dentistIcon from '../assets/dentist-icon.png';

const RECIPIENT_OPTIONS = [
  {
    value: 'director',
    title: '원장님 검토용 기획안',
    description: (
      <>
        기획 의도와 문구를 보기 쉽게 정리해
        <br />
        원장님께 검토용으로 전달합니다.
      </>
    ),
    badge: '원장님께 기획안을 전달하는 경우',
    icon: dentistIcon
  },
  {
    value: 'designer',
    title: '디자인 제작용 기획안',
    description: (
      <>
        확정 문구와 디자인 요구사항을 정리해
        <br />
        디자이너에게 제작용으로 전달합니다.
      </>
    ),
    badge: '디자이너에게 작업을 요청하는 경우',
    icon: designerIcon
  }
];

function ProposalRecipientSelectionScreen({ selectedRecipient, onSelectRecipient, onContinue, onOpenUpdateHistory, onOpenProposalHistory }) {
  const [localSelection, setLocalSelection] = useState(
    selectedRecipient === 'director' ? selectedRecipient : null
  );

  const handleSelect = (value) => {
    setLocalSelection(value);
    onSelectRecipient?.(value);
  };

  const handleContinue = () => {
    if (!localSelection) return;
    onSelectRecipient?.(localSelection);
    onContinue?.(localSelection);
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
          <p className="pb-mode-select-subtitle">기획안을 전달할 대상을 먼저 선택해 주세요.</p>
        </div>

        <div className="pb-mode-option-grid">
          {RECIPIENT_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`pb-mode-option pb-recipient-option ${localSelection === option.value ? 'selected' : ''}`}
              onClick={() => handleSelect(option.value)}
            >
              <span className="pb-mode-option-icon pb-recipient-option-icon" aria-hidden="true">
                <img className="pb-recipient-illustration" src={option.icon} alt="" />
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
          <span className="pb-info-banner-icon" aria-hidden="true">i</span>
          <p>
            전달 대상에 따라 필요한 정보와 기획안 구성이 달라집니다.
            <br />
            목적에 맞는 유형을 선택해 주세요.
          </p>
        </div>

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
  );
}

export default ProposalRecipientSelectionScreen;
