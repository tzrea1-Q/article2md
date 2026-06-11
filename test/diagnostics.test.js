import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { writeDiagnostics } from '../src/archive/diagnostics.js';

test('writes diagnostics JSON for reviewable archives', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-diagnostics-'));
  try {
    const diagnosticsPath = path.join(tmp, 'diagnostics.json');

    await writeDiagnostics({
      diagnosticsPath,
      manifest: {
        url: 'https://example.com/article',
        finalUrl: 'https://example.com/article',
        title: 'Example',
        source: { id: 'generic' },
        quality: 'needs-review',
        warnings: ['Image failed'],
        metrics: { failedImageCount: 1 },
        failedImages: [{ originalUrl: 'https://example.com/image.png', error: '404' }]
      }
    });

    const diagnostics = JSON.parse(await readFile(diagnosticsPath, 'utf8'));
    assert.equal(diagnostics.url, 'https://example.com/article');
    assert.equal(diagnostics.quality, 'needs-review');
    assert.deepEqual(diagnostics.warnings, ['Image failed']);
    assert.deepEqual(diagnostics.metrics, { failedImageCount: 1 });
    assert.equal(diagnostics.failedImages[0].error, '404');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
