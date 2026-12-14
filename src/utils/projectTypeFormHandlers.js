import {
  getProjectTypePreset,
  getProjectTypeProductionFields,
  getDefaultProjectTypeOption,
  EMPTY_PRODUCTION_FIELDS
} from './projectTypePresets.js';

const DEFAULT_MANUAL_SIZE = 'a4';

// InputForm(기존 사이드바)과 ProposalBasicInfoSection(새 기본 정보 입력 화면)이
// 프로젝트 유형 변경 로직을 동일하게 공유하기 위한 팩토리. patchForm은 각
// 호출부의 formData/onChange 클로저를 그대로 쓰므로, 이 함수 자체는 어떤
// 상태도 소유하지 않는다 — 로직만 한 곳에 모아 중복 구현을 막는다.
export const createProjectTypeHandlers = (formData, patchForm) => {
  const applyProjectTypePreset = (value, optionValue = '', extraPatch = {}) => {
    const preset = getProjectTypePreset(value, optionValue);
    // 제작물 종류/게시 매체/사이즈/단위/출력 여부 now come entirely from the
    // selected project type — no direct-input UI for them anymore. Always
    // re-derived here so switching project types refreshes them, and falls
    // back to empty (not invented data) when the new type has none registered.
    const rawProductionFields = getProjectTypeProductionFields(value, optionValue) || EMPTY_PRODUCTION_FIELDS;
    const productionFields = formData.publishMediumManuallyEdited
      ? { ...rawProductionFields, publishMedium: formData.publishMedium }
      : rawProductionFields;
    const projectPatch = {
      projectType: value,
      projectTypeOption: optionValue
    };

    if (preset && preset.sizeMode === 'auto') {
      // Output size (dimensions/displaySize) comes entirely from the preset here.
      // documentSize/pageSize (document layout) are intentionally left untouched —
      // the whole proposal document must never resize to the output preset.
      patchForm({
        ...projectPatch,
        sizeMode: 'auto',
        dimensions: preset.dimensions,
        displaySize: preset.displaySize,
        ...productionFields,
        ...extraPatch
      });
      return;
    }

    if (formData.sizeMode === 'auto') {
      // Leaving an auto preset: there's no known output size for this project type,
      // so dimensions resets to empty (concept image falls back to the default ratio).
      patchForm({
        ...projectPatch,
        sizeMode: 'manual',
        documentSize: DEFAULT_MANUAL_SIZE,
        pageSize: DEFAULT_MANUAL_SIZE,
        dimensions: [],
        displaySize: '',
        ...productionFields,
        ...extraPatch
      });
      return;
    }

    patchForm({ ...projectPatch, ...productionFields, ...extraPatch });
  };

  // customText가 함께 오면(자유 입력으로 전환되는 첫 키 입력) 같은 patchForm
  // 호출 한 번에 projectType과 customProjectType을 같이 반영한다 — patchForm이
  // 클로저의 formData를 기준으로 덮어쓰기 때문에, 같은 이벤트 안에서 onChange와
  // onCustomChange를 따로 두 번 호출하면 먼저 반영한 변경이 유실된다.
  const handleProjectTypeChange = (value, customText) => {
    applyProjectTypePreset(
      value,
      getDefaultProjectTypeOption(value),
      customText !== undefined ? { customProjectType: customText } : {}
    );
  };

  const handleProjectTypeOptionChange = (value) => {
    applyProjectTypePreset(formData.projectType, value);
  };

  return { handleProjectTypeChange, handleProjectTypeOptionChange };
};
