import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createArticlePaths, slugifyTitle } from '../src/archive/paths.js';

test('creates filesystem-safe slugs from English titles', () => {
  assert.equal(slugifyTitle('Building effective agents'), 'building-effective-agents');
});

test('preserves Chinese titles while removing cross-platform unsafe characters', () => {
  assert.equal(
    slugifyTitle('AI Agent：从概念到工程实践！'),
    'AI Agent：从概念到工程实践'
  );
  assert.equal(
    slugifyTitle('从 Vibe Coding 到 AI 原生研发团队：一套能落地的工程实践'),
    '从 Vibe Coding 到 AI 原生研发团队：一套能落地的工程实践'
  );
  assert.equal(
    slugifyTitle('标题<>:"/\\|?*结尾.'),
    '标题 结尾'
  );
});

test('avoids Windows reserved device names', () => {
  assert.equal(slugifyTitle('CON'), '_con');
  assert.equal(slugifyTitle('nul'), '_nul');
});

test('falls back to URL path when title cannot produce a slug', () => {
  assert.equal(
    slugifyTitle('', 'https://example.com/posts/2025/hello-world?utm_source=x'),
    'hello-world'
  );
});

test('builds the article output paths', () => {
  const paths = createArticlePaths({
    outDir: 'E:\\LLMwiki\\articles',
    title: 'Building effective agents',
    url: 'https://www.anthropic.com/research/building-effective-agents'
  });

  assert.equal(paths.slug, 'building-effective-agents');
  assert.equal(paths.articleDir, path.join('E:\\LLMwiki\\articles', 'building-effective-agents'));
  assert.equal(paths.assetsDir, path.join(paths.articleDir, 'assets'));
  assert.equal(paths.markdownPath, path.join(paths.articleDir, 'index.md'));
  assert.equal(paths.manifestPath, path.join(paths.articleDir, 'manifest.json'));
  assert.equal(paths.originalHtmlPath, path.join(paths.articleDir, 'original.html'));
});

test('builds Chinese article directories from the original title', () => {
  const paths = createArticlePaths({
    outDir: 'articles',
    title: '从概念到工程实践',
    url: 'https://mp.weixin.qq.com/s/example'
  });

  assert.equal(paths.slug, '从概念到工程实践');
  assert.equal(paths.articleDir, path.join('articles', '从概念到工程实践'));
});
