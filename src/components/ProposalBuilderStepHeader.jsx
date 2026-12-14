const STEPS = [
  { step: 1, title: '입력 방식 선택', staticSub: 'AI 모드 / 직접 입력' },
  { step: 2, title: '기본 정보 입력' },
  { step: 3, title: '요청사항 작성' }
];

function ProposalBuilderStepHeader({ currentStep, onNavigateToStep }) {
  return (
    <header className="pb-step-header">
      {STEPS.map(({ step, title, staticSub }, index) => {
        const status = step < currentStep ? 'done' : step === currentStep ? 'current' : 'upcoming';
        const subLabel =
          staticSub ||
          (step === 2 ? (status === 'current' ? '현재 단계' : '완료') : status === 'current' ? '현재 단계' : '다음 단계');
        const clickable = status === 'done' && typeof onNavigateToStep === 'function';

        return (
          <div className="pb-step-header-item" key={step}>
            <button
              type="button"
              className={`pb-step-node pb-step-node-${status}`}
              onClick={clickable ? () => onNavigateToStep(step) : undefined}
              disabled={!clickable}
              aria-current={status === 'current' ? 'step' : undefined}
            >
              <span className="pb-step-circle" aria-hidden="true">
                {status === 'done' || status === 'current' ? '✓' : step}
              </span>
              <span className="pb-step-text">
                <strong>
                  {step}. {title}
                </strong>
                <em className={`pb-step-sub pb-step-sub-${status}`}>{subLabel}</em>
              </span>
            </button>
            {index < STEPS.length - 1 && (
              <span className={`pb-step-connector ${step < currentStep ? 'pb-step-connector-done' : ''}`} aria-hidden="true" />
            )}
          </div>
        );
      })}
    </header>
  );
}

export default ProposalBuilderStepHeader;
