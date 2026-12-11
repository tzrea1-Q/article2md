import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import {
  applyAdapter,
  getAdapter,
  getAdapterIds
} from '../src/sources/adapters.js';

const fixtureDir = path.join(import.meta.dirname, 'fixtures', 'adapters');

test('registers priority source adapters', () => {
  assert.deepEqual(getAdapterIds(), [
    'anthropic',
    'openai',
    'huggingface',
    'lilian_weng',
    'simon_willison',
    'zhihu',
    'weixin',
    'xiaohongshu',
    'medium',
    'substack',
    'lol'
  ]);
  assert.equal(getAdapter('generic'), null);
});

for (const sourceId of ['anthropic', 'openai', 'huggingface', 'lilian_weng', 'simon_willison', 'zhihu', 'weixin', 'medium', 'substack', 'lol']) {
  test(`${sourceId} adapter removes source noise and preserves article semantics`, async () => {
    const html = await readFile(path.join(fixtureDir, `${fixtureName(sourceId)}.html`), 'utf8');
    const dom = new JSDOM(html, { url: `https://example.com/${sourceId}` });
    const result = applyAdapter(dom.window.document, getAdapter(sourceId));

    assert.equal(result.adapter.id, sourceId);
    assert.equal(result.matched, true);
    assert.match(result.contentHtml, /article body paragraph/);
    assert.doesNotMatch(result.contentHtml, /should be removed/);
    assert.doesNotMatch(result.contentHtml, /navigation should be removed|nav should be removed/i);
    assert.match(result.title, /\S/);
    assert.equal(result.element.querySelectorAll('script, style, nav, footer, header, aside').length, 0);
  });
}

test('applyAdapter returns an unmatched result for missing article containers', () => {
  const dom = new JSDOM('<html><body><div>No article here</div></body></html>');
  const result = applyAdapter(dom.window.document, getAdapter('anthropic'));

  assert.equal(result.matched, false);
  assert.equal(result.contentHtml, '');
});

test('adapter metadata can come from the full document when the article container excludes the h1', () => {
  const dom = new JSDOM(`
    <html>
      <body>
        <main>
          <h1>Document Level Title</h1>
          <article>
            <p>This article body paragraph is long enough for document title checks.</p>
          </article>
        </main>
      </body>
    </html>
  `);
  const result = applyAdapter(dom.window.document, getAdapter('anthropic'));

  assert.equal(result.matched, true);
  assert.equal(result.title, 'Document Level Title');
  assert.match(result.contentHtml, /article body paragraph/);
});

test('xiaohongshu note adapter removes source noise and preserves article semantics', async () => {
  const html = await readFile(path.join(fixtureDir, 'xiaohongshu-note.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://www.xiaohongshu.com/explore/abc123' });
  const result = applyAdapter(dom.window.document, getAdapter('xiaohongshu'));

  assert.equal(result.adapter.id, 'xiaohongshu');
  assert.equal(result.matched, true);
  assert.match(result.contentHtml, /article body paragraph/);
  assert.doesNotMatch(result.contentHtml, /should be removed/);
  assert.match(result.title, /\S/);
  assert.equal(result.element.querySelectorAll('script, style, nav, footer, header, aside').length, 0);
});

test('xiaohongshu note adapter promotes lazy-loaded image data-src to src', async () => {
  const html = await readFile(path.join(fixtureDir, 'xiaohongshu-note.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://www.xiaohongshu.com/explore/abc123' });
  const result = applyAdapter(dom.window.document, getAdapter('xiaohongshu'));

  assert.equal(result.matched, true);
  assert.equal(
    result.element.querySelector('img')?.getAttribute('src'),
    'https://example.com/note.png'
  );
});

test('xiaohongshu article adapter removes source noise and preserves article semantics', async () => {
  const html = await readFile(path.join(fixtureDir, 'xiaohongshu-article.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://www.xiaohongshu.com/explore/def456' });
  const result = applyAdapter(dom.window.document, getAdapter('xiaohongshu'));

  assert.equal(result.adapter.id, 'xiaohongshu');
  assert.equal(result.matched, true);
  assert.match(result.contentHtml, /article body paragraph/);
  assert.doesNotMatch(result.contentHtml, /should be removed/);
  assert.match(result.title, /\S/);
  assert.equal(result.element.querySelectorAll('script, style, nav, footer, header, aside').length, 0);
});

test('medium adapter keeps title, byline, and images from story markup', async () => {
  const html = await readFile(path.join(fixtureDir, 'medium.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://medium.com/@writer/designing-local-first-tools-1a2b3c' });
  const result = applyAdapter(dom.window.document, getAdapter('medium'));

  assert.equal(result.matched, true);
  assert.equal(result.title, 'Designing Local-First Tools');
  assert.equal(result.byline, 'Ada Writer');
  assert.match(result.contentHtml, /miro\.medium\.com/);
  assert.equal(result.element.querySelectorAll('button').length, 0);
});

test('substack adapter extracts the post body and drops subscribe widgets', async () => {
  const html = await readFile(path.join(fixtureDir, 'substack.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://on.substack.com/p/why-archives-beat-bookmarks' });
  const result = applyAdapter(dom.window.document, getAdapter('substack'));

  assert.equal(result.matched, true);
  assert.equal(result.title, 'Why Archives Beat Bookmarks');
  assert.match(result.byline, /Sam Newsletter/);
  assert.match(result.contentHtml, /substackcdn\.com/);
});

test('weixin adapter promotes lazy-loaded image data-src to src', async () => {
  const html = await readFile(path.join(fixtureDir, 'weixin.html'), 'utf8');
  const dom = new JSDOM(html, { url: 'https://mp.weixin.qq.com/s/abc' });
  const result = applyAdapter(dom.window.document, getAdapter('weixin'));

  assert.equal(result.matched, true);
  assert.equal(
    result.element.querySelector('img')?.getAttribute('src'),
    'https://example.com/a.png'
  );
});

function fixtureName(sourceId) {
  return sourceId.replace('_', '-');
}
