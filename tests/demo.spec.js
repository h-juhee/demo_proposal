import { pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('가상 병원 검색부터 HTML 다운로드까지 외부 요청 없이 실행한다', async ({ page: p, baseURL }) => {
  const errors = [];
  p.on('pageerror', error => errors.push(error.message));
  p.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await p.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.protocol.startsWith('http') && url.origin !== baseURL) {
      errors.push(url.origin);
      return route.abort();
    }
    return route.continue();
  });
  await p.goto('/');
  const click = text => p.getByText(text, { exact: true }).first().click();
  await expect(p.getByRole('heading', { name: '디자인 요청 기획안 작성' })).toBeVisible();
  await expect(p.getByText(/데모 로그인|AI로 기획|원장 검토|이전으로/)).toHaveCount(0);
  await p.locator('#designer-work-name').fill('카드뉴스');
  await p.locator('#designer-hospital').fill('데모');
  await click('데모파랑치과의원');
  await p.locator('#designer-marketer').fill('데모 기획자');
  await p.locator('#designer-mainCopy-0').fill('치아교정 상담 안내');
  await p.locator('#designer-subCopy1-0').fill('평일 상담 일정');
  await p.locator('select[required]').selectOption('X');
  const downloading = p.waitForEvent('download');
  await click('데모 저장');
  const file = await downloading;
  expect(file.suggestedFilename()).toContain('데모파랑치과의원');
  const html = await readFile(await file.path(), 'utf8');
  expect(html).toContain('카드뉴스');
  expect(html).toContain('치아교정');
  await expect(p.getByText('디자인 요청서 HTML 다운로드를 요청했습니다.')).toBeVisible();
  await p.reload();
  await click('내 작성 기록');
  await expect(p.getByRole('dialog')).toContainText('데모파랑치과의원');
  await click('불러오기');
  await expect(p.locator('#designer-mainCopy-0')).toHaveValue('치아교정 상담 안내');
  await expect(p.locator('select[required]')).toHaveValue('X');
  await expect(p.getByText('가상 병원 선택됨')).toBeVisible();
  const output = test.info().outputPath('proposal.html');
  await file.saveAs(output);
  await p.goto(pathToFileURL(output).href);
  await expect(p.locator('body')).toContainText('데모파랑치과의원');
  expect(errors).toEqual([]);
});
