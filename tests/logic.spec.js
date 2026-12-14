import { test, expect } from '@playwright/test';
import { parseManualConceptPaste } from '../src/utils/manualConceptPasteParser.js';
import { isDirectImageUrl } from '../src/utils/assetLinks.js';
import { getContainedImageRect } from '../src/utils/annotationCoordinates.js';

test('확정 문구를 제목과 부제목으로 분리한다', () => {
  const parsed = parseManualConceptPaste('메인 문구: 첫 문구\n서브 문구 1: 다음 문구');
  expect(parsed.byConcept[1]).toEqual({ mainCopy: '첫 문구', subCopy1: '다음 문구' });
});

test('외부 주소와 SVG를 이미지 미리보기에서 제외한다', () => {
  expect(isDirectImageUrl('https://example.invalid/photo.png')).toBe(false);
  expect(isDirectImageUrl('data:image/svg+xml;base64,AA==')).toBe(false);
  expect(isDirectImageUrl('data:image/png;base64,AA==')).toBe(true);
});

test('이미지 주석 영역에서 상하 여백을 제외한다', () => {
  expect(getContainedImageRect(400, 400, 400, 200)).toEqual({ x: 0, y: 100, width: 400, height: 200 });
});
