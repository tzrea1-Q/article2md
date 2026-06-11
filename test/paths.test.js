import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createArticlePaths, slugifyTitle } from '../src/archive/paths.js';

test('creates filesystem-safe slugs from English and Chinese titles', () => {
  assert.equal(slugifyTitle('Building effective agents'), 'building-effective-agents');
  assert.equal(slugifyTitle('AI Agent：从概念到工程实践！'), 'ai-agent-cong-gai-nian-dao-gong-cheng-shi-jian');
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
