import { useEffect, useState } from 'react';
import { getProjectSubjectLine } from '../utils/projectTitle.js';
import { selectableA11yProps } from '../utils/selectable.js';
import { isDirectImageUrl } from '../utils/assetLinks.js';

const HeroMeta = ({ label, value }) => (
  <div className="hero-meta-row">
    <dt>{label}</dt>
    <dd>{value || '미정'}</dd>
  </div>
);

const getFirstValidSentence = (...values) => {
  for (const value of values) {
    const text = String(value || '').trim();
    if (!text) continue;
    const sentence = text.match(/^[^.!?\n]+(?:[.!?]+|$)/)?.[0]?.trim();
    if (sentence) return sentence;
  }
  return '';
};

function ProjectHero({ project, productionInfo = {}, requestSummary, isSelected, onSelect, isDirectorView = false, authorName = '' }) {
  const [logoFailed, setLogoFailed] = useState(false);
  const heroStyle = {
    background: '#27344d'
  };

  const clientName = project.client || '';
  const subjectLine = getProjectSubjectLine(project);
  const showLogo = isDirectImageUrl(project.logoUrl) && !logoFailed;
  const production = requestSummary?.production || {};
  const introLine = getFirstValidSentence(requestSummary?.overview?.purpose, project.subtitle);

  useEffect(() => {
    setLogoFailed(false);
  }, [project.logoUrl]);

  return (
    <header
      className={`hero-section selectable ${isSelected ? 'selected' : ''}`}
      style={heroStyle}
      onClick={onSelect}
      aria-label="표지 영역 편집"
      {...selectableA11yProps(onSelect)}
    >
      <div className="hero-inner">
        <div className="hero-content">
          <div className="hero-top-row">
            <p className="hero-label">
              {project.category} · {project.agency}
            </p>
          </div>
          <h1 className="hero-title">
            {clientName && <span className="hero-title-line">{clientName}</span>}
            {subjectLine && <span className="hero-title-line">{subjectLine}</span>}
          </h1>
          {introLine && <p className="hero-subtitle">{introLine}</p>}
          {!isDirectorView && project.tags?.length > 0 && (
            <div className="hero-keywords">
              <span>프로젝트 키워드</span>
              <p>{project.tags.filter((tag) => tag !== project.date).join(' · ') || '-'}</p>
            </div>
          )}
        </div>
        {!isDirectorView && <div className="hero-project-meta">
          <dl>
            <HeroMeta label="프로젝트 유형" value={production.projectType || project.category} />
            <HeroMeta label="작업 규격" value={production.size || productionInfo.size} />
            <HeroMeta label="요청일" value={project.date} />
            <HeroMeta label="실제 사용일" value={production.usageDate || productionInfo.actualUseDate} />
            <HeroMeta label="의료광고 검수" value={productionInfo.medicalAdReviewStatus} />
            <HeroMeta label="출력 / 활용" value={[production.printStatus, production.medium].filter(Boolean).join(' · ')} />
            {authorName && <HeroMeta label="담당 마케터" value={authorName} />}
          </dl>
          {showLogo && (
            <div className="hero-logo-slot" aria-hidden="true">
              <img className="hero-logo" src={project.logoUrl} alt="" onError={() => setLogoFailed(true)} />
            </div>
          )}
        </div>}
      </div>
    </header>
  );
}

export default ProjectHero;
