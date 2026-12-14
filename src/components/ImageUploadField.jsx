import { useEffect, useState } from 'react';
import { getAssetUrlKind, isDirectImageUrl } from '../utils/assetLinks.js';

// SVG는 별도 살균(sanitize) 없이 그대로 <img>에 렌더링되므로 업로드를 허용하지
// 않는다 — accept 속성은 OS 파일 선택기의 힌트일 뿐 강제되지 않으므로 file.type도
// 함께 검사한다.
const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const UNSUPPORTED_TYPE_MESSAGE = 'PNG, JPEG, WEBP 이미지만 업로드할 수 있습니다.';

function ImageUploadField({
  label,
  value,
  onChange,
  fileName,
  onFileNameChange,
  removeLabel = '이미지 제거',
  previewAlt = '이미지 미리보기',
  fallbackCaption = '첨부 이미지'
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const [unsupportedType, setUnsupportedType] = useState(false);
  const urlKind = getAssetUrlKind(value);
  const canPreview = isDirectImageUrl(value) && !previewFailed;

  useEffect(() => {
    setPreviewFailed(false);
  }, [value]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      setUnsupportedType(true);
      return;
    }
    setUnsupportedType(false);

    const reader = new FileReader();
    reader.onload = () => {
      onChange(String(reader.result || ''));
      onFileNameChange?.(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleRemove = () => {
    onChange('');
    onFileNameChange?.('');
  };

  return (
    <div className="logo-upload-field">
      <label>
        {label}
      </label>
      <div className="logo-upload-row">
        <label className="file-button">
          파일 불러오기
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileChange} />
        </label>
        <button type="button" onClick={handleRemove} disabled={!value}>
          {removeLabel}
        </button>
      </div>
      {unsupportedType && <p className="field-help">{UNSUPPORTED_TYPE_MESSAGE}</p>}
      {canPreview && (
        <div className="logo-preview">
          <img src={value} alt={previewAlt} onError={() => setPreviewFailed(true)} />
          <small>{fileName || fallbackCaption}</small>
        </div>
      )}
      {value && urlKind === 'direct-image' && previewFailed && (
        <p className="field-help">미리보기를 불러올 수 없습니다.</p>
      )}
    </div>
  );
}

export default ImageUploadField;
