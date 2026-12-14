import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/global.css';
import './styles/proposalBuilder.css';

function DemoEntry() {
  const [entered, setEntered] = React.useState(false);
  if (entered) return <App />;
  return (
    <main className="demo-entry">
      <section>
        <strong>PROPOSAL STUDIO　 /　 PORTFOLIO</strong>
        <h1>디자인 기획안 빌더</h1>
        <p>가상 병원을 선택하고 요청사항을 입력해<br />공유용 기획안을 만들어 보세요.</p>
        <ol>
          <li>원장님 검토용 → AI 모드를 선택하세요.</li>
          <li>설정 입력에서 ‘데모’로 병원을 검색하세요.</li>
          <li>데모 예시 입력 후 초안을 만들어 보세요.</li>
        </ol>
        <button onClick={() => setEntered(true)}>데모 로그인 →</button>
        <small>계정 인증 없이 로컬 규칙으로 실행됩니다. 작성 기록과 첨부 자료는 이 브라우저에 남을 수 있습니다. 가상 자료만 사용하세요.</small>
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DemoEntry />
  </React.StrictMode>
);
