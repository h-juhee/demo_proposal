import { useEffect, useRef, useState } from 'react';
import { buildPercentArrowGeometry, getAnnotationRenderScale, hexToRgba } from '../utils/imageAnnotations.js';
import { getContainedImageRect } from '../utils/annotationCoordinates.js';

// CONCEPT 카드/HTML 내보내기에 실제로 보이는 주석을 그리는 읽기 전용 렌더러.
// 편집(선택/드래그/리사이즈/회전/스타일 조절)은 전부 ImageAnnotationEditorModal
// 안의 ImageAnnotationCanvas(React Konva)가 담당하고, 여기서는 그 결과(annotations
// 배열)를 이미지 위에 그대로 그리기만 한다 — 편집기에서 본 색/두께/회전/텍스트
// 스타일이 카드와 HTML 내보내기에도 동일하게 보이도록, 배열 순서(z-order)와
// 스타일 필드를 편집기 렌더링과 최대한 같은 방식으로 계산한다.
//
// 텍스트는 항상 React 텍스트 노드로만 렌더링한다(dangerouslySetInnerHTML 없음) —
// 사용자가 입력한 문구가 HTML/스크립트로 해석되지 않는다.

// 화살표 SVG의 viewBox를 컨테이너의 실제 px 크기와 항상 동일하게 맞춰서,
// object-fit이나 카드 비율이 달라져도 화살표 각도가 찌그러지지 않게 한다.
function ImageAnnotationOverlay({ annotations, imageUrl }) {
  const list = annotations || [];
  const overlayRef = useRef(null);
  const [renderedWidth, setRenderedWidth] = useState(0);
  const [imageRect, setImageRect] = useState(null);
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    if (!imageUrl) return undefined;
    const image = new window.Image();
    image.onload = () => setNaturalSize({ width: image.naturalWidth, height: image.naturalHeight });
    image.src = imageUrl;
    return () => { image.onload = null; };
  }, [imageUrl]);

  useEffect(() => {
    const node = overlayRef.current;
    if (!node) return undefined;
    const parent = node.parentElement;
    const update = () => {
      const rect = getContainedImageRect(parent?.clientWidth, parent?.clientHeight, naturalSize.width, naturalSize.height);
      setImageRect(rect);
      setRenderedWidth(rect.width);
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(parent || node);
    return () => observer.disconnect();
  }, [naturalSize]);

  const getScale = (annotation) => getAnnotationRenderScale(annotation.referenceWidth, renderedWidth);

  const renderBox = (annotation) => {
    const strokeWidth = (annotation.strokeWidth || 2) * getScale(annotation);
    const fill = annotation.fillEnabled ? hexToRgba(annotation.color, annotation.fillOpacity ?? 0.12) : 'transparent';

    return (
      <div
        key={annotation.id}
        className="concept-annot concept-annot-box"
        style={{
          left: `${annotation.x}%`,
          top: `${annotation.y}%`,
          width: `${annotation.width}%`,
          height: `${annotation.height}%`,
          borderWidth: `${strokeWidth}px`,
          borderStyle: annotation.dash ? 'dashed' : 'solid',
          borderColor: annotation.color,
          borderRadius: `${annotation.cornerRadius || 0}px`,
          background: fill,
          transform: annotation.rotation ? `rotate(${annotation.rotation}deg)` : undefined
        }}
      />
    );
  };

  const renderText = (annotation) => {
    const scale = getScale(annotation);
    return (
    <div
      key={annotation.id}
      className="concept-annot concept-annot-text"
      style={{
        left: `${annotation.x}%`,
        top: `${annotation.y}%`,
        width: `${annotation.width || 22}%`,
        height: `${annotation.height || 12}%`,
        transform: annotation.rotation ? `rotate(${annotation.rotation}deg)` : undefined
      }}
    >
      <span
        className={`concept-annot-text-static ${annotation.bgEnabled === false ? 'is-bare' : ''}`}
        style={{
          background: annotation.bgEnabled === false ? 'transparent' : annotation.bgColor || '#ffffff',
          color: annotation.color,
          fontSize: `${(annotation.fontSize || 15) * scale}px`,
          fontWeight: annotation.bold === false ? 500 : 700,
          width: '100%',
          height: '100%',
          padding: annotation.bgEnabled === false ? 0 : `${5 * scale}px ${12 * scale}px`,
          boxShadow: annotation.bgEnabled === false ? 'none' : `0 ${2 * scale}px ${8 * scale}px rgba(23,23,23,0.16)`
        }}
      >
        {annotation.text}
      </span>
    </div>
    );
  };

  const renderArrow = (annotation) => {
    const strokeWidth = (annotation.strokeWidth || 3) * getScale(annotation);
    const geometry = buildPercentArrowGeometry(annotation);
    const markerId = `concept-annot-arrowhead-${annotation.id}`;
    const markerSize = 6 + strokeWidth;
    const markerScale = markerSize / strokeWidth;

    return (
      <svg key={annotation.id} className="concept-annotation-svg" width={geometry.width} height={geometry.height} viewBox={geometry.viewBox}>
        <marker
          id={markerId}
          markerWidth={markerScale}
          markerHeight={markerScale}
          refX={markerScale * 0.75}
          refY={markerScale / 2}
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path d={`M0,0 L${markerScale},${markerScale / 2} L0,${markerScale} Z`} fill={annotation.color} />
        </marker>
        <line
          x1={geometry.x1}
          y1={geometry.y1}
          x2={geometry.x2}
          y2={geometry.y2}
          stroke={annotation.color}
          strokeWidth={strokeWidth}
          vectorEffect="non-scaling-stroke"
          strokeDasharray={annotation.dash ? `${strokeWidth * 3} ${strokeWidth * 2}` : undefined}
          markerEnd={`url(#${markerId})`}
        />
      </svg>
    );
  };

  const renderPen = (annotation) => (
    <svg key={annotation.id} className="concept-annotation-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
      <polyline
        points={(annotation.points || []).reduce((pairs, value, index, points) => {
          if (index % 2 === 0) pairs.push(`${value},${points[index + 1]}`);
          return pairs;
        }, []).join(' ')}
        fill="none"
        stroke={annotation.color}
        strokeWidth={(annotation.strokeWidth || 3) * getScale(annotation)}
        strokeOpacity={annotation.opacity ?? 1}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );

  return (
    <div
      ref={overlayRef}
      className="concept-annotation-overlay"
      style={imageRect ? { inset: 'auto', left: imageRect.x, top: imageRect.y, width: imageRect.width, height: imageRect.height } : undefined}
      aria-hidden="true"
    >
      {list.map((annotation) => {
        if (annotation.type === 'box') return renderBox(annotation);
        if (annotation.type === 'arrow') return renderArrow(annotation);
        if (annotation.type === 'pen') return renderPen(annotation);
        return renderText(annotation);
      })}
    </div>
  );
}

export default ImageAnnotationOverlay;
