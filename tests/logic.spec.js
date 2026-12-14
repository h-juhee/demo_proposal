import { test, expect } from '@playwright/test';
import { requestHospitals } from '../src/api/hospitalApi.js';
import { formatDesignerSizes } from '../src/utils/designerSizes.js';
import { createDesignerRequestHtml } from '../src/utils/designerRequestHtml.js';

test('병원명 일부로 가상 병원을 찾는다', async () => {
  expect(await requestHospitals({ search: ' 파랑 ' })).toMatchObject([{ hospitalName: '데모파랑치과의원' }]);
});

test('기본 규격과 직접 입력한 규격을 중복 없이 표시한다', () => {
  expect(formatDesignerSizes({
    sizeOptions: ['A4', '직접 입력', 'A4'], sizeText: '1080×1080px'
  })).toBe('A4, 1080×1080px');
});

test('입력한 태그를 내보낸 요청서에서 텍스트로 처리한다', () => {
  const form = { workName: '<script>test</script>' };
  const html = createDesignerRequestHtml({ form });
  expect(html).toContain('&lt;script&gt;test&lt;/script&gt;');
  expect(html).not.toContain(form.workName);
});
