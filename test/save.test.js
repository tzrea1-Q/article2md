import test from 'node:test';
import assert from 'node:assert/strict';
import { access, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { saveArticle } from '../src/archive/save.js';

test('saves markdown, original HTML, assets, and manifest', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const result = await saveArticle({
      url: 'https://www.anthropic.com/research/demo',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.anthropic.com/research/demo',
        html: `
          <html>
            <head><title>Demo Archive</title></head>
            <body>
              <article>
                <h1>Demo Archive</h1>
                <p>This article explains AI archive behavior in enough detail to pass checks.</p>
                <p>It includes an image and a link to <a href="https://example.com">Example</a>.</p>
                <img src="/image.png" alt="Diagram">
              </article>
            </body>
          </html>
        `
      }),
      fetchBinary: async () => ({
        bytes: Buffer.from('image-bytes'),
        contentType: 'image/png'
      }),
      now: () => new Date('2026-06-10T08:00:00.000Z')
    });

    const markdown = await readFile(path.join(result.articleDir, 'index.md'), 'utf8');
    const manifest = JSON.parse(await readFile(path.join(result.articleDir, 'manifest.json'), 'utf8'));
    const originalHtml = await readFile(path.join(result.articleDir, 'original.html'), 'utf8');
    const previewHtml = await readFile(path.join(result.articleDir, 'preview.html'), 'utf8');

    assert.match(markdown, /^---\n/);
    assert.match(markdown, /^title: "Demo Archive"$/m);
    assert.match(markdown, /^source: "https:\/\/www\.anthropic\.com\/research\/demo"$/m);
    assert.match(markdown, /^site: "Anthropic"$/m);
    assert.match(markdown, /^saved: "2026-06-10T08:00:00\.000Z"$/m);
    assert.match(markdown, /^quality: "exact-ish"$/m);
    assert.match(markdown, /^# Demo Archive/m);
    assert.match(markdown, /<img src="\.\/assets\/001-image-[a-z0-9]+\.png" alt="Diagram" \/>/);
    assert.match(originalHtml, /Demo Archive/);
    assert.match(previewHtml, /<img src="\.\/assets\/001-image-/);
    assert.equal(manifest.output.previewHtml, 'preview.html');
    assert.equal(manifest.source.id, 'anthropic');
    assert.deepEqual(manifest.adapter, {
      id: 'anthropic',
      matched: true
    });
    assert.equal(manifest.quality, 'exact-ish');
    assert.equal(manifest.images.length, 1);
    assert.deepEqual(manifest.failedImages, []);
    assert.equal(manifest.metrics.imageCount, 1);
    assert.equal(manifest.metrics.failedImageCount, 0);
    assert.equal(manifest.capturedAt, '2026-06-10T08:00:00.000Z');
    await assert.rejects(() => access(path.join(result.articleDir, 'diagnostics.json')), /ENOENT/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('frontMatter: false writes markdown without a YAML block', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const result = await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains front matter opt-out in enough detail to pass checks.'
      }),
      frontMatter: false
    });

    const markdown = await readFile(path.join(result.articleDir, 'index.md'), 'utf8');
    assert.match(markdown, /^# Demo Archive/);
    assert.doesNotMatch(markdown, /^---/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('fails clearly when the site serves a bot challenge instead of the article', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://medium.com/blog/some-story-1a2b3c',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://medium.com/blog/some-story-1a2b3c',
          html: `
            <html>
              <head><title>Just a moment...</title></head>
              <body><p>Verifying you are human.</p></body>
            </html>
          `
        })
      }),
      /medium\.com served a bot-verification challenge.*auth login medium/
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('refuses to overwrite an existing article directory by default', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const options = saveOptions({
      outDir: tmp,
      paragraph: 'This article explains the first version in enough detail to pass checks.'
    });

    await saveArticle(options);

    await assert.rejects(
      () => saveArticle(saveOptions({
        outDir: tmp,
        paragraph: 'This article explains the second version in enough detail to pass checks.'
      })),
      /Article directory already exists/
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('skipExisting returns without rewriting files', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const first = await saveArticle(saveOptions({
      outDir: tmp,
      paragraph: 'This article explains the first version in enough detail to pass checks.'
    }));
    const before = await readFile(path.join(first.articleDir, 'index.md'), 'utf8');

    const skipped = await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains the second version in enough detail to pass checks.'
      }),
      skipExisting: true
    });
    const after = await readFile(path.join(first.articleDir, 'index.md'), 'utf8');

    assert.equal(skipped.skipped, true);
    assert.equal(skipped.articleDir, first.articleDir);
    assert.equal(after, before);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('force overwrites existing output files', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const first = await saveArticle(saveOptions({
      outDir: tmp,
      paragraph: 'This article explains the first version in enough detail to pass checks.'
    }));

    await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains the second version in enough detail to pass checks.'
      }),
      force: true
    });

    const markdown = await readFile(path.join(first.articleDir, 'index.md'), 'utf8');
    assert.match(markdown, /second version/);
    assert.doesNotMatch(markdown, /first version/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('force removes stale diagnostics and assets before rewriting', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const first = await saveArticle({
      url: 'https://www.anthropic.com/research/demo',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.anthropic.com/research/demo',
        html: `
          <html>
            <head><title>Demo Archive</title></head>
            <body>
              <article>
                <h1>Demo Archive</h1>
                <p>Tiny.</p>
                <img src="/first.png" alt="First">
              </article>
            </body>
          </html>
        `
      }),
      fetchBinary: async (url) => ({
        bytes: Buffer.from(`bytes:${url}`),
        contentType: 'image/png'
      }),
      now: () => new Date('2026-06-10T08:00:00.000Z')
    });

    await access(path.join(first.articleDir, 'diagnostics.json'));
    assert.equal((await readdir(path.join(first.articleDir, 'assets'))).length, 1);

    await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains the clean forced rewrite in enough detail to pass checks.'
      }),
      force: true
    });

    await assert.rejects(() => access(path.join(first.articleDir, 'diagnostics.json')), /ENOENT/);
    assert.deepEqual(await readdir(path.join(first.articleDir, 'assets')), []);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('dryRun returns planned paths without writing files', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const result = await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains dry run behavior in enough detail to pass checks.'
      }),
      dryRun: true
    });

    assert.equal(result.dryRun, true);
    assert.equal(result.slug, 'demo-archive');
    await assert.rejects(() => access(result.articleDir), /ENOENT/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('dryRun reports planned paths even when article directory exists', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const first = await saveArticle(saveOptions({
      outDir: tmp,
      paragraph: 'This article explains the first version in enough detail to pass checks.'
    }));

    const result = await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains dry run behavior in enough detail to pass checks.'
      }),
      dryRun: true
    });

    assert.equal(result.dryRun, true);
    assert.equal(result.exists, true);
    assert.equal(result.articleDir, first.articleDir);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('reports progress at actual save stages', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const progress = [];

    await saveArticle({
      ...saveOptions({
        outDir: tmp,
        paragraph: 'This article explains progress behavior in enough detail to pass checks.'
      }),
      onProgress: (current, total, label) => {
        progress.push([current, total, label]);
      }
    });

    assert.deepEqual(progress, [
      [1, 4, 'Rendering page'],
      [2, 4, 'Extracting article'],
      [3, 4, 'Downloading images'],
      [4, 4, 'Writing archive']
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('writes diagnostics when archive quality needs review', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-'));
  try {
    const result = await saveArticle({
      url: 'https://www.anthropic.com/research/demo',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.anthropic.com/research/demo',
        html: `
          <html>
            <head><title>Short Image Failure</title></head>
            <body>
              <article>
                <h1>Short Image Failure</h1>
                <p>Tiny.</p>
                <img src="/missing.png" alt="Missing">
              </article>
            </body>
          </html>
        `
      }),
      fetchBinary: async () => {
        throw new Error('404');
      },
      now: () => new Date('2026-06-10T08:00:00.000Z')
    });

    const manifest = JSON.parse(await readFile(path.join(result.articleDir, 'manifest.json'), 'utf8'));
    const diagnostics = JSON.parse(await readFile(path.join(result.articleDir, 'diagnostics.json'), 'utf8'));

    assert.equal(manifest.quality, 'needs-review');
    assert.equal(manifest.failedImages.length, 1);
    assert.equal(manifest.metrics.failedImageCount, 1);
    assert.match(manifest.warnings.join('\n'), /failed to download/);
    assert.match(manifest.warnings.join('\n'), /short/);
    assert.deepEqual(diagnostics.warnings, manifest.warnings);
    assert.deepEqual(diagnostics.metrics, manifest.metrics);
    assert.deepEqual(diagnostics.failedImages, manifest.failedImages);
    assert.deepEqual(diagnostics.adapter, manifest.adapter);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

function saveOptions({ outDir, paragraph }) {
  return {
    url: 'https://www.anthropic.com/research/demo',
    outDir,
    renderPage: async () => ({
      finalUrl: 'https://www.anthropic.com/research/demo',
      html: `
        <html>
          <head><title>Demo Archive</title></head>
          <body>
            <article>
              <h1>Demo Archive</h1>
              <p>${paragraph}</p>
            </article>
          </body>
        </html>
      `
    }),
    fetchBinary: async () => ({
      bytes: Buffer.from('image-bytes'),
      contentType: 'image/png'
    }),
    now: () => new Date('2026-06-10T08:00:00.000Z')
  };
}
