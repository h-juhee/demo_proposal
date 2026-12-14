import { DEFAULT_MAIN_COLOR, DEFAULT_SUB_COLOR } from '../utils/color.js';

const FLOW_STEPS = [
  { number: '01', title: '자료 입력', desc: '병원 정보와 미팅 기록을 입력하세요.' },
  { number: '02', title: '초안 생성', desc: 'AI가 전략 방향과 콘셉트를 자동 구성합니다.' },
  { number: '03', title: '편집·출력', desc: '문구와 이미지를 수정하고 HTML로 저장하세요.' }
];

const SUMMARY_ROWS = [DEFAULT_MAIN_COLOR, DEFAULT_MAIN_COLOR, DEFAULT_SUB_COLOR, '#EFE3E2'];

function EmptyState({ onGenerate, isGenerating, generationError }) {
  return (
    <section className="empty-state">
      <div className="empty-glow" aria-hidden="true" />

      <div className="empty-mockup empty-mockup-left" aria-hidden="true">
        <span className="mockup-label">BUS ADVERTISING PROPOSAL</span>
        <strong className="mockup-title">버스광고 기획안</strong>
        <span className="mockup-subtitle">데모파랑치과의원</span>
        <span className="mockup-line" />
        <span className="mockup-line" />
        <span className="mockup-line short" />
      </div>

      <div className="empty-strategy-card" aria-hidden="true">
        <p className="mockup-card-title">전략 방향</p>
        <div className="mockup-strategy-grid">
          {['프로그램 구성', '기획안 카피', '타깃 분리'].map((label) => (
            <div className="mockup-strategy-item" key={label}>
              <span className="mockup-strategy-icon" />
              <span className="mockup-strategy-label">{label}</span>
              <span className="mockup-line" />
            </div>
          ))}
        </div>
      </div>

      <div className="empty-mockup empty-mockup-right" aria-hidden="true">
        <span className="mockup-tag">CONCEPT 01</span>
        <strong className="mockup-title">나에게도 교정이 될까?</strong>
        <div className="mockup-image-placeholder" />
        <div className="mockup-chip-row">
          {SUMMARY_ROWS.map((color, index) => (
            <span className="mockup-chip" style={{ background: color }} key={index} />
          ))}
        </div>
        <span className="mockup-line" />
      </div>

      <div className="empty-summary-card" aria-hidden="true">
        <p className="mockup-card-title">4종 제안 요약</p>
        <div className="mockup-table-head">
          <span>핵심 카피</span>
          <span>주 타깃</span>
          <span>배경 컬러</span>
        </div>
        {SUMMARY_ROWS.map((color, index) => (
          <div className="mockup-table-row" key={index}>
            <span className="mockup-row-number">{String(index + 1).padStart(2, '0')}</span>
            <span className="mockup-line" />
            <span className="mockup-chip" style={{ background: color }} />
          </div>
        ))}
      </div>

      <div className="empty-content">
        {/* <span className="empty-eyebrow">AI PROPOSAL STUDIO</span> */}
        <h1>
          MEDI&MEDI
          <br />
          AI PROPOSAL STUDIO
        </h1>
        <p>
          병원 정보, 미팅 기록, 브랜드 자료를 입력하면
          <br />
          전략 방향부터 콘셉트, 카피, 요약표까지 자동으로 구성합니다.
        </p>

        <div className="empty-actions">
          <button className="empty-secondary" type="button" onClick={onGenerate} disabled={isGenerating}>
            {isGenerating ? '생성 중입니다...' : '입력값으로 생성하기'}
          </button>
        </div>
        {generationError && <p className="field-error empty-error">{generationError}</p>}

        <div className="empty-flow">
          {FLOW_STEPS.map((step, index) => (
            <div className="flow-step" key={step.number}>
              <div className="flow-card">
                <span className="flow-badge">{step.number}</span>
                <strong className="flow-title">{step.title}</strong>
                <p className="flow-desc">{step.desc}</p>
              </div>
              {index < FLOW_STEPS.length - 1 && <span className="flow-connector" aria-hidden="true" />}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default EmptyState;
