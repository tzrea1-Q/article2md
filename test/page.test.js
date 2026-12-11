import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { extractFromPage } from '../src/extract/page.js';
import { normalizePublished } from '../src/extract/published.js';

const fixture = (name) => readFile(path.join(import.meta.dirname, 'fixtures', 'adapters', name), 'utf8');
const page = (html, url) => extractFromPage(new JSDOM(html, { url }).window.document, url);
const WEIXIN = 'https://mp.weixin.qq.com/s/example';

test('extracts a WeChat article from an open page', async () => {
  const result = page(await fixture('weixin.html'), WEIXIN);

  assert.equal(result.status, 'ok');
  assert.equal(result.source, 'weixin');
  assert.equal(result.title, 'Weixin Title');
  assert.equal(result.byline, 'Example Account');
  assert.equal(result.published, '2026-01-01');
  assert.deepEqual(result.images, ['https://example.com/a.png']);
  assert.match(result.markdown, /article body paragraph/);
  assert.match(result.markdown, /!\[\]\(https:\/\/example\.com\/a\.png\)/);
});

test('resolves images against the page and leaves the page as it was', async () => {
  const url = 'https://lol.qq.com/news/detail.shtml?docid=1';
  const { document } = new JSDOM(await fixture('lol.html'), { url }).window;
  const before = document.documentElement.outerHTML;
  const result = extractFromPage(document, url);

  assert.equal(result.source, 'lol');
  assert.equal(result.published, '2026-01-02 09:30');
  assert.deepEqual(result.images, ['https://example.com/board.png']);
  assert.doesNotMatch(result.markdown, /should be removed/);
  assert.equal(document.documentElement.outerHTML, before);
});

test('tells a verification page and a deleted article from an article about them', async () => {
  assert.equal(page('<body><p>环境异常</p><p>完成验证后即可继续访问。</p></body>', WEIXIN).status, 'verify');
  assert.equal(page('<body>该内容已被发布者删除</body>', WEIXIN).status, 'gone');
  assert.equal(page('<body><div id="js_content"><p>遇到环境异常怎么办</p></div></body>', WEIXIN).status, 'ok');
  assert.equal(page('<body></body>', WEIXIN).status, 'empty');
});

test('falls back to the readable part of an unknown site', () => {
  const body = '<p>Paragraph of an ordinary article, long enough to be taken for one by the reader. </p>'.repeat(12);
  const result = page(`<head><title>Plain</title></head><body><nav>menu</nav><article>${body}<img src="/a.png"></article></body>`, 'https://example.com/post');

  assert.equal(result.source, 'generic');
  assert.equal(result.title, 'Plain');
  assert.deepEqual(result.images, ['https://example.com/a.png']);
});

test('does not pull in jsdom or Playwright', async () => {
  const seen = new Set();
  const visit = async (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    const source = await readFile(file, 'utf8');
    assert.doesNotMatch(source, /from '(?:jsdom|playwright|node:)/, file);
    for (const [, next] of source.matchAll(/from '(\.[^']+)'/g)) await visit(path.resolve(path.dirname(file), next));
  };
  await visit(path.join(import.meta.dirname, '..', 'src', 'extract', 'page.js'));
});

test('normalizes publication times', () => {
  assert.equal(normalizePublished('2026年1月2日 09:30'), '2026-01-02 09:30');
  assert.equal(normalizePublished(' 2026-01-02 '), '2026-01-02');
  assert.equal(normalizePublished('January 2, 2026'), '2026-01-02');
  assert.equal(normalizePublished('昨天'), '');
  assert.equal(normalizePublished(undefined), '');
});
