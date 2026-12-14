import { useState } from 'react';
import CloseButton from './CloseButton.jsx';
import ImageUploadField from './ImageUploadField.jsx';
import { REFERENCE_PURPOSE_OPTIONS } from '../utils/referencePurpose.js';
import { PRINT_STATUS_OPTIONS, normalizePrintStatus } from '../utils/printStatus.js';
import {
  ADDITIONAL_COPY_MAX_ITEMS,
  ADDITIONAL_COPY_ROLES,
  ADDITIONAL_COPY_TEXT_MAX_LENGTH,
  createAdditionalCopyItem
} from '../utils/additionalCopyItems.js';

const LIST_FIELDS = [
  'targets'
];

const fieldLabels = {
  client: '병원명',
  title: '제목',
  intro: '표지 소개 문구',
  requestDate: '요청일',
  medicalAdReviewStatus: '의료광고 검수',
  requiredFacts: '필수 요청사항',
  prohibitedPhrases: '금지 요소',
  meetingNotes: '기타 요청사항',
  targets: '타깃',
  copyIntent: '카피 기획 의도',
  designIntent: '디자인 기획 의도',
  imageUrl: '이미지 파일',
  referencePurpose: '레퍼런스 활용 목적',
  keyCopy: '핵심 카피',
  target: '주 타깃',
  backgroundColor: '배경 컬러',
  designCore: '카피 방향',
  biCompliant: 'BI 준수',
  projectType: '제작물 유형',
  medium: '활용 매체',
  size: '사이즈',
  usageDate: '실제 사용일',
  printStatus: '출력 여부',
  fileFormat: '파일 형식'
};

const getFieldGroups = (selection, selectedItem) => {
  if (!selection || !selectedItem) return [];

  if (selection.type === 'project') {
    return [
      { title: 'CONTENT', fields: ['client', 'title', 'intro'] },
      { title: 'PRODUCTION', fields: ['projectType', 'size', 'requestDate', 'usageDate', 'medicalAdReviewStatus', 'printStatus', 'medium'] }
    ];
  }

  if (selection.type === 'concept') {
    return [
      { title: 'CONTENT', fields: ['targets', 'copyIntent', 'designIntent'] },
      { title: 'ASSET', fields: ['imageUrl'] }
    ];
  }

  if (selection.type === 'summaryRow') {
    return [{ title: 'CONTENT', fields: ['keyCopy', 'target', 'backgroundColor', 'designCore', 'biCompliant'] }];
  }

  if (selection.type === 'requestSummary') {
    return [
      { title: 'REQUEST', fields: ['requiredFacts', 'prohibitedPhrases'] },
      { title: '출력 / 활용', fields: ['printStatus', 'medium', 'usageDate'] },
      { title: 'PRODUCTION', fields: ['medicalAdReviewStatus', 'meetingNotes', 'fileFormat'] }
    ];
  }

  return [];
};

const getPanelTitle = (selection) => {
  if (!selection) return '선택 영역 편집';
  if (selection.type === 'project') return '표지 영역 편집';
  if (selection.type === 'concept') return '콘셉트 편집';
  if (selection.type === 'summaryRow') return '4종 시안 요약 편집';
  if (selection.type === 'requestSummary') return '제작 전달 사항 편집';
  return '선택 영역 편집';
};

// A textarea plus a single "B" toggle button for the three hierarchy fields.
function BoldableField({ label, value, bold, rows = 3, onChange, onBoldToggle }) {
  const isBold = bold ?? false;

  return (
    <div className="copy-bold-field">
      <div className="copy-bold-field-header">
        <span>{label}</span>
        <button
          type="button"
          className={`bold-toggle-button ${isBold ? 'active' : ''}`}
          aria-pressed={isBold}
          title={isBold ? '굵게 해제' : '굵게 표시'}
          onClick={onBoldToggle}
        >
          B
        </button>
      </div>
      <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function EditPanel({
  selection,
  selectedItem,
  onEdit,
  isOpen,
  onClose,
  hideTargets = false,
  hideReferencePurpose = false
}) {
  const fieldGroups = getFieldGroups(selection, selectedItem);
  const [listDrafts, setListDrafts] = useState({});
  const itemKey = selection ? `${selection.type}:${selection.id ?? 'project'}` : '';

  const getListDraft = (field, arrayValue) => {
    const draftKey = `${itemKey}:${field}`;
    return listDrafts[draftKey] !== undefined ? listDrafts[draftKey] : arrayValue.join('\n');
  };

  const handleListChange = (field, rawValue) => {
    const draftKey = `${itemKey}:${field}`;
    setListDrafts((current) => ({ ...current, [draftKey]: rawValue }));
    onEdit(field, rawValue);
  };

  const handleListBlur = (field) => {
    const draftKey = `${itemKey}:${field}`;
    setListDrafts((current) => {
      const next = { ...current };
      delete next[draftKey];
      return next;
    });
  };

  if (!isOpen) return null;

  const isConcept = selection?.type === 'concept';

  const renderField = (field) => {
    const fieldValue =
      field === 'title' && selectedItem.client && selectedItem.title?.startsWith(selectedItem.client)
        ? selectedItem.title.slice(selectedItem.client.length).trim()
        : selectedItem[field];
    const value = Array.isArray(fieldValue) ? fieldValue.join(', ') : fieldValue || '';

    if (field === 'imageUrl') {
      return (
        <ImageUploadField
          key={field}
          label={fieldLabels[field]}
          value={selectedItem.imageUrl}
          fileName={selectedItem.imageFileName}
          onChange={(nextValue) => onEdit('imageUrl', nextValue)}
          onFileNameChange={(name) => onEdit('imageFileName', name)}
          removeLabel="이미지 제거"
          previewAlt={selectedItem.imageAlt || '콘셉트 이미지 미리보기'}
        />
      );
    }

    if (field === 'biCompliant') {
      return (
        <label className="checkbox-field" key={field}>
          <input
            type="checkbox"
            checked={Boolean(selectedItem.biCompliant)}
            onChange={(event) => onEdit('biCompliant', event.target.checked)}
          />
          {fieldLabels[field]}
        </label>
      );
    }

    if (field === 'referencePurpose') {
      return (
        <label key={field}>
          {fieldLabels[field]}
          <div className="select-field">
            <select value={value} onChange={(event) => onEdit(field, event.target.value)}>
              <option value="">미지정</option>
              {REFERENCE_PURPOSE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </label>
      );
    }

    if (field === 'printStatus') {
      return (
        <label key={field}>
          {fieldLabels[field]}
          <div className="select-field">
            <select value={normalizePrintStatus(value)} onChange={(event) => onEdit(field, event.target.value)}>
              {PRINT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
        </label>
      );
    }

    if (LIST_FIELDS.includes(field)) {
      const draftValue = getListDraft(field, selectedItem[field] || []);
      const previewTags = draftValue
        .split(/[\n,]/)
        .map((tag) => tag.trim())
        .filter(Boolean);
      return (
        <div className="tag-edit-field" key={field}>
          <label>
            {fieldLabels[field]}
            <textarea
              className="tag-edit-textarea"
              rows="4"
              value={draftValue}
              onChange={(event) => handleListChange(field, event.target.value)}
              onBlur={() => handleListBlur(field)}
              placeholder="쉼표 또는 줄바꿈으로 구분해 입력하세요"
            />
          </label>
          {previewTags.length > 0 && (
            <div className="tag-edit-preview" aria-label="태그 미리보기">
              {previewTags.map((tag, tagIndex) => (
                <span key={`${field}-${tagIndex}`}>{tag}</span>
              ))}
            </div>
          )}
        </div>
      );
    }

    const isMultiline = [
      'intro',
      'keyCopy',
      'target',
      'backgroundColor',
      'designCore',
      'requiredFacts',
      'prohibitedPhrases',
      'meetingNotes'
    ].includes(field);

    return (
      <label key={field}>
        {fieldLabels[field]}
        {isMultiline ? (
          <textarea rows="4" value={value} onChange={(event) => onEdit(field, event.target.value)} />
        ) : (
          <input type="text" value={value} onChange={(event) => onEdit(field, event.target.value)} />
        )}
      </label>
    );
  };

  const additionalCopyItems = Array.isArray(selectedItem?.additionalCopyItems)
    ? selectedItem.additionalCopyItems
    : [];
  const patchAdditionalCopyItem = (id, patch) => onEdit(
    'additionalCopyItems',
    additionalCopyItems.map((item) => item.id === id ? { ...item, ...patch } : item)
  );
  const addAdditionalCopyItem = () => {
    if (additionalCopyItems.length >= ADDITIONAL_COPY_MAX_ITEMS) return;
    onEdit('additionalCopyItems', [...additionalCopyItems, createAdditionalCopyItem()]);
  };
  const removeAdditionalCopyItem = (id) => onEdit(
    'additionalCopyItems',
    additionalCopyItems.filter((item) => item.id !== id)
  );

  return (
    <aside className="edit-panel" aria-label="선택 영역 편집">
      <div className="edit-panel-header">
        <div>
          <p className="eyebrow">Edit</p>
          <h2>{getPanelTitle(selection)}</h2>
          <p className="edit-panel-note">수정 사항은 미리보기에 바로 반영됩니다.</p>
        </div>
        <CloseButton label="닫기" onClick={onClose} />
      </div>

      {!selection || !selectedItem ? (
        <p className="panel-empty">미리보기에서 편집할 영역을 선택하세요.</p>
      ) : (
        <div className="edit-fields">
          {isConcept ? (
            <>
              <div className="edit-group">
                <p className="edit-group-title">CONTENT</p>
                {!hideTargets && renderField('targets')}
                <div className="edit-group">
                  <p className="edit-group-title">문구 위계</p>
                  <BoldableField
                    label="메인 문구"
                    value={selectedItem.copyHierarchyMain || ''}
                    bold={selectedItem.copyHierarchyMainBold}
                    rows={2}
                    onChange={(value) => onEdit('copyHierarchyMain', value)}
                    onBoldToggle={() => onEdit('copyHierarchyMainBold', !(selectedItem.copyHierarchyMainBold ?? true))}
                  />
                  <BoldableField
                    label="서브 문구 1"
                    value={selectedItem.copyHierarchySub1 || ''}
                    bold={selectedItem.copyHierarchySub1Bold}
                    rows={2}
                    onChange={(value) => onEdit('copyHierarchySub1', value)}
                    onBoldToggle={() => onEdit('copyHierarchySub1Bold', !(selectedItem.copyHierarchySub1Bold ?? false))}
                  />
                  <BoldableField
                    label="서브 문구 2"
                    value={selectedItem.copyHierarchySub2 || ''}
                    bold={selectedItem.copyHierarchySub2Bold}
                    rows={2}
                    onChange={(value) => onEdit('copyHierarchySub2', value)}
                    onBoldToggle={() => onEdit('copyHierarchySub2Bold', !(selectedItem.copyHierarchySub2Bold ?? false))}
                  />
                </div>
                {renderField('copyIntent')}
                {renderField('designIntent')}
                <section className="edit-additional-copy-section">
                  <div className="edit-additional-copy-heading">
                    <p className="edit-group-title">추가 반영 내용</p>
                    <p className="edit-panel-note">역할과 문구는 현재 선택한 컨셉에만 반영됩니다.</p>
                  </div>
                  <div className="edit-additional-copy-list">
                    {additionalCopyItems.map((item) => (
                      <div className="edit-additional-copy-row" key={item.id}>
                        <select
                          value={item.role || '정보'}
                          onChange={(event) => patchAdditionalCopyItem(item.id, { role: event.target.value })}
                          aria-label="추가 반영 내용 역할"
                        >
                          {ADDITIONAL_COPY_ROLES.map((role) => <option key={role} value={role}>{role}</option>)}
                        </select>
                        <textarea
                          rows="2"
                          maxLength={ADDITIONAL_COPY_TEXT_MAX_LENGTH}
                          value={item.text || ''}
                          onChange={(event) => patchAdditionalCopyItem(item.id, { text: event.target.value })}
                          placeholder="추가로 반영할 문구를 입력해 주세요."
                        />
                        <button type="button" onClick={() => removeAdditionalCopyItem(item.id)} aria-label="추가 반영 내용 삭제">삭제</button>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="secondary-button edit-additional-copy-add"
                    onClick={addAdditionalCopyItem}
                    disabled={additionalCopyItems.length >= ADDITIONAL_COPY_MAX_ITEMS}
                  >
                    + 추가 내용
                  </button>
                </section>
              </div>
              <div className="edit-group">
                <p className="edit-group-title">ASSET</p>
                {renderField('imageUrl')}
                {!hideReferencePurpose && renderField('referencePurpose')}
              </div>
            </>
          ) : (
            <>
              {selection.type === 'summaryRow' && (
                <p className="edit-panel-note">시안 요약표 전용 편집이며 컨셉 상세 문구와 별도로 관리됩니다.</p>
              )}
              {fieldGroups.map((groupDef) => (
                <div className="edit-group" key={groupDef.title}>
                  <p className="edit-group-title">{groupDef.title}</p>
                  {groupDef.fields.map((field) => renderField(field))}
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </aside>
  );
}

export default EditPanel;
