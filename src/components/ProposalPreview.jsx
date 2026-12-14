import { forwardRef } from 'react';
import ProjectHero from './ProjectHero.jsx';
import ProposalOverview from './ProposalOverview.jsx';
import ProposalVisual from './ProposalVisual.jsx';
import ProposalExecution from './ProposalExecution.jsx';
import ProposalProductionDelivery from './ProposalProductionDelivery.jsx';
import { getDocumentSizeOption } from '../utils/pagePresets.js';
import { resolveConceptAspectRatio } from '../utils/projectTypePresets.js';
import { hexToRgba } from '../utils/color.js';
import { getProjectDisplayTitle } from '../utils/projectTitle.js';
import { VIEW_TYPES } from './ViewTypeSelector.jsx';

const ProposalPreview = forwardRef(function ProposalPreview(
  {
    proposal,
    authorName = '',
    selection,
    onSelect,
    documentSize,
    dimensions,
    generationSignal,
    onUpdateConceptAnnotations,
    onUpdateConceptImage,
    viewType = VIEW_TYPES.INTERNAL
  },
  ref
) {
  const sizeOption = getDocumentSizeOption(documentSize || proposal.project.documentSize);
  const conceptAspectRatio = resolveConceptAspectRatio(dimensions);
  const palette = proposal.palette || {};
  const isDirectorView = viewType === VIEW_TYPES.DIRECTOR;

  const documentStyle = {
    '--accent': proposal.project.mainColor,
    '--accent-soft': hexToRgba(proposal.project.subColor, 0.22),
    '--focus': proposal.project.mainColor,
    '--proposal-width': `${sizeOption.widthPx}px`,
    '--plan-primary': palette.primary,
    '--plan-primary-text': palette.primaryText,
    '--plan-primary-dark': palette.primaryDark,
    '--plan-primary-light': palette.primaryLight,
    '--plan-background': palette.background,
    '--plan-surface': palette.surface,
    '--plan-text': palette.text,
    '--plan-muted-text': palette.mutedText,
    '--plan-border': palette.border,
    '--plan-accent': palette.accent,
    '--plan-on-primary': palette.onPrimary,
    '--plan-hero-text': palette.heroText
  };

  return (
    <div className="proposal-preview-frame">
      <article className={`proposal-document ${sizeOption.previewClass}`} style={documentStyle} ref={ref}>
        <ProjectHero
          project={proposal.project}
          productionInfo={isDirectorView ? {} : proposal.productionInfo}
          requestSummary={isDirectorView ? null : proposal.requestSummary}
          isSelected={selection?.type === 'project'}
          onSelect={() => onSelect({ type: 'project', id: 'project' })}
          isDirectorView={isDirectorView}
          authorName={isDirectorView ? '' : authorName}
        />
        {!isDirectorView && <ProposalOverview proposal={proposal} />}
        <ProposalVisual
          proposal={proposal}
          selection={selection}
          onSelect={onSelect}
          conceptAspectRatio={conceptAspectRatio}
          onUpdateConceptAnnotations={onUpdateConceptAnnotations}
          onUpdateConceptImage={onUpdateConceptImage}
          generationSignal={generationSignal}
          viewType={viewType}
        />
        {/* 원장 공유용에서는 시안 요약 비교를 임시로 숨깁니다.
            내부 제작용에서 사용할 수 있도록 컴포넌트와 데이터는 유지합니다. */}
        {!isDirectorView && (
          <ProposalExecution
            proposal={proposal}
            selection={selection}
            onSelect={onSelect}
            isDirectorView={isDirectorView}
          />
        )}
        {!isDirectorView && (
          <ProposalProductionDelivery proposal={proposal} selection={selection} onSelect={onSelect} />
        )}
        <footer className="footer-bar">
          <span>{proposal.project.agency} · CONFIDENTIAL</span>
          <span>
            {getProjectDisplayTitle(proposal.project)} · {proposal.project.date}
          </span>
        </footer>
      </article>
    </div>
  );
});

export default ProposalPreview;
