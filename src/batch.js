import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { saveArticle as defaultSaveArticle } from './archive/save.js';

export async function readBatchUrls(listPath) {
  const raw = await readFile(listPath, 'utf8');

  return raw
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, url: line.trim() }))
    .filter((entry) => entry.url && !entry.url.startsWith('#'));
}

export async function runBatch({
  listPath,
  outDir,
  saveArticle = defaultSaveArticle,
  force = false,
  skipExisting = false,
  dryRun = false,
  frontMatter = true,
  imageRetries = 1,
  imageTimeoutMs = 15000,
  now = () => new Date(),
  onProgress = () => {}
}) {
  if (!listPath) {
    throw new Error('A URL list file is required.');
  }

  if (!outDir) {
    throw new Error('An output directory is required.');
  }

  await mkdir(outDir, { recursive: true });

  const urls = await readBatchUrls(listPath);
  const items = [];

  for (let index = 0; index < urls.length; index += 1) {
    const entry = urls[index];
    onProgress({
      type: 'item-start',
      index: index + 1,
      total: urls.length,
      line: entry.line,
      url: entry.url
    });

    try {
      const result = await saveArticle({
        url: entry.url,
        outDir,
        force,
        skipExisting,
        dryRun,
        frontMatter,
        imageRetries,
        imageTimeoutMs,
        onProgress: (current, total, label) => onProgress({
          type: 'item-progress',
          index: index + 1,
          total: urls.length,
          line: entry.line,
          url: entry.url,
          current,
          steps: total,
          label
        })
      });

      const item = itemFromSaveResult(entry, result);
      items.push(item);
      onProgress({ type: 'item-done', item });
    } catch (error) {
      const item = {
        line: entry.line,
        url: entry.url,
        status: 'failed',
        error: error?.message ?? String(error)
      };
      items.push(item);
      onProgress({ type: 'item-done', item });
    }
  }

  const report = {
    createdAt: now().toISOString(),
    listPath,
    outDir,
    summary: summarizeItems(items),
    items
  };
  const reportPath = path.join(outDir, 'batch-report.json');
  await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');

  return {
    ...report,
    reportPath
  };
}

function itemFromSaveResult(entry, result) {
  const base = {
    line: entry.line,
    url: entry.url,
    articleDir: result.articleDir
  };

  if (result.skipped) {
    return {
      ...base,
      status: 'skipped'
    };
  }

  if (result.dryRun) {
    return {
      ...base,
      status: 'dry-run',
      exists: result.exists,
      title: result.article?.title,
      source: result.source
    };
  }

  return {
    ...base,
    status: 'success',
    markdownPath: result.markdownPath,
    manifestPath: result.manifestPath,
    source: result.manifest?.source,
    quality: result.manifest?.quality,
    warnings: result.manifest?.warnings ?? []
  };
}

function summarizeItems(items) {
  const summary = {
    total: items.length,
    success: 0,
    skipped: 0,
    dryRun: 0,
    failed: 0
  };

  for (const item of items) {
    if (item.status === 'success') {
      summary.success += 1;
    } else if (item.status === 'skipped') {
      summary.skipped += 1;
    } else if (item.status === 'dry-run') {
      summary.dryRun += 1;
    } else if (item.status === 'failed') {
      summary.failed += 1;
    }
  }

  return summary;
}
