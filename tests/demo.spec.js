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
  await click('데모 로그인 →');
  await click('원장님 검토용 기획안');
  await p.getByText('선택 후 계속').click();
  await click('AI로 기획 내용 채우기 (데모)');
  await p.getByText('선택 후 계속').click();
  await click('설정 입력');
  await p.getByPlaceholder(/데모파랑/).fill('데모');
  const dialog = p.getByRole('dialog');
  await dialog.getByText('데모파랑치과의원').click();
  await dialog.getByPlaceholder('선택해주세요').first().click();
  await dialog.getByText('카드뉴스', { exact: true }).click();
  await dialog.getByPlaceholder('이름을 입력해 주세요').fill('데모 기획자');
  await click('설정 저장');
  await click('데모 예시 입력');
  await p.getByText('AI로 기획 항목 채우기').click();
  await expect(p.getByText('직장인', { exact: true }).first()).toBeVisible();
  await click('기획안 생성하기');
  await click('이 내용으로 생성하기');
  await expect(p.getByText('기획안 생성 결과')).toBeVisible();
  await p.getByRole('button', { name: /^저장/ }).click();
  const downloading = p.waitForEvent('download');
  await click('데모 저장');
  const file = await downloading;
  expect(file.suggestedFilename()).toContain('데모파랑치과의원');
  const html = await readFile(await file.path(), 'utf8');
  expect(html).toContain('카드뉴스');
  expect(html).toContain('치아교정');
  await expect(p.getByText('기획안 HTML 다운로드를 요청했습니다.')).toBeVisible();
  await p.reload();
  await click('데모 로그인 →');
  await click('내 작성 기록');
  await expect(p.getByRole('dialog')).toContainText('데모파랑치과의원');
  const output = test.info().outputPath('proposal.html');
  await file.saveAs(output);
  await p.goto(pathToFileURL(output).href);
  await expect(p.locator('body')).toContainText('데모파랑치과의원');
  expect(errors).toEqual([]);
});
