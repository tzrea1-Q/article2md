import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateArchiveQuality } from '../src/quality/checks.js';

test('keeps fixed-source archive exact-ish when checks pass', () => {
  const result = evaluateArchiveQuality({
    sourceQuality: 'exact-ish',
    article: {
      title: 'A useful article',
      textLength: 300,
      sourceImageCount: 1,
      sourceLinkCount: 1
    },
    markdown: '# A useful article\n\n![Diagram](assets/001-diagram.png)\n\n[Link](https://example.com)\n',
    images: [{ filename: '001-diagram.png' }],
    failedImages: []
  });

  assert.equal(result.quality, 'exact-ish');
  assert.deepEqual(result.warnings, []);
  assert.equal(result.metrics.imageCount, 1);
  assert.equal(result.metrics.linkCount, 1);
});

test('marks archives for review when semantic checks are suspicious', () => {
  const result = evaluateArchiveQuality({
    sourceQuality: 'exact-ish',
    article: {
      title: '',
      textLength: 20,
      sourceImageCount: 2,
      sourceLinkCount: 3
    },
    markdown: '# Untitled\n\n![Missing](assets/missing.png)\n',
    images: [],
    failedImages: [{ originalUrl: 'https://example.com/image.png', error: '404' }]
  });

  assert.equal(result.quality, 'needs-review');
  assert.match(result.warnings.join('\n'), /Missing article title/);
  assert.match(result.warnings.join('\n'), /Extracted article text is short/);
  assert.match(result.warnings.join('\n'), /Source article had 2 image/);
  assert.match(result.warnings.join('\n'), /Broken local image reference/);
  assert.match(result.warnings.join('\n'), /Source article had 3 link/);
  assert.equal(result.metrics.failedImageCount, 1);
});
