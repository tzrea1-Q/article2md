import test from 'node:test';
import assert from 'node:assert/strict';
import { captureArticleMarkdown } from '../src/archive/save.js';

const renderPage = async () => ({
  finalUrl: 'https://www.anthropic.com/research/demo',
  html: `
    <html>
      <head><title>Demo Archive</title></head>
      <body>
        <article>
          <h1>Demo Archive</h1>
          <p>This article explains stdout capture behavior in enough detail to pass checks.</p>
          <img src="https://cdn.example.com/diagram.png" alt="Diagram">
        </article>
      </body>
    </html>
  `
});

test('captures markdown with front matter and remote image URLs', async () => {
  const result = await captureArticleMarkdown({
    url: 'https://www.anthropic.com/research/demo',
    renderPage,
    now: () => new Date('2026-06-10T08:00:00.000Z')
  });

  assert.match(result.markdown, /^---\n/);
  assert.match(result.markdown, /^title: "Demo Archive"$/m);
  assert.match(result.markdown, /^source: "https:\/\/www\.anthropic\.com\/research\/demo"$/m);
  assert.match(result.markdown, /^site: "Anthropic"$/m);
  assert.match(result.markdown, /^saved: "2026-06-10T08:00:00\.000Z"$/m);
  assert.doesNotMatch(result.markdown, /^quality:/m);
  assert.match(result.markdown, /# Demo Archive/);
  assert.match(result.markdown, /https:\/\/cdn\.example\.com\/diagram\.png/);
  assert.equal(result.source.id, 'anthropic');
});

test('omits front matter when disabled', async () => {
  const result = await captureArticleMarkdown({
    url: 'https://www.anthropic.com/research/demo',
    renderPage,
    frontMatter: false
  });

  assert.match(result.markdown, /^# Demo Archive/);
  assert.doesNotMatch(result.markdown, /^---/);
});

test('requires a URL', async () => {
  await assert.rejects(() => captureArticleMarkdown({}), /A URL is required/);
});

test('propagates login-wall errors', async () => {
  await assert.rejects(
    () => captureArticleMarkdown({
      url: 'https://zhuanlan.zhihu.com/p/1234567890',
      renderPage: async () => ({
        finalUrl: 'https://zhuanlan.zhihu.com/p/1234567890',
        html: '<html><body><div class="SignFlowHomepage">登录后继续浏览</div></body></html>',
        usedSession: false
      })
    }),
    /zhihu login required/
  );
});
