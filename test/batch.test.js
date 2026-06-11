import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { readBatchUrls, runBatch } from '../src/batch.js';

test('readBatchUrls ignores blanks and full-line comments', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-batch-'));
  try {
    const listPath = path.join(tmp, 'urls.txt');
    await writeFile(listPath, [
      '# priority AI posts',
      '',
      'https://example.com/one',
      '   ',
      '  # skipped comment',
      'https://example.com/two#section'
    ].join('\n'), 'utf8');

    assert.deepEqual(await readBatchUrls(listPath), [
      { line: 3, url: 'https://example.com/one' },
      { line: 6, url: 'https://example.com/two#section' }
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('runBatch saves URLs sequentially and writes a report', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-batch-'));
  try {
    const listPath = path.join(tmp, 'urls.txt');
    const outDir = path.join(tmp, 'articles');
    await writeFile(listPath, [
      'https://example.com/ok',
      'https://example.com/skip',
      'https://example.com/fail'
    ].join('\n'), 'utf8');

    const calls = [];
    const result = await runBatch({
      listPath,
      outDir,
      skipExisting: true,
      imageRetries: 2,
      imageTimeoutMs: 5000,
      saveArticle: async (options) => {
        calls.push({
          url: options.url,
          outDir: options.outDir,
          skipExisting: options.skipExisting,
          imageRetries: options.imageRetries,
          imageTimeoutMs: options.imageTimeoutMs
        });

        if (options.url.endsWith('/skip')) {
          return { articleDir: path.join(outDir, 'skip'), skipped: true };
        }

        if (options.url.endsWith('/fail')) {
          throw new Error('boom');
        }

        return {
          articleDir: path.join(outDir, 'ok'),
          markdownPath: path.join(outDir, 'ok', 'index.md'),
          manifestPath: path.join(outDir, 'ok', 'manifest.json'),
          manifest: {
            source: { id: 'generic' },
            quality: 'good',
            warnings: []
          }
        };
      },
      now: () => new Date('2026-06-10T09:00:00.000Z')
    });

    assert.deepEqual(calls, [
      {
        url: 'https://example.com/ok',
        outDir,
        skipExisting: true,
        imageRetries: 2,
        imageTimeoutMs: 5000
      },
      {
        url: 'https://example.com/skip',
        outDir,
        skipExisting: true,
        imageRetries: 2,
        imageTimeoutMs: 5000
      },
      {
        url: 'https://example.com/fail',
        outDir,
        skipExisting: true,
        imageRetries: 2,
        imageTimeoutMs: 5000
      }
    ]);
    assert.equal(result.summary.total, 3);
    assert.equal(result.summary.success, 1);
    assert.equal(result.summary.skipped, 1);
    assert.equal(result.summary.dryRun, 0);
    assert.equal(result.summary.failed, 1);
    assert.deepEqual(result.items.map((item) => item.status), ['success', 'skipped', 'failed']);

    const report = JSON.parse(await readFile(path.join(outDir, 'batch-report.json'), 'utf8'));
    assert.equal(report.createdAt, '2026-06-10T09:00:00.000Z');
    assert.equal(report.listPath, listPath);
    assert.equal(report.outDir, outDir);
    assert.deepEqual(report.summary, result.summary);
    assert.equal(report.items[0].source.id, 'generic');
    assert.equal(report.items[0].quality, 'good');
    assert.equal(report.items[2].error, 'boom');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('runBatch records dry-run items separately', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-batch-'));
  try {
    const listPath = path.join(tmp, 'urls.txt');
    const outDir = path.join(tmp, 'articles');
    await writeFile(listPath, 'https://example.com/dry\n', 'utf8');

    const result = await runBatch({
      listPath,
      outDir,
      dryRun: true,
      saveArticle: async () => ({
        articleDir: path.join(outDir, 'dry'),
        dryRun: true,
        exists: false,
        source: { id: 'generic', name: 'Generic' },
        article: { title: 'Dry Run Article' }
      }),
      now: () => new Date('2026-06-10T09:00:00.000Z')
    });

    assert.equal(result.summary.total, 1);
    assert.equal(result.summary.dryRun, 1);
    assert.equal(result.items[0].status, 'dry-run');
    assert.equal(result.items[0].title, 'Dry Run Article');
    assert.equal(result.items[0].source.id, 'generic');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
