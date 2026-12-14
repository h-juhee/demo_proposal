import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import CloseButton from './CloseButton.jsx';
import ImageAnnotationCanvas from './ImageAnnotationCanvas.jsx';
import {
  ANNOTATION_COLOR_PRESETS,
  ANNOTATION_TEXT_MAX_LENGTH,
  DEFAULT_PEN_COLOR,
  MAX_CORNER_RADIUS,
  MAX_FONT_SIZE,
  MAX_STROKE_WIDTH,
  MIN_CORNER_RADIUS,
  MIN_FONT_SIZE,
  MIN_STROKE_WIDTH,
  TEXT_BG_COLOR_PRESETS,
  clampAnnotationPosition,
  clampCornerRadius,
  clampFontSize,
  clampOpacity,
  clampPenOpacity,
  clampStrokeWidth,
  createAnnotationId,
  createDefaultAnnotation,
  resizeTextAnnotationForFont,
  sanitizeAnnotationText
} from '../utils/imageAnnotations.js';

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

const TYPE_LABEL = { box: '박스', arrow: '화살표', text: '텍스트', pen: '펜 선' };
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

function ColorField({ label, value, onChange, presets = ANNOTATION_COLOR_PRESETS }) {
  const safeValue = /^#[0-9a-fA-F]{6}$/.test(value || '') ? value : '#000000';
  return (
    <div className="annot-field">
      <span className="annot-field-label">{label}</span>
      <div className="annot-color-row">
        {presets.map((preset) => (
          <button
            key={preset}
            type="button"
            className={`annot-color-swatch ${value?.toLowerCase() === preset.toLowerCase() ? 'is-active' : ''}`}
            style={{ backgroundColor: preset }}
            aria-label={`색상 ${preset}`}
            onClick={() => onChange(preset)}
          />
        ))}
        <input
          type="color"
          className="annot-color-custom"
          value={safeValue}
          onChange={(event) => onChange(event.target.value)}
          aria-label="사용자 지정 색상"
        />
      </div>
    </div>
  );
}

function RangeField({ label, value, min, max, step = 1, unit = '', onChange }) {
  return (
    <div className="annot-field">
      <span className="annot-field-label">
        {label} <span className="annot-field-value">{value}{unit}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

function FontSizeField({ value, onChange }) {
  const [draft, setDraft] = useState(String(value ?? 15));

  useEffect(() => {
    setDraft(String(value ?? 15));
  }, [value]);

  const apply = (candidate = draft) => {
    const parsed = Number(candidate);
    const next = clampFontSize(Number.isFinite(parsed) ? Math.round(parsed) : value);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  const step = (event, direction) => {
    const amount = event.shiftKey ? 5 : 1;
    apply(clampFontSize((Number(value) || 15) + direction * amount));
  };

  return (
    <div className="annot-field">
      <span className="annot-field-label">글자 크기</span>
      <div className="annot-number-stepper">
        <button type="button" onClick={(event) => step(event, -1)} aria-label="글자 크기 줄이기">−</button>
        <input
          type="number"
          min={MIN_FONT_SIZE}
          max={MAX_FONT_SIZE}
          step="1"
          inputMode="numeric"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={() => apply()}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              event.currentTarget.blur();
            } else if (event.key === 'Escape') {
              event.preventDefault();
              setDraft(String(value ?? 15));
            }
          }}
          aria-label="글자 크기"
        />
        <span className="annot-number-unit">px</span>
        <button type="button" onClick={(event) => step(event, 1)} aria-label="글자 크기 키우기">+</button>
      </div>
    </div>
  );
}

function ToggleField({ label, value, onLabel = '켜짐', offLabel = '꺼짐', onChange }) {
  return (
    <div className="annot-field annot-field-inline">
      <span className="annot-field-label">{label}</span>
      <div className="annot-toggle-pair">
        <button type="button" className={value ? 'is-active' : ''} onClick={() => onChange(true)}>
          {onLabel}
        </button>
        <button type="button" className={!value ? 'is-active' : ''} onClick={() => onChange(false)}>
          {offLabel}
        </button>
      </div>
    </div>
  );
}

function BoxFields({ annotation, patch }) {
  return (
    <>
      <ColorField label="테두리 색상" value={annotation.color} onChange={(color) => patch({ color })} />
      <RangeField
        label="테두리 두께"
        value={annotation.strokeWidth}
        min={MIN_STROKE_WIDTH}
        max={MAX_STROKE_WIDTH}
        unit="px"
        onChange={(strokeWidth) => patch({ strokeWidth: clampStrokeWidth(strokeWidth) })}
      />
      <ToggleField
        label="선 스타일"
        value={!annotation.dash}
        onLabel="실선"
        offLabel="점선"
        onChange={(isSolid) => patch({ dash: !isSolid })}
      />
      <ToggleField
        label="배경 채우기"
        value={Boolean(annotation.fillEnabled)}
        onLabel="채움"
        offLabel="투명"
        onChange={(fillEnabled) => patch({ fillEnabled })}
      />
      {annotation.fillEnabled && (
        <RangeField
          label="배경 투명도"
          value={Math.round((annotation.fillOpacity ?? 0.12) * 100)}
          min={0}
          max={80}
          unit="%"
          onChange={(value) => patch({ fillOpacity: clampOpacity(value / 100) })}
        />
      )}
      <RangeField
        label="모서리 둥글기"
        value={annotation.cornerRadius || 0}
        min={MIN_CORNER_RADIUS}
        max={MAX_CORNER_RADIUS}
        unit="px"
        onChange={(cornerRadius) => patch({ cornerRadius: clampCornerRadius(cornerRadius) })}
      />
    </>
  );
}

function ArrowFields({ annotation, patch }) {
  return (
    <>
      <ColorField label="선 색상" value={annotation.color} onChange={(color) => patch({ color })} />
      <RangeField
        label="선 두께"
        value={annotation.strokeWidth}
        min={MIN_STROKE_WIDTH}
        max={MAX_STROKE_WIDTH}
        unit="px"
        onChange={(strokeWidth) => patch({ strokeWidth: clampStrokeWidth(strokeWidth) })}
      />
      <ToggleField
        label="선 스타일"
        value={!annotation.dash}
        onLabel="실선"
        offLabel="점선"
        onChange={(isSolid) => patch({ dash: !isSolid })}
      />
      <p className="annot-field-hint">캔버스에서 파란 원형 핸들을 드래그하면 화살표의 방향과 길이를 바꿀 수 있어요.</p>
    </>
  );
}

function TextFields({ annotation, patch }) {
  return (
    <>
      <div className="annot-field">
        <span className="annot-field-label">텍스트 내용</span>
        <input
          type="text"
          className="annot-text-input"
          value={annotation.text || ''}
          maxLength={ANNOTATION_TEXT_MAX_LENGTH}
          onChange={(event) => patch({ text: sanitizeAnnotationText(event.target.value) })}
        />
      </div>
      <ColorField label="글자 색상" value={annotation.color} onChange={(color) => patch({ color })} />
      <FontSizeField
        value={annotation.fontSize}
        onChange={(fontSize) => patch(resizeTextAnnotationForFont(annotation, fontSize))}
      />
      <ToggleField label="굵게" value={annotation.bold !== false} onLabel="굵게" offLabel="보통" onChange={(bold) => patch({ bold })} />
      <ToggleField
        label="배경 라벨"
        value={annotation.bgEnabled !== false}
        onLabel="표시"
        offLabel="숨김"
        onChange={(bgEnabled) => patch({ bgEnabled })}
      />
      {annotation.bgEnabled !== false && (
        <ColorField
          label="배경색"
          value={annotation.bgColor || '#FFFFFF'}
          presets={TEXT_BG_COLOR_PRESETS}
          onChange={(bgColor) => patch({ bgColor })}
        />
      )}
    </>
  );
}

function PenFields({ annotation, patch }) {
  return (
    <>
      <ColorField label="선 색상" value={annotation.color} onChange={(color) => patch({ color })} />
      <RangeField
        label="선 두께"
        value={annotation.strokeWidth}
        min={MIN_STROKE_WIDTH}
        max={MAX_STROKE_WIDTH}
        unit="px"
        onChange={(strokeWidth) => patch({ strokeWidth: clampStrokeWidth(strokeWidth) })}
      />
      <RangeField
        label="불투명도"
        value={Math.round((annotation.opacity ?? 1) * 100)}
        min={10}
        max={100}
        unit="%"
        onChange={(value) => patch({ opacity: clampPenOpacity(value / 100) })}
      />
      <p className="annot-field-hint">지우개는 펜 선을 선택한 뒤 Delete 키나 아래 삭제 버튼을 사용하세요.</p>
    </>
  );
}

function AnnotationPropertyPanel({ selected, activeTool, penStyle, onPenStyleChange, onPatch, onDuplicate, onDelete, onBringForward, onSendBackward, onResetRotation }) {
  if (!selected) {
    if (activeTool === 'pen') {
      return (
        <aside className="image-annotation-property-panel">
          <div className="annot-panel-header">
            <span className="annot-panel-type">펜 설정</span>
            <span className="annot-panel-hint">그리기 모드</span>
          </div>
          <div className="annot-panel-body">
            <PenFields annotation={penStyle} patch={(fields) => onPenStyleChange((current) => ({ ...current, ...fields }))} />
          </div>
        </aside>
      );
    }
    return (
      <aside className="image-annotation-property-panel is-empty">
        <p className="annot-empty-hint">주석을 선택하면 색상/두께/텍스트를 수정할 수 있어요.</p>
      </aside>
    );
  }

  const patch = (fields) => onPatch(selected.id, fields);

  return (
    <aside className="image-annotation-property-panel">
      <div className="annot-panel-header">
        <span className="annot-panel-type">{TYPE_LABEL[selected.type]}</span>
        <span className="annot-panel-hint">선택됨</span>
      </div>

      <div className="annot-panel-body">
        {selected.type === 'box' && <BoxFields annotation={selected} patch={patch} />}
        {selected.type === 'arrow' && <ArrowFields annotation={selected} patch={patch} />}
        {selected.type === 'text' && <TextFields annotation={selected} patch={patch} />}
        {selected.type === 'pen' && <PenFields annotation={selected} patch={patch} />}
      </div>

      <div className="annot-common-actions">
        <button type="button" onClick={() => onDuplicate(selected.id)}>
          복제
        </button>
        <button type="button" onClick={() => onBringForward(selected.id)}>
          앞으로
        </button>
        <button type="button" onClick={() => onSendBackward(selected.id)}>
          뒤로
        </button>
        {selected.type !== 'arrow' && (
          <button type="button" disabled={!selected.rotation} onClick={() => onResetRotation(selected.id)}>
            회전 초기화
          </button>
        )}
        <button type="button" className="is-danger" onClick={() => onDelete(selected.id)}>
          삭제
        </button>
      </div>
    </aside>
  );
}

// 이 모달은 항상 document.body에 portal로 렌더링된다 — CONCEPT 카드(.proposal-document)
// 트리 안에 그대로 두면 HTML 내보내기가 미리보기 DOM을 그대로 복제할 때 편집 도구
// 자체(툴바/삭제 버튼 등)까지 함께 내보내질 수 있기 때문이다. 저장된 주석 자체는
// ImageAnnotationOverlay(editable=false)를 통해 카드 안에서 별도로 렌더링된다.
//
// 내부 편집 캔버스는 ImageAnnotationCanvas(React Konva)가 담당한다 — 이 모달은
// 헤더/툴바/속성 패널/저장 흐름(=annotations 배열을 onChange로 즉시 커밋하는 기존
// 방식)만 담당하고, 선택/드래그/리사이즈/회전 같은 실제 조작감은 캔버스 컴포넌트에
// 맡긴다.
function ImageAnnotationEditorModal({
  imageUrl,
  imageAlt,
  annotations,
  conceptAspectRatio,
  onChange,
  onImageChange,
  onClose
}) {
  const [selectedId, setSelectedId] = useState(null);
  const [uploadError, setUploadError] = useState('');
  const [activeTool, setActiveTool] = useState('select');
  const [penStyle, setPenStyle] = useState({ color: DEFAULT_PEN_COLOR, strokeWidth: 3, opacity: 1 });
  const [historyState, setHistoryState] = useState({ past: [], future: [] });
  const [annotationViewport, setAnnotationViewport] = useState({ width: 0, height: 0 });
  const [imageAspectRatio, setImageAspectRatio] = useState(() => {
    const [width, height] = String(conceptAspectRatio || '16 / 9').split('/').map(Number);
    return width > 0 && height > 0 ? width / height : 16 / 9;
  });
  // Stage export(이미지로 내보내기) 기능을 나중에 붙일 때 바로 쓸 수 있도록
  // 준비만 해 둔 참조다 — 지금 저장 흐름은 annotations 벡터 배열을 그대로
  // 커밋하므로 이 ref를 사용하지 않아도 기존 저장/HTML 내보내기는 그대로 동작한다.
  const stageRef = useRef(null);
  const imageFileInputRef = useRef(null);
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const previousFocusRef = useRef(null);

  const list = annotations || [];
  const selected = list.find((item) => item.id === selectedId) || null;

  const commit = (next, recordHistory = true) => {
    if (recordHistory) {
      setHistoryState((history) => ({ past: [...history.past, list], future: [] }));
    }
    onChange?.(next);
  };

  const undo = () => {
    if (!historyState.past.length) return;
    const previous = historyState.past[historyState.past.length - 1];
    setHistoryState({ past: historyState.past.slice(0, -1), future: [list, ...historyState.future] });
    onChange?.(previous);
    setSelectedId(null);
  };

  const redo = () => {
    if (!historyState.future.length) return;
    const next = historyState.future[0];
    setHistoryState({ past: [...historyState.past, list], future: historyState.future.slice(1) });
    onChange?.(next);
    setSelectedId(null);
  };

  const handleImageFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('PNG, JPEG, WEBP 이미지만 업로드할 수 있습니다.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setUploadError('');
      onImageChange?.(String(reader.result || ''), file.name);
    };
    reader.onerror = () => setUploadError('이미지 파일을 불러오지 못했습니다.');
    reader.readAsDataURL(file);
  };

  const openImageFilePicker = () => imageFileInputRef.current?.click();

  const addAnnotation = (type) => {
    const next = { ...createDefaultAnnotation(type, list.length), referenceWidth: annotationViewport.width, referenceHeight: annotationViewport.height };
    commit([...list, next]);
    setSelectedId(next.id);
    setActiveTool('select');
  };

  const addPenStroke = (points) => {
    const next = { ...createDefaultAnnotation('pen'), ...penStyle, points };
    commit([...list, next]);
    setSelectedId(next.id);
  };

  const updateAnnotation = (id, patch) => commit(list.map((item) => (item.id === id ? {
    ...item,
    ...patch,
    referenceWidth: annotationViewport.width || item.referenceWidth,
    referenceHeight: annotationViewport.height || item.referenceHeight
  } : item)));

  const deleteAnnotation = (id) => {
    commit(list.filter((item) => item.id !== id));
    setSelectedId((current) => (current === id ? null : current));
  };

  const duplicateAnnotation = (id) => {
    const source = list.find((item) => item.id === id);
    if (!source) return;
    const clone = {
      ...source,
      id: createAnnotationId(),
      ...(source.type === 'pen'
        ? { points: source.points.map((value, pointIndex) => clampAnnotationPosition(value + (pointIndex % 2 === 0 ? 4 : 4))) }
        : { x: clampAnnotationPosition(source.x + 4), y: clampAnnotationPosition(source.y + 4) })
    };
    const index = list.findIndex((item) => item.id === id);
    commit([...list.slice(0, index + 1), clone, ...list.slice(index + 1)]);
    setSelectedId(clone.id);
  };

  const bringForward = (id) => {
    const index = list.findIndex((item) => item.id === id);
    if (index === -1 || index === list.length - 1) return;
    const next = [...list];
    [next[index], next[index + 1]] = [next[index + 1], next[index]];
    commit(next);
  };

  const sendBackward = (id) => {
    const index = list.findIndex((item) => item.id === id);
    if (index <= 0) return;
    const next = [...list];
    [next[index], next[index - 1]] = [next[index - 1], next[index]];
    commit(next);
  };

  const resetRotation = (id) => updateAnnotation(id, { rotation: 0 });

  const resetAll = () => {
    commit([]);
    setSelectedId(null);
  };

  useEffect(() => {
    previousFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    const trapFocus = (event) => {
      if (event.key !== 'Tab') return;
      const focusable = Array.from(dialogRef.current?.querySelectorAll(FOCUSABLE_SELECTOR) || [])
        .filter((element) => element.offsetParent !== null);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', trapFocus);
    return () => {
      window.removeEventListener('keydown', trapFocus);
      document.body.style.overflow = previousOverflow;
      previousFocusRef.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const isEditableTarget =
        event.target instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName) || event.target.isContentEditable);

      if (event.key === 'Escape') {
        if (isEditableTarget) return; // 텍스트 편집 중 Escape는 캔버스 쪽에서 편집 취소로 처리한다.
        if (selectedId) {
          setSelectedId(null);
        } else {
          onClose?.();
        }
        return;
      }

      if (!isEditableTarget && selectedId && (event.key === 'Delete' || event.key === 'Backspace')) {
        event.preventDefault();
        deleteAnnotation(selectedId);
        return;
      }

      const isModKey = event.metaKey || event.ctrlKey;
      if (!isEditableTarget && isModKey && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }

      if (!isEditableTarget && isModKey && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
        return;
      }

      if (!isEditableTarget && isModKey && event.key.toLowerCase() === 'd' && selectedId) {
        event.preventDefault();
        duplicateAnnotation(selectedId);
        return;
      }

      if (!isEditableTarget && !isModKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        setActiveTool('pen');
        setSelectedId(null);
      } else if (!isEditableTarget && !isModKey && event.key.toLowerCase() === 'v') {
        event.preventDefault();
        setActiveTool('select');
      }

    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose, selectedId, list, historyState]);

  return createPortal(
    <div
      className="image-annotation-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="image-annotation-modal-title"
      ref={dialogRef}
      tabIndex={-1}
    >
      <div className="image-annotation-modal">
        <div className="image-annotation-modal-header">
          <div>
            <p className="eyebrow">Annotate</p>
            <h2 id="image-annotation-modal-title">이미지 주석 편집</h2>
            <p className="edit-panel-note">
              오브젝트를 선택해 이동하거나 크기·스타일을 조정할 수 있어요. <br />Delete로 삭제, Ctrl/Cmd+D로 복제할 수 있습니다.
            </p>
          </div>
          <CloseButton ref={closeButtonRef} label="닫기" onClick={onClose} />
        </div>

        <div className="image-annotation-modal-toolbar">
          <label className="image-annotation-file-button">
            {imageUrl ? '이미지 교체' : '이미지 추가'}
            <input
              ref={imageFileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleImageFileChange}
            />
          </label>
          <div className="image-annotation-tool-group" role="group" aria-label="캔버스 도구">
            <button
              type="button"
              className={activeTool === 'select' ? 'is-active' : ''}
              aria-pressed={activeTool === 'select'}
              onClick={() => setActiveTool('select')}
              title="선택 모드 (V)"
            >
              선택
            </button>
            <button
              type="button"
              className={activeTool === 'pen' ? 'is-active' : ''}
              aria-pressed={activeTool === 'pen'}
              onClick={() => { setActiveTool('pen'); setSelectedId(null); }}
              title="펜 모드 (P)"
            >
              펜
            </button>
          </div>
          <button
            type="button"
            className={selected?.type === 'arrow' ? 'is-active' : ''}
            aria-pressed={selected?.type === 'arrow'}
            onClick={() => addAnnotation('arrow')}
          >
            화살표 추가
          </button>
          <button
            type="button"
            className={selected?.type === 'box' ? 'is-active' : ''}
            aria-pressed={selected?.type === 'box'}
            onClick={() => addAnnotation('box')}
          >
            박스 추가
          </button>
          <button
            type="button"
            className={selected?.type === 'text' ? 'is-active' : ''}
            aria-pressed={selected?.type === 'text'}
            onClick={() => addAnnotation('text')}
          >
            텍스트 추가
          </button>
          <button type="button" onClick={undo} disabled={!historyState.past.length} title="실행취소 (Ctrl/Cmd+Z)">
            실행취소
          </button>
          <button type="button" onClick={redo} disabled={!historyState.future.length} title="다시실행 (Ctrl/Cmd+Shift+Z 또는 Ctrl/Cmd+Y)">
            다시실행
          </button>
          <button
            type="button"
            className="secondary-button image-annotation-reset-button"
            onClick={resetAll}
            disabled={!list.length}
          >
            전체 주석 초기화
          </button>
          {uploadError && <p className="image-annotation-upload-error" role="alert">{uploadError}</p>}
        </div>

        <div className="image-annotation-modal-body">
          <div className="image-annotation-board">
            <div
              className="image-annotation-canvas"
              style={{
                aspectRatio: imageAspectRatio,
                width: imageAspectRatio <= 1
                  ? `min(100%, calc(60vh * ${imageAspectRatio}))`
                  : 'min(100%, 640px)'
              }}
            >
              <ImageAnnotationCanvas
                imageUrl={imageUrl}
                imageAlt={imageAlt || '콘셉트 이미지'}
                annotations={list}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onUpdateAnnotation={updateAnnotation}
                onDuplicate={duplicateAnnotation}
                onDelete={deleteAnnotation}
                onBringForward={bringForward}
                onSendBackward={sendBackward}
                activeTool={activeTool}
                penStyle={penStyle}
                onCreatePen={addPenStroke}
                onRequestImageUpload={openImageFilePicker}
                onViewportChange={setAnnotationViewport}
                onImageAspectRatioChange={setImageAspectRatio}
                stageRef={stageRef}
              />
            </div>
          </div>

          <AnnotationPropertyPanel
            selected={selected}
            activeTool={activeTool}
            penStyle={penStyle}
            onPenStyleChange={setPenStyle}
            onPatch={updateAnnotation}
            onDuplicate={duplicateAnnotation}
            onDelete={deleteAnnotation}
            onBringForward={bringForward}
            onSendBackward={sendBackward}
            onResetRotation={resetRotation}
          />
        </div>
      </div>
    </div>,
    document.body
  );
}

export default ImageAnnotationEditorModal;
