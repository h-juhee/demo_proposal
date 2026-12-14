import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Group, Image as KonvaImage, Rect, Arrow, Circle, Label, Line, Tag, Text as KonvaText, Transformer } from 'react-konva';
import { getContainedImageRect } from '../utils/annotationCoordinates.js';
import {
  ANNOTATION_TEXT_MAX_LENGTH,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  clampAnnotationPosition,
  clampArrowDelta,
  clampBoxSize,
  clampRotation,
  hexToRgba,
  sanitizeAnnotationText
} from '../utils/imageAnnotations.js';

// 편집기 자체의 선택 UI(트랜스포머 테두리/핸들, 화살표 끝점, 플로팅 툴바)는 항상
// 이 색으로 통일한다 — 주석 자체의 기본 색상(DEFAULT_ANNOTATION_COLOR)이 밝은
// 포인트 블루라서, 선택 UI를 같은 톤으로 두면 "내가 고른 색"과 "지금 선택된
// 상태를 알려주는 UI"가 시각적으로 섞인다. 앱의 실제 브랜드 네이비(--color-navy)를
// 그대로 써서 항상 뚜렷이 구분되게 한다.
const SELECTION_COLOR = '#1b2f6c';
const MIN_TRANSFORM_PX = 12;
const TOOLBAR_OFFSET = 40;

const toPx = (percent, size) => ((Number(percent) || 0) / 100) * size;
const toPercent = (px, size) => (size ? (px / size) * 100 : 0);

const dashPattern = (enabled, strokeWidth) => (enabled ? [Math.max(6, strokeWidth * 3), Math.max(4, strokeWidth * 2)] : undefined);

// CSS object-fit: contain과 동일한 실제 이미지 bounds를 계산한다. 편집 화면과
// 결과/확대 화면이 같은 bounds를 사용해야 좌표(%)가 어긋나지 않는다.
// 선택 오브젝트 위에 띄우는 플로팅 툴바의 대략적인 앵커 지점 — 회전값은 무시하고
// (회전 중엔 대부분의 에디터도 툴바를 숨기거나 대충 따라가게만 둔다) 각 타입의
// 대표 위치만 px로 환산한다.
const getToolbarAnchor = (annotation, width, height) => {
  if (annotation.type === 'pen') {
    const xs = annotation.points.filter((_, index) => index % 2 === 0);
    const ys = annotation.points.filter((_, index) => index % 2 === 1);
    return {
      x: toPx((Math.min(...xs) + Math.max(...xs)) / 2, width),
      y: toPx(Math.min(...ys), height)
    };
  }
  if (annotation.type === 'box') {
    return { x: toPx(annotation.x + annotation.width / 2, width), y: toPx(annotation.y, height) };
  }
  if (annotation.type === 'text') {
    return { x: toPx(annotation.x, width) + 36, y: toPx(annotation.y, height) };
  }
  return {
    x: toPx(annotation.x + annotation.width / 2, width),
    y: toPx(annotation.y + annotation.height / 2, height)
  };
};

function useContainerSize(ref) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;

    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    update();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }

    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}

function useAnnotationImage(src) {
  const [state, setState] = useState({ image: null, status: 'loading' });

  useEffect(() => {
    if (!src) {
      setState({ image: null, status: 'error' });
      return undefined;
    }

    let cancelled = false;
    setState({ image: null, status: 'loading' });

    const load = (withCrossOrigin) => {
      const img = new window.Image();
      if (withCrossOrigin) img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        setState({ image: img, status: 'loaded' });
      };
      img.onerror = () => {
        if (cancelled) return;
        if (withCrossOrigin) {
          load(false);
        } else {
          setState({ image: null, status: 'error' });
        }
      };
      img.src = src;
    };

    load(true);
    return () => {
      cancelled = true;
    };
  }, [src]);

  return state;
}

function FloatingToolbar({ annotation, width, height, onDuplicate, onDelete, onBringForward, onSendBackward }) {
  const anchor = getToolbarAnchor(annotation, width, height);
  const left = Math.min(Math.max(anchor.x, 64), Math.max(width - 64, 64));
  const top = Math.max(anchor.y - TOOLBAR_OFFSET, 6);

  return (
    <div className="image-annotation-floating-toolbar" style={{ left, top }}>
      <button type="button" title="복제 (Ctrl/Cmd+D)" onClick={() => onDuplicate(annotation.id)}>
        복제
      </button>
      <button type="button" title="앞으로 가져오기" onClick={() => onBringForward(annotation.id)}>
        앞으로
      </button>
      <button type="button" title="뒤로 보내기" onClick={() => onSendBackward(annotation.id)}>
        뒤로
      </button>
      <button type="button" className="is-danger" title="삭제 (Delete)" onClick={() => onDelete(annotation.id)}>
        삭제
      </button>
    </div>
  );
}

function ImageAnnotationCanvas({
  imageUrl,
  imageAlt,
  annotations,
  selectedId,
  onSelect,
  onUpdateAnnotation,
  onDuplicate,
  onDelete,
  onBringForward,
  onSendBackward,
  activeTool,
  penStyle,
  onCreatePen,
  onRequestImageUpload,
  onViewportChange,
  onImageAspectRatioChange,
  stageRef
}) {
  const wrapRef = useRef(null);
  const { width: containerWidth, height: containerHeight } = useContainerSize(wrapRef);
  const { image, status: imageStatus } = useAnnotationImage(imageUrl);
  const transformerRef = useRef(null);
  const shapeNodesRef = useRef({});
  const arrowNodesRef = useRef({});
  const [editingText, setEditingText] = useState(null); // { id, x, y, width, value }
  const [draftPenPoints, setDraftPenPoints] = useState(null);
  const isDrawingRef = useRef(false);
  const draftPenPointsRef = useRef(null);

  const list = annotations || [];
  const selected = list.find((item) => item.id === selectedId) || null;

  const imageRect = useMemo(
    () => getContainedImageRect(containerWidth, containerHeight, image?.naturalWidth || image?.width, image?.naturalHeight || image?.height),
    [containerWidth, containerHeight, image]
  );
  const width = imageRect.width;
  const height = imageRect.height;

  useEffect(() => {
    const naturalWidth = image?.naturalWidth || image?.width;
    const naturalHeight = image?.naturalHeight || image?.height;
    if (naturalWidth > 0 && naturalHeight > 0) onImageAspectRatioChange?.(naturalWidth / naturalHeight);
  }, [image, onImageAspectRatioChange]);

  useEffect(() => {
    if (width > 0 && height > 0) onViewportChange?.({ width, height });
  }, [width, height, onViewportChange]);

  useEffect(() => {
    const tr = transformerRef.current;
    if (!tr) return;
    if (!selected || selected.type === 'arrow' || selected.type === 'pen') {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
      return;
    }
    const node = shapeNodesRef.current[selected.id];
    if (node) {
      tr.nodes([node]);
      tr.getLayer()?.batchDraw();
    } else {
      tr.nodes([]);
    }
  }, [selected, list]);

  const commitPatch = (id, patch) => onUpdateAnnotation?.(id, patch);

  const deselectIfBackground = (event) => {
    if (activeTool === 'pen') return;
    const stage = event.target.getStage();
    if (event.target === stage || event.target.name() === 'annotation-canvas-background') {
      onSelect?.(null);
    }
  };

  const getPointerPercent = (stage) => {
    const stagePointer = stage.getPointerPosition();
    const pointer = stagePointer && { x: stagePointer.x - imageRect.x, y: stagePointer.y - imageRect.y };
    if (!pointer || pointer.x < 0 || pointer.y < 0 || pointer.x > width || pointer.y > height) return null;
    return [toPercent(pointer.x, width), toPercent(pointer.y, height)];
  };

  const beginPenStroke = (event) => {
    if (activeTool !== 'pen' || imageStatus !== 'loaded') return;
    const point = getPointerPercent(event.target.getStage());
    if (!point) return;
    event.evt?.preventDefault?.();
    isDrawingRef.current = true;
    draftPenPointsRef.current = point;
    setDraftPenPoints(point);
  };

  const continuePenStroke = (event) => {
    if (!isDrawingRef.current || activeTool !== 'pen') return;
    const point = getPointerPercent(event.target.getStage());
    if (!point) return;
    event.evt?.preventDefault?.();
    setDraftPenPoints((current) => {
      if (!current) return point;
      const lastX = current[current.length - 2];
      const lastY = current[current.length - 1];
      const distance = Math.hypot(point[0] - lastX, point[1] - lastY);
      const next = distance < 0.18 ? current : [...current, ...point];
      draftPenPointsRef.current = next;
      return next;
    });
  };

  const finishPenStroke = () => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const completedPoints = draftPenPointsRef.current;
    draftPenPointsRef.current = null;
    setDraftPenPoints(null);
    if (completedPoints?.length >= 4) onCreatePen?.(completedPoints);
  };

  // ---- Box ----
  const handleBoxDragEnd = (annotation, node) => {
    commitPatch(annotation.id, {
      x: clampAnnotationPosition(toPercent(node.x(), width)),
      y: clampAnnotationPosition(toPercent(node.y(), height))
    });
  };

  const handleBoxTransformEnd = (annotation, node) => {
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    const pxWidth = Math.max(MIN_TRANSFORM_PX, node.width() * scaleX);
    const pxHeight = Math.max(MIN_TRANSFORM_PX, node.height() * scaleY);
    node.scaleX(1);
    node.scaleY(1);
    node.width(pxWidth);
    node.height(pxHeight);

    commitPatch(annotation.id, {
      x: clampAnnotationPosition(toPercent(node.x(), width)),
      y: clampAnnotationPosition(toPercent(node.y(), height)),
      width: clampBoxSize(toPercent(pxWidth, width)),
      height: clampBoxSize(toPercent(pxHeight, height)),
      rotation: clampRotation(node.rotation())
    });
  };

  // ---- Text ----
  const handleTextDragEnd = (annotation, node) => {
    commitPatch(annotation.id, {
      x: clampAnnotationPosition(toPercent(node.x(), width)),
      y: clampAnnotationPosition(toPercent(node.y(), height))
    });
  };

  const handleTextTransformEnd = (annotation, node) => {
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    const requestedRatio = (Math.abs(scaleX) + Math.abs(scaleY)) / 2;
    const currentFontSize = annotation.fontSize || 15;
    const currentWidth = annotation.width || 22;
    const currentHeight = annotation.height || 12;
    const minRatio = Math.max(MIN_FONT_SIZE / currentFontSize, 4 / currentWidth, 4 / currentHeight);
    const maxRatio = Math.min(MAX_FONT_SIZE / currentFontSize, 100 / currentWidth, 100 / currentHeight);
    const effectiveRatio = Math.max(minRatio, Math.min(maxRatio, requestedRatio));
    const nextFontSize = currentFontSize * effectiveRatio;
    node.scaleX(1);
    node.scaleY(1);
    commitPatch(annotation.id, {
      x: clampAnnotationPosition(toPercent(node.x(), width)),
      y: clampAnnotationPosition(toPercent(node.y(), height)),
      width: clampBoxSize(currentWidth * effectiveRatio),
      height: clampBoxSize(currentHeight * effectiveRatio),
      fontSize: nextFontSize,
      rotation: clampRotation(node.rotation())
    });
  };

  const beginTextEdit = (annotation, node) => {
    const rect = node.getClientRect({ relativeTo: node.getStage() });
    setEditingText({ id: annotation.id, x: rect.x, y: rect.y, width: Math.max(rect.width, 90), value: annotation.text || '' });
  };

  // setEditingText의 updater 콜백 안에서 commitPatch(상위 컴포넌트의 상태 갱신)를
  // 호출하면 "다른 컴포넌트를 렌더링 중 업데이트" 경고가 발생하므로, 현재 렌더의
  // editingText 클로저 값을 먼저 읽고 커밋한 뒤 별도로 로컬 상태를 정리한다.
  const commitTextEdit = () => {
    if (editingText) {
      commitPatch(editingText.id, { text: sanitizeAnnotationText(editingText.value) || '문구 입력' });
    }
    setEditingText(null);
  };

  const cancelTextEdit = () => setEditingText(null);

  // ---- Arrow ----
  const handleArrowDragEnd = (annotation, node) => {
    const dxPercent = toPercent(node.x(), width);
    const dyPercent = toPercent(node.y(), height);
    node.x(0);
    node.y(0);
    commitPatch(annotation.id, {
      x: clampAnnotationPosition(annotation.x + dxPercent),
      y: clampAnnotationPosition(annotation.y + dyPercent)
    });
  };

  const syncArrowPoints = (annotation, x1, y1, x2, y2) => {
    const arrowNode = arrowNodesRef.current[annotation.id];
    if (arrowNode) {
      arrowNode.points([x1, y1, x2, y2]);
      arrowNode.getLayer()?.batchDraw();
    }
  };

  const handleArrowStartMove = (annotation, node, isFinal) => {
    const endX = toPx(annotation.x + annotation.width, width);
    const endY = toPx(annotation.y + annotation.height, height);
    syncArrowPoints(annotation, node.x(), node.y(), endX, endY);
    if (!isFinal) return;
    const newX = clampAnnotationPosition(toPercent(node.x(), width));
    const newY = clampAnnotationPosition(toPercent(node.y(), height));
    commitPatch(annotation.id, {
      x: newX,
      y: newY,
      width: clampArrowDelta(annotation.x + annotation.width - newX),
      height: clampArrowDelta(annotation.y + annotation.height - newY)
    });
  };

  const handleArrowEndMove = (annotation, node, isFinal) => {
    const startX = toPx(annotation.x, width);
    const startY = toPx(annotation.y, height);
    syncArrowPoints(annotation, startX, startY, node.x(), node.y());
    if (!isFinal) return;
    commitPatch(annotation.id, {
      width: clampArrowDelta(toPercent(node.x(), width) - annotation.x),
      height: clampArrowDelta(toPercent(node.y(), height) - annotation.y)
    });
  };

  const renderBox = (annotation) => {
    const strokeWidth = annotation.strokeWidth || 3;
    const fill = annotation.fillEnabled ? hexToRgba(annotation.color, annotation.fillOpacity ?? 0.12) : 'transparent';

    return (
      <Rect
        key={annotation.id}
        ref={(node) => {
          if (node) shapeNodesRef.current[annotation.id] = node;
          else delete shapeNodesRef.current[annotation.id];
        }}
        x={toPx(annotation.x, width)}
        y={toPx(annotation.y, height)}
        width={toPx(annotation.width, width)}
        height={toPx(annotation.height, height)}
        rotation={annotation.rotation || 0}
        stroke={annotation.color}
        strokeWidth={strokeWidth}
        dash={dashPattern(annotation.dash, strokeWidth)}
        fill={fill}
        cornerRadius={annotation.cornerRadius || 0}
        draggable={activeTool === 'select'}
        listening={activeTool === 'select'}
        onClick={() => onSelect?.(annotation.id)}
        onTap={() => onSelect?.(annotation.id)}
        onDragEnd={(event) => handleBoxDragEnd(annotation, event.target)}
        onTransformEnd={(event) => handleBoxTransformEnd(annotation, event.target)}
      />
    );
  };

  const renderText = (annotation) => (
    <Label
      key={annotation.id}
      ref={(node) => {
        if (node) shapeNodesRef.current[annotation.id] = node;
        else delete shapeNodesRef.current[annotation.id];
      }}
      x={toPx(annotation.x, width)}
      y={toPx(annotation.y, height)}
      rotation={annotation.rotation || 0}
      draggable={activeTool === 'select'}
      listening={activeTool === 'select'}
      onClick={() => onSelect?.(annotation.id)}
      onTap={() => onSelect?.(annotation.id)}
      onDblClick={(event) => beginTextEdit(annotation, event.target.getParent())}
      onDblTap={(event) => beginTextEdit(annotation, event.target.getParent())}
      onDragEnd={(event) => handleTextDragEnd(annotation, event.target)}
      onTransformEnd={(event) => handleTextTransformEnd(annotation, event.target)}
    >
      {annotation.bgEnabled !== false && (
        <Tag fill={annotation.bgColor || '#ffffff'} cornerRadius={999} shadowColor="rgba(23,23,23,0.22)" shadowBlur={6} shadowOpacity={0.5} />
      )}
      <KonvaText
        text={annotation.text || '문구 입력'}
        width={toPx(annotation.width || 22, width)}
        height={toPx(annotation.height || 12, height)}
        fontSize={annotation.fontSize || 15}
        fontStyle={annotation.bold === false ? 'normal' : '700'}
        fill={annotation.color}
        padding={annotation.bgEnabled !== false ? 10 : 4}
        wrap="word"
        verticalAlign="middle"
        align="center"
      />
    </Label>
  );

  const renderArrow = (annotation) => {
    const isSelected = annotation.id === selectedId;
    const strokeWidth = annotation.strokeWidth || 3;
    const x1 = toPx(annotation.x, width);
    const y1 = toPx(annotation.y, height);
    const x2 = toPx(annotation.x + annotation.width, width);
    const y2 = toPx(annotation.y + annotation.height, height);

    return (
      <Fragment key={annotation.id}>
        {isSelected && (
          <Arrow
            points={[x1, y1, x2, y2]}
            stroke={SELECTION_COLOR}
            strokeWidth={strokeWidth + 5}
            opacity={0.14}
            pointerLength={12}
            pointerWidth={12}
            listening={false}
          />
        )}
        <Arrow
          ref={(node) => {
            if (node) arrowNodesRef.current[annotation.id] = node;
            else delete arrowNodesRef.current[annotation.id];
          }}
          points={[x1, y1, x2, y2]}
          stroke={annotation.color}
          fill={annotation.color}
          strokeWidth={strokeWidth}
          dash={dashPattern(annotation.dash, strokeWidth)}
          pointerLength={10 + strokeWidth}
          pointerWidth={10 + strokeWidth}
          hitStrokeWidth={20}
          draggable={activeTool === 'select'}
          listening={activeTool === 'select'}
          onClick={() => onSelect?.(annotation.id)}
          onTap={() => onSelect?.(annotation.id)}
          onDragEnd={(event) => handleArrowDragEnd(annotation, event.target)}
        />
        {isSelected && activeTool === 'select' && (
          <>
            <Circle
              x={x1}
              y={y1}
              radius={7}
              fill="#ffffff"
              stroke={SELECTION_COLOR}
              strokeWidth={2}
              shadowColor="rgba(23,23,23,0.22)"
              shadowBlur={3}
              draggable
              onDragMove={(event) => handleArrowStartMove(annotation, event.target, false)}
              onDragEnd={(event) => handleArrowStartMove(annotation, event.target, true)}
            />
            <Circle
              x={x2}
              y={y2}
              radius={7}
              fill={SELECTION_COLOR}
              stroke="#ffffff"
              strokeWidth={2}
              shadowColor="rgba(23,23,23,0.22)"
              shadowBlur={3}
              draggable
              onDragMove={(event) => handleArrowEndMove(annotation, event.target, false)}
              onDragEnd={(event) => handleArrowEndMove(annotation, event.target, true)}
            />
          </>
        )}
      </Fragment>
    );
  };

  const renderPen = (annotation) => {
    const isSelected = annotation.id === selectedId;
    const points = annotation.points.flatMap((value, index) => [index % 2 === 0 ? toPx(value, width) : toPx(value, height)]);
    const movePen = (node) => {
      const dx = toPercent(node.x(), width);
      const dy = toPercent(node.y(), height);
      node.position({ x: 0, y: 0 });
      commitPatch(annotation.id, {
        points: annotation.points.map((value, index) => clampAnnotationPosition(value + (index % 2 === 0 ? dx : dy)))
      });
    };

    return (
      <Fragment key={annotation.id}>
        {isSelected && (
          <Line
            points={points}
            stroke={SELECTION_COLOR}
            strokeWidth={(annotation.strokeWidth || 3) + 6}
            opacity={0.18}
            lineCap="round"
            lineJoin="round"
            listening={false}
          />
        )}
        <Line
          points={points}
          stroke={annotation.color}
          strokeWidth={annotation.strokeWidth || 3}
          opacity={annotation.opacity ?? 1}
          lineCap="round"
          lineJoin="round"
          tension={0.12}
          hitStrokeWidth={Math.max(16, (annotation.strokeWidth || 3) + 10)}
          draggable={activeTool === 'select'}
          listening={activeTool === 'select'}
          onClick={() => onSelect?.(annotation.id)}
          onTap={() => onSelect?.(annotation.id)}
          onDragEnd={(event) => movePen(event.target)}
        />
      </Fragment>
    );
  };

  return (
    <div ref={wrapRef} className={`image-annotation-canvas-stage ${activeTool === 'pen' && imageStatus === 'loaded' ? 'is-pen-mode' : ''}`}>
      {imageStatus === 'error' && (
        <button
          type="button"
          className="image-annotation-canvas-status"
          onClick={onRequestImageUpload}
          aria-label="이미지를 불러오지 못했습니다. 클릭하여 이미지를 다시 불러오세요. JPG, PNG 지원"
        >
          <svg className="image-annotation-upload-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14.5V19h14v-4.5" />
          </svg>
          <span className="image-annotation-status-title">이미지를 불러오지 못했습니다.</span>
          <span>클릭하여 이미지를 다시 불러오세요</span>
          <span className="image-annotation-status-formats">JPG, PNG 지원</span>
        </button>
      )}
      {containerWidth > 0 && containerHeight > 0 && width > 0 && height > 0 && (
        <Stage
          ref={stageRef}
          width={containerWidth}
          height={containerHeight}
          onPointerDown={(event) => { deselectIfBackground(event); beginPenStroke(event); }}
          onPointerMove={continuePenStroke}
          onPointerUp={finishPenStroke}
          onPointerLeave={finishPenStroke}
        >
          <Layer>
            <Rect name="annotation-canvas-background" x={0} y={0} width={containerWidth} height={containerHeight} fill="#f4f1ec" listening={false} />
            <Group x={imageRect.x} y={imageRect.y} clipX={0} clipY={0} clipWidth={width} clipHeight={height}>
            {image && (
              <KonvaImage
                name="annotation-canvas-background"
                image={image}
                x={0}
                y={0}
                width={width}
                height={height}
                alt={imageAlt}
                listening={false}
              />
            )}
            {list.map((annotation) => {
              if (annotation.type === 'box') return renderBox(annotation);
              if (annotation.type === 'arrow') return renderArrow(annotation);
              if (annotation.type === 'pen') return renderPen(annotation);
              return renderText(annotation);
            })}
            {draftPenPoints && (
              <Line
                points={draftPenPoints.flatMap((value, index) => [index % 2 === 0 ? toPx(value, width) : toPx(value, height)])}
                stroke={penStyle.color}
                strokeWidth={penStyle.strokeWidth}
                opacity={penStyle.opacity}
                lineCap="round"
                lineJoin="round"
                tension={0.12}
                listening={false}
              />
            )}
            <Transformer
              ref={transformerRef}
              rotateEnabled
              rotateAnchorOffset={28}
              resizeEnabled
              keepRatio={selected?.type === 'text'}
              anchorStroke={SELECTION_COLOR}
              anchorFill="#ffffff"
              anchorSize={8}
              anchorCornerRadius={4}
              borderStroke={SELECTION_COLOR}
              borderStrokeWidth={1}
              enabledAnchors={
                selected?.type === 'text'
                  ? ['bottom-right']
                  : ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'top-center', 'bottom-center', 'middle-left', 'middle-right']
              }
              boundBoxFunc={(oldBox, newBox) => {
                if (Math.abs(newBox.width) < MIN_TRANSFORM_PX || Math.abs(newBox.height) < MIN_TRANSFORM_PX) return oldBox;
                if (selected?.type === 'text') {
                  const baseWidth = toPx(selected.width || 22, width);
                  const minRatio = Math.max(MIN_FONT_SIZE / (selected.fontSize || 15), 4 / (selected.width || 22), 4 / (selected.height || 12));
                  const maxRatio = Math.min(MAX_FONT_SIZE / (selected.fontSize || 15), 100 / (selected.width || 22), 100 / (selected.height || 12));
                  const minWidth = baseWidth * minRatio;
                  const maxWidth = baseWidth * maxRatio;
                  if (Math.abs(newBox.width) < minWidth || Math.abs(newBox.width) > maxWidth) return oldBox;
                }
                return newBox;
              }}
            />
            </Group>
          </Layer>
        </Stage>
      )}

      {selected && !editingText && activeTool === 'select' && (
        <FloatingToolbar
          annotation={selected}
          width={width}
          height={height}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onBringForward={onBringForward}
          onSendBackward={onSendBackward}
        />
      )}

      {editingText && (
        <textarea
          className="image-annotation-text-editor"
          style={{ left: editingText.x, top: editingText.y, minWidth: editingText.width }}
          value={editingText.value}
          maxLength={ANNOTATION_TEXT_MAX_LENGTH}
          autoFocus
          onFocus={(event) => event.target.select()}
          onChange={(event) => setEditingText((current) => (current ? { ...current, value: event.target.value } : current))}
          onBlur={commitTextEdit}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              commitTextEdit();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              cancelTextEdit();
            }
          }}
          aria-label="주석 텍스트 편집"
        />
      )}
    </div>
  );
}

export default ImageAnnotationCanvas;
