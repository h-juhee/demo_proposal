import { lazy, Suspense, useEffect, useState } from 'react';
import { selectableA11yProps, stopNestedActivationPropagation } from '../utils/selectable.js';
import { DEFAULT_CONCEPT_ASPECT_RATIO } from '../utils/projectTypePresets.js';
import { getReferencePurposeLabel } from '../utils/referencePurpose.js';
import ImageAnnotationOverlay from './ImageAnnotationOverlay.jsx';
import { resolveConceptImage } from '../utils/imageAnnotations.js';
import { getImageOrientation } from '../utils/annotationCoordinates.js';

const ImageAnnotationEditorModal = lazy(() => import('./ImageAnnotationEditorModal.jsx'));

const formatConceptNumber = (number) => String(number || 1).padStart(2, '0');

// `bold ?? false` keeps an explicit false from the editor intact.
const copyTextClass = (bold) => `copy-text ${(bold ?? false) ? 'is-bold' : ''}`.trim();

const safeText = (value, fallback = '-') => {
  const text = typeof value === 'string' ? value.trim() : '';
  return text || fallback;
};

const markImageOrientation = (event) => {
  const image = event.currentTarget;
  const host = image.closest('[data-image-orientation]');
  if (host) host.dataset.imageOrientation = getImageOrientation(image.naturalWidth, image.naturalHeight);
};

function ConceptSummaryCard({ concept, index, isActive, isEditSelected, onSelectPreview, onSelectEdit, failedImages, onImageError, isDirectorView }) {
  const targetText = concept.targets?.length ? concept.targets.join(' · ') : '-';
  const keyPointText = safeText(concept.designCore || concept.copyIntent);
  const mainCopyText = safeText(concept.copyHierarchyMain || concept.mainCopy, '');
  const finalImage = resolveConceptImage(concept);
  const imageFailed = failedImages[concept.id] === finalImage.url;

  return (
    <article
      className={`concept-summary-card ${isActive ? 'is-active' : ''} ${isEditSelected ? 'is-edit-selected' : ''}`}
      onClick={onSelectPreview}
      aria-label={`콘셉트 ${formatConceptNumber(concept.number)} 미리보기`}
      aria-pressed={isActive}
      {...selectableA11yProps(onSelectPreview)}
    >
      <div className="concept-summary-visual">
        <span className="concept-summary-badge">{formatConceptNumber(concept.number)}</span>
        <button
          type="button"
          className="concept-summary-edit-button"
          onClick={(event) => {
            event.stopPropagation();
            onSelectEdit();
          }}
          onKeyDown={stopNestedActivationPropagation}
          aria-label={`콘셉트 ${formatConceptNumber(concept.number)} 편집`}
        >
          편집
        </button>

        <div className="concept-summary-thumb" data-image-orientation="unknown">
          {finalImage.url && !imageFailed ? (
            <>
              <img
                src={finalImage.url}
                alt={concept.imageAlt || mainCopyText || `콘셉트 ${formatConceptNumber(concept.number)}`}
                onError={() => onImageError(concept.id, finalImage.url)}
                onLoad={markImageOrientation}
                draggable="false"
              />
              {!finalImage.includesAnnotations && <ImageAnnotationOverlay imageUrl={finalImage.url} annotations={concept.imageAnnotations || []} />}
            </>
          ) : (
            <div className="concept-summary-thumb-empty" aria-hidden="true">
              {concept.imageUrl ? '참고 이미지를 불러오지 못했습니다.' : '등록된 참고 이미지가 없습니다.'}
            </div>
          )}
        </div>
      </div>

      {mainCopyText && <h3 className={copyTextClass(concept.copyHierarchyMainBold)}>{mainCopyText}</h3>}

      <dl className="concept-summary-meta">
        <div>
          <dt>타깃</dt>
          <dd title={targetText}>{targetText}</dd>
        </div>
        <div>
          <dt>핵심 포인트</dt>
          <dd title={keyPointText}>{keyPointText}</dd>
        </div>
      </dl>
    </article>
  );
}

// 콘셉트 하나의 이미지/카피/의도 컬럼 — 화면에 크게 펼쳐 보이는 "활성" 콘셉트와
// (편집 동작 없이) HTML 저장본에서만 노출되는 나머지 콘셉트들이 동일한 마크업을
// 공유하도록 분리했다. onEditImage가 없으면 이미지 편집 버튼 자체를 렌더링하지
// 않는다.
function ConceptDetailBody({ concept, imageFailed, onImageError, onEditImage, onZoomImage, isDirectorView }) {
  const finalImage = resolveConceptImage(concept);
  // Canonical AI fields live on the current concept. Legacy aliases remain as
  // a compatibility fallback for saved/manual plans.
  const hierarchyMain = String(concept.copyHierarchyMain ?? concept.mainCopy ?? '').trim();
  const hierarchySub1 = String(concept.copyHierarchySub1 ?? concept.subCopy1 ?? '').trim();
  const hierarchySub2 = String(concept.copyHierarchySub2 ?? concept.subCopy2 ?? '').trim();
  const hasHierarchy = Boolean(hierarchyMain || hierarchySub1 || hierarchySub2);
  const additionalCopyItems = Array.isArray(concept.additionalCopyItems)
    ? concept.additionalCopyItems.filter((item) => String(item?.text || '').trim())
    : [];

  return (
    <div className="concept-layout">
      <div className="concept-image-wrap" data-image-orientation="unknown">
        {finalImage.url && !imageFailed ? (
          <button type="button" className="concept-image-button" onClick={onZoomImage} aria-label="참고 이미지 확대 보기">
            <span className="concept-image-stage">
            <img
              className="concept-image"
              src={finalImage.url}
              alt={concept.imageAlt || hierarchyMain || `콘셉트 ${formatConceptNumber(concept.number)}`}
              onError={() => onImageError(concept.id, finalImage.url)}
              onLoad={markImageOrientation}
            />
            {!finalImage.includesAnnotations && <ImageAnnotationOverlay imageUrl={finalImage.url} annotations={concept.imageAnnotations || []} />}
            </span>
          </button>
        ) : (
          <div className="concept-image-empty" aria-hidden="true">
            {concept.imageUrl ? '참고 이미지를 불러오지 못했습니다.' : '등록된 참고 이미지가 없습니다.'}
          </div>
        )}
        {onEditImage && (
          <button
            type="button"
            className="concept-image-edit-button"
            onClick={(event) => {
              event.stopPropagation();
              onEditImage();
            }}
          >
            {concept.imageUrl ? '이미지 편집' : '이미지 추가'}
          </button>
        )}
      </div>

      <div className="concept-copy">
        {hasHierarchy && (
          <div className="concept-copy-hierarchy">
            <span className="concept-copy-hierarchy-label">핵심 메시지</span>
            {hierarchyMain && (
              <p className="concept-copy-hierarchy-main">
                <span className="concept-copy-hierarchy-tag">메인 문구</span>
                <strong className={copyTextClass(concept.copyHierarchyMainBold)} title={hierarchyMain}>
                  {hierarchyMain}
                </strong>
              </p>
            )}
            {(hierarchySub1 || hierarchySub2) && (
              <ul className="concept-copy-hierarchy-subs">
                {hierarchySub1 && (
                  <li>
                    <span className="concept-copy-hierarchy-tag">서브 문구 1</span>
                    <strong className={copyTextClass(concept.copyHierarchySub1Bold)} title={hierarchySub1}>
                      {hierarchySub1}
                    </strong>
                  </li>
                )}
                {hierarchySub2 && (
                  <li>
                    <span className="concept-copy-hierarchy-tag">서브 문구 2</span>
                    <strong className={copyTextClass(concept.copyHierarchySub2Bold)} title={hierarchySub2}>
                      {hierarchySub2}
                    </strong>
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        {additionalCopyItems.length > 0 && (
          <div className="concept-block concept-additional-copy-block">
            <h4>추가 반영 내용</h4>
            <div className="concept-additional-copy-list">
              {additionalCopyItems.map((item) => <div key={item.id} className="concept-additional-copy-item"><span>{item.role || '기타'}</span><p>{item.text}</p></div>)}
            </div>
          </div>
        )}

      </div>

      <div className="concept-intent">
        {!isDirectorView && (
        <div className="concept-block">
          <h4>타깃</h4>
          {concept.targets?.length > 0 ? (
            <div className="concept-tags">
              {concept.targets.map((target, targetIndex) => (
                <span key={`${concept.id}-target-${targetIndex}`}>{target}</span>
              ))}
            </div>
          ) : (
            <p>-</p>
          )}
        </div>
        )}

        {concept.copyIntent && (
          <div className="concept-block">
            <h4>카피 방향</h4>
            <p>{concept.copyIntent}</p>
          </div>
        )}

        {concept.designIntent && (
          <div className="concept-block">
            <h4>디자인 방향</h4>
            <p>{concept.designIntent}</p>
          </div>
        )}

        {!isDirectorView && concept.referencePurpose && (
          <div className="concept-block">
            <h4>레퍼런스 활용 목적</h4>
            <p>{getReferencePurposeLabel(concept.referencePurpose)}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function ProposalVisual({
  proposal,
  selection,
  onSelect,
  conceptAspectRatio = DEFAULT_CONCEPT_ASPECT_RATIO,
  onUpdateConceptAnnotations,
  onUpdateConceptImage,
  generationSignal,
  viewType = 'internal'
}) {
  const concepts = proposal.concepts || [];
  const isDirectorView = viewType === 'director';
  // 이미지 URL이 있어도 실제 로드에 실패하는 경우(레퍼런스 이미지 만료 등)를
  // 위한 콘셉트별 실패 상태. 실패한 URL을 값으로 함께 보관해야 같은 콘셉트의
  // 이미지가 교체됐을 때 이전 실패 상태가 새 이미지까지 가리지 않는다.
  const [failedImages, setFailedImages] = useState({});
  const markImageFailed = (conceptId, imageUrl) => setFailedImages((current) => ({ ...current, [conceptId]: imageUrl }));
  // 이미지 주석 편집 모달은 한 번에 하나의 콘셉트만 대상으로 하므로, 어떤
  // concept.number를 편집 중인지만 로컬 상태로 들고 있으면 된다.
  const [editingConceptId, setEditingConceptId] = useState(null);
  const [zoomedConceptId, setZoomedConceptId] = useState(null);
  // "CONCEPT 상세"에 크게 펼쳐 보여줄 콘셉트 — EditPanel을 여는 전역
  // selection과는 별개의, 이 화면 안에서만 쓰는 미리보기 선택 상태다.
  const [selectedConceptIndex, setSelectedConceptIndex] = useState(0);

  // 새 AI 생성 시에만 바뀌는 generationSignal을 신호로 써서 항상
  // 첫 번째 콘셉트(CONCEPT 01)부터 다시 보여준다.
  useEffect(() => {
    setSelectedConceptIndex(0);
  }, [generationSignal]);

  const editingConcept = concepts.find((item) => item.id === editingConceptId) || null;
  const zoomedConcept = concepts.find((item) => item.id === zoomedConceptId) || null;

  if (!concepts.length) return null;

  const activeIndex = Math.min(selectedConceptIndex, concepts.length - 1);
  const hasConceptComparison = concepts.length > 1;

  return (
    <section
      className={`legacy-section concept-section ${isDirectorView ? 'concept-section--director' : ''}`.trim()}
      style={{ '--concept-aspect-ratio': conceptAspectRatio }}
    >
      {!isDirectorView && hasConceptComparison && (
        <>
          <div className="legacy-section-title">
            <span aria-hidden="true">01</span>
            <h2>추천 컨셉 {concepts.length}안</h2>
          </div>

          <div className={`concept-summary-grid concept-summary-grid-${concepts.length}`} style={{ gridTemplateColumns: `repeat(${Math.min(concepts.length, 4)}, minmax(0, 1fr))` }}>
            {concepts.map((concept, index) => (
              <ConceptSummaryCard
                key={concept.id}
                concept={concept}
                index={index}
                isActive={index === activeIndex}
                isEditSelected={selection?.type === 'concept' && selection.id === concept.id}
                onSelectPreview={() => setSelectedConceptIndex(index)}
                onSelectEdit={() => {
                  setSelectedConceptIndex(index);
                  onSelect?.({ type: 'concept', id: concept.id });
                }}
                failedImages={failedImages}
                onImageError={markImageFailed}
                isDirectorView={isDirectorView}
              />
            ))}
          </div>
        </>
      )}

      <div className={`legacy-section-title concept-detail-title ${isDirectorView || !hasConceptComparison ? 'is-single' : ''}`.trim()}>
        <span aria-hidden="true">{!isDirectorView && hasConceptComparison ? '02' : '01'}</span>
        <h2>CONCEPT 상세</h2>
      </div>

      {/* 화면에는 활성 콘셉트 하나만 보이지만(.concept-detail-static이 나머지를
          display:none 처리, global.css), 실제 concepts 배열의 상세 전부가 항상 DOM에 있다
          — HTML 저장은 이 DOM을 그대로 복제하므로, export CSS(exportShared.js의
          stripConceptDetailToggleCss)가 숨김을 해제하면 클릭 없이도 전체
          상세를 볼 수 있다. */}
      <div className="concept-detail-list">
        {concepts.map((concept, index) => {
          const isActive = index === activeIndex;

          if (!isDirectorView && !isActive) {
            return (
              <article key={concept.id} className="concept-row concept-detail concept-detail-static">
                <p className="concept-label">CONCEPT {formatConceptNumber(concept.number)}</p>
                <ConceptDetailBody
                  concept={concept}
                  imageFailed={failedImages[concept.id] === resolveConceptImage(concept).url}
                  onImageError={markImageFailed}
                  isDirectorView={isDirectorView}
                />
              </article>
            );
          }

          const isActiveEditSelected = selection?.type === 'concept' && selection.id === concept.id;
          const handleSelectDetail = () => onSelect?.({ type: 'concept', id: concept.id });

          return (
            <article
              key={concept.id}
              className={`concept-row concept-detail selectable ${isActiveEditSelected ? 'selected' : ''}`}
              onClick={handleSelectDetail}
              aria-label={`콘셉트 ${formatConceptNumber(concept.number)} 편집`}
              {...selectableA11yProps(handleSelectDetail)}
            >
              <p className="concept-label">CONCEPT {formatConceptNumber(concept.number)}</p>
              <ConceptDetailBody
                concept={concept}
                imageFailed={failedImages[concept.id] === resolveConceptImage(concept).url}
                onImageError={markImageFailed}
                onEditImage={() => setEditingConceptId(concept.id)}
                onZoomImage={() => setZoomedConceptId(concept.id)}
                isDirectorView={isDirectorView}
              />
            </article>
          );
        })}
      </div>

      {editingConcept && (
        <Suspense fallback={<div className="image-annotation-modal-overlay" role="status" aria-live="polite">이미지 편집기를 불러오는 중입니다.</div>}>
          <ImageAnnotationEditorModal
            imageUrl={editingConcept.imageUrl}
            imageAlt={editingConcept.imageAlt || editingConcept.copyHierarchyMain || editingConcept.mainCopy}
            annotations={editingConcept.imageAnnotations || []}
            conceptAspectRatio={conceptAspectRatio}
            onChange={(next) => onUpdateConceptAnnotations?.(editingConcept.id, next)}
            onImageChange={(nextImageUrl, fileName) =>
              onUpdateConceptImage?.(editingConcept.id, nextImageUrl, fileName)
            }
            onClose={() => setEditingConceptId(null)}
          />
        </Suspense>
      )}
      {zoomedConcept && (() => {
        const finalImage = resolveConceptImage(zoomedConcept);
        return (
          <div className="concept-image-modal" role="dialog" aria-modal="true" aria-label="참고 이미지 확대 보기" onClick={() => setZoomedConceptId(null)}>
            <div className="concept-image-modal-content" onClick={(event) => event.stopPropagation()}>
              <button type="button" className="concept-image-modal-close" onClick={() => setZoomedConceptId(null)} aria-label="확대 보기 닫기">×</button>
              <span className="concept-image-modal-stage" data-image-orientation="unknown">
                <img onLoad={markImageOrientation} src={finalImage.url} alt={zoomedConcept.imageAlt || zoomedConcept.copyHierarchyMain || zoomedConcept.mainCopy || `콘셉트 ${formatConceptNumber(zoomedConcept.number)}`} />
                {!finalImage.includesAnnotations && <ImageAnnotationOverlay imageUrl={finalImage.url} annotations={zoomedConcept.imageAnnotations || []} />}
              </span>
            </div>
          </div>
        );
      })()}
    </section>
  );
}

export default ProposalVisual;
