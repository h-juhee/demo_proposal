import { useEffect, useMemo, useRef, useState } from 'react';
import { CUSTOM_PROJECT_TYPE } from '../utils/projectTypes.js';
import { PROJECT_TYPE_GROUPS, getProjectTypeOptionLabels } from '../utils/projectTypePresets.js';

const ALL_OPTIONS = PROJECT_TYPE_GROUPS.flatMap((group) => group.options);
const normalize = (value) => String(value || '').trim().toLowerCase();

function ProjectTypeSelect({
  value,
  customValue,
  optionValue,
  onChange,
  onCustomChange,
  onOptionChange,
  hasError
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const inputRef = useRef(null);
  const displayValue = value === CUSTOM_PROJECT_TYPE ? customValue : value;
  const detailOptions = getProjectTypeOptionLabels(value);

  useEffect(() => {
    const handleClick = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  // 검증 실패로 이 필드가 원인으로 지목되면, 사용자가 바로 알아채고 고칠 수
  // 있도록 필드로 스크롤 + 포커스한다. 값이 채워져 hasError가 해제되면
  // (App.jsx의 클리어 effect) 별도 동작 없이 강조만 사라진다.
  useEffect(() => {
    if (!hasError) return;
    rootRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    inputRef.current?.focus();
  }, [hasError]);

  const filteredGroups = useMemo(() => {
    const query = normalize(displayValue);
    if (!query) return PROJECT_TYPE_GROUPS;
    return PROJECT_TYPE_GROUPS.map((group) => ({
      ...group,
      options: group.options.filter((option) => normalize(option).includes(query))
    })).filter((group) => group.options.length > 0);
  }, [displayValue]);

  const flatMatches = useMemo(() => filteredGroups.flatMap((group) => group.options), [filteredGroups]);

  useEffect(() => {
    setActiveIndex((current) => Math.min(current, flatMatches.length - 1));
  }, [flatMatches.length]);

  const selectOption = (option) => {
    onChange(option);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleInputChange = (event) => {
    const text = event.target.value;
    setIsOpen(true);

    const matched = ALL_OPTIONS.find((option) => normalize(option) === normalize(text));
    if (matched) {
      onChange(matched);
      return;
    }

    if (value !== CUSTOM_PROJECT_TYPE) {
      onChange(CUSTOM_PROJECT_TYPE, text);
      return;
    }
    onCustomChange(text);
  };

  const handleKeyDown = (event) => {
    if (!isOpen || flatMatches.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((current) => (current + 1) % flatMatches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((current) => (current - 1 + flatMatches.length) % flatMatches.length);
    } else if (event.key === 'Enter' && activeIndex >= 0) {
      event.preventDefault();
      selectOption(flatMatches[activeIndex]);
    } else if (event.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className={`custom-select project-type-select${hasError ? ' has-error' : ''}`} ref={rootRef}>
      <input
        ref={inputRef}
        className="project-type-input"
        value={displayValue || ''}
        onChange={handleInputChange}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder="선택해주세요"
        aria-invalid={hasError || undefined}
      />
      {isOpen && (
        <div className="custom-select-menu" role="listbox" aria-label="프로젝트 유형 목록">
          {filteredGroups.length === 0 && (
            <p className="field-help">일치하는 항목이 없습니다. 입력한 값이 그대로 저장됩니다.</p>
          )}
          {filteredGroups.map((group) => (
            <div className="custom-select-group" key={group.label}>
              <strong>{group.label}</strong>
              {group.options.map((option) => (
                <button
                  className={[
                    value === option ? 'selected' : '',
                    activeIndex === flatMatches.indexOf(option) ? 'active' : ''
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  type="button"
                  key={option}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectOption(option)}
                >
                  {option}
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
      {detailOptions.length > 0 && (
        <select
          className="project-type-option-select"
          value={optionValue || detailOptions[0]}
          onChange={(event) => onOptionChange(event.target.value)}
          aria-label={`${value} 세부 옵션`}
        >
          {detailOptions.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}

export default ProjectTypeSelect;
