import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createUiServer } from '../src/ui/server.js';

test('serves the local UI shell and static assets', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);

    const page = await fetchText(`${baseUrl}/`);
    assert.equal(page.status, 200);
    assert.match(page.contentType, /text\/html/);
    assert.match(page.body, /article2md/);
    assert.match(page.body, /app\.js/);
    assert.match(page.body, /id="languageSwitch"/);
    assert.match(page.body, /data-i18n="archive.title"/);
    assert.match(page.body, /id="urlInput" name="url" type="text"/);
    assert.match(page.body, /id="imageTimeoutInput" name="imageTimeoutMs" type="number" min="1" step="1"/);

    const css = await fetchText(`${baseUrl}/styles.css`);
    assert.equal(css.status, 200);
    assert.match(css.contentType, /text\/css/);
    assert.match(css.body, /task-shell/);
    assert.match(css.body, /language-switch/);

    const js = await fetchText(`${baseUrl}/app.js`);
    assert.equal(js.status, 200);
    assert.match(js.contentType, /javascript/);
    assert.match(js.body, /archiveForm/);
    assert.match(js.body, /applyLanguage/);

    const i18n = await fetchText(`${baseUrl}/i18n.js`);
    assert.equal(i18n.status, 200);
    assert.match(i18n.contentType, /javascript/);
    assert.match(i18n.body, /开始归档/);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('GET /api/config returns normalized project defaults', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  const server = createUiServer({ cwd: tmp });

  try {
    await writeFile(
      path.join(tmp, 'article2md.config.json'),
      JSON.stringify({ out: 'configured-articles', skipExisting: true }),
      'utf8'
    );
    const baseUrl = await listen(server);

    const response = await fetchJson(`${baseUrl}/api/config`);

    assert.equal(response.status, 200);
    assert.equal(response.body.cwd, tmp);
    assert.deepEqual(response.body.config, {
      out: 'configured-articles',
      force: false,
      skipExisting: true,
      dryRun: false,
      frontMatter: true,
      imageRetries: 1,
      imageTimeoutMs: 15000
    });
    assert.equal(response.body.outDir, path.join(tmp, 'configured-articles'));
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/archive dispatches single URL saves', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    saveArticle: async (options) => {
      calls.push(options);
      return {
        articleDir: path.join(options.outDir, 'article'),
        markdownPath: path.join(options.outDir, 'article', 'index.md'),
        manifestPath: path.join(options.outDir, 'article', 'manifest.json'),
        manifest: {
          title: 'Example Article',
          source: { id: 'generic' },
          quality: 'good',
          warnings: []
        }
      };
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/archive`, {
      method: 'POST',
      body: {
        mode: 'single',
        url: 'https://example.com/article',
        out: 'ui-articles',
        dryRun: true,
        skipExisting: true,
        force: false,
        imageRetries: 2,
        imageTimeoutMs: 5000
      }
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.equal(response.body.mode, 'single');
    assert.equal(response.body.result.status, 'success');
    assert.equal(response.body.result.title, 'Example Article');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://example.com/article');
    assert.equal(calls[0].outDir, path.join(tmp, 'ui-articles'));
    assert.equal(calls[0].dryRun, true);
    assert.equal(calls[0].skipExisting, true);
    assert.equal(calls[0].imageRetries, 2);
    assert.equal(calls[0].imageTimeoutMs, 5000);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/archive dispatches batch runs from submitted URLs', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    runBatch: async (options) => {
      calls.push(options);
      const raw = await readFile(options.listPath, 'utf8');
      return {
        reportPath: path.join(options.outDir, 'batch-report.json'),
        summary: { total: 2, success: 1, skipped: 0, dryRun: 1, failed: 0 },
        items: [
          { line: 1, url: 'https://example.com/one', status: 'success' },
          { line: 2, url: 'https://example.com/two', status: 'dry-run' }
        ],
        raw
      };
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/archive`, {
      method: 'POST',
      body: {
        mode: 'batch',
        urls: 'https://example.com/one\nhttps://example.com/two\n',
        out: 'ui-articles',
        dryRun: true
      }
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.equal(response.body.mode, 'batch');
    assert.deepEqual(response.body.result.summary, {
      total: 2,
      success: 1,
      skipped: 0,
      dryRun: 1,
      failed: 0
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].outDir, path.join(tmp, 'ui-articles'));
    assert.equal(calls[0].dryRun, true);
    assert.match(calls[0].listPath, /article2md-ui-batch-/);
    assert.match(response.body.result.raw, /https:\/\/example\.com\/one/);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/archive cleans temporary batch URL files after failures', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  let tempDir;
  const server = createUiServer({
    cwd: tmp,
    runBatch: async (options) => {
      tempDir = path.dirname(options.listPath);
      throw new Error('batch failed');
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/archive`, {
      method: 'POST',
      body: {
        mode: 'batch',
        urls: 'https://example.com/one\n',
        out: 'ui-articles',
        dryRun: true
      }
    });

    assert.equal(response.status, 500);
    assert.equal(response.body.ok, false);
    assert.match(response.body.error, /batch failed/);
    await assert.rejects(() => readFile(path.join(tempDir, 'urls.txt'), 'utf8'), /ENOENT/);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  }
});

test('POST /api/archive returns request-level validation errors as JSON', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/archive`, {
      method: 'POST',
      body: { mode: 'single', url: '' }
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.ok, false);
    assert.match(response.body.error, /URL is required/);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

async function fetchText(url) {
  const response = await fetch(url);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    body: await response.text()
  };
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers: {
      'content-type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  return {
    status: response.status,
    body: await response.json()
  };
}
