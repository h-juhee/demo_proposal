import { useEffect, useState } from 'react';

const GENERATION_STEPS = [
  '입력 내용 정리',
  '기획 방향 분석',
  '카피 및 구성 초안 작성',
  '결과 화면 준비'
];

const STEP_WEIGHT = 100 / GENERATION_STEPS.length;

function GenerationOverlay({ visible, completedSteps }) {
  const [creep, setCreep] = useState(0);

  useEffect(() => {
    setCreep(0);
  }, [completedSteps]);

  useEffect(() => {
    if (!visible || completedSteps >= GENERATION_STEPS.length) return undefined;

    const timer = setInterval(() => {
      setCreep((current) => (current < STEP_WEIGHT * 0.75 ? current + STEP_WEIGHT * 0.06 : current));
    }, 350);

    return () => clearInterval(timer);
  }, [visible, completedSteps]);

  // Lock body scroll while the overlay is up so the page behind it can't be
  // scrolled or interacted with; always restored on completion, error, or
  // unmount via this effect's cleanup.
  useEffect(() => {
    if (!visible) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;

  const percent = Math.min(100, Math.round(completedSteps * STEP_WEIGHT + creep));

  return (
    <div className="generation-overlay" role="status" aria-live="polite">
      <div className="generation-backdrop" aria-hidden="true" />
      <div className="generation-card">
        <div className="generation-spinner" aria-hidden="true" />
        <h3>기획서를 생성하고 있어요</h3>
        <p>입력한 키워드와 미팅 내용을 바탕으로 초안을 정리하는 중입니다. 보통 30초~1분 정도 소요될 수 있어요.</p>

        <div className="generation-progress-head">
          <span>생성 진행 중</span>
          <strong>{percent}%</strong>
        </div>
        <div className="progress-bar generation-progress-bar">
          <div className="progress-bar-fill" style={{ width: `${percent}%` }} />
        </div>

        <ol className="generation-steps">
          {GENERATION_STEPS.map((label, index) => {
            const stepNumber = index + 1;
            const isDone = completedSteps > index;
            const isActive = !isDone && completedSteps === index;
            return (
              <li
                key={label}
                className={`generation-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}
              >
                <span className="generation-step-icon">{isDone ? '✓' : stepNumber}</span>
                <span className="generation-step-label">{label}</span>
              </li>
            );
          })}
        </ol>

        <p className="generation-lock-note">화면을 닫지 말고 잠시만 기다려 주세요.</p>
      </div>
    </div>
  );
}

export default GenerationOverlay;
