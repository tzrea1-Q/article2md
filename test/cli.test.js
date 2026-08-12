import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../src/cli.js';

test('runCli loads config, parses flags, and reports save result', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-cli-'));
  try {
    await writeFile(
      path.join(tmp, 'article2md.config.json'),
      JSON.stringify({ out: 'configured-articles', skipExisting: true }),
      'utf8'
    );

    const lines = [];
    const calls = [];
    const exitCode = await runCli(
      ['save', 'https://example.com/article', '--force', '--out', 'cli-articles'],
      {
        cwd: tmp,
        write: (line) => lines.push(line),
        saveArticle: async (options) => {
          calls.push(options);
          options.onProgress(1, 4, 'Rendering page');
          options.onProgress(2, 4, 'Extracting article');
          options.onProgress(3, 4, 'Downloading images');
          options.onProgress(4, 4, 'Writing archive');
          return {
            articleDir: path.join(tmp, 'cli-articles', 'article'),
            manifest: {
              source: { id: 'generic' },
              quality: 'good',
              warnings: []
            }
          };
        }
      }
    );

    assert.equal(exitCode, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://example.com/article');
    assert.equal(calls[0].outDir, path.join(tmp, 'cli-articles'));
    assert.equal(calls[0].force, true);
    assert.equal(calls[0].skipExisting, false);
    assert.equal(calls[0].imageRetries, 1);
    assert.equal(calls[0].imageTimeoutMs, 15000);
    assert.deepEqual(lines, [
      '[1/4] Rendering page',
      '[2/4] Extracting article',
      '[3/4] Downloading images',
      '[4/4] Writing archive',
      `Saved: ${path.join(tmp, 'cli-articles', 'article')}`,
      'Source: generic',
      'Quality: good'
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('runCli help lists usability options', async () => {
  const lines = [];
  const exitCode = await runCli(['--help'], { write: (line) => lines.push(line) });

  assert.equal(exitCode, 0);
  const help = lines.join('\n');
  assert.match(help, /article2md ui/);
  assert.match(help, /--force/);
  assert.match(help, /--skip-existing/);
  assert.match(help, /--dry-run/);
  assert.match(help, /--image-retries/);
  assert.match(help, /--stdout/);
  assert.match(help, /--no-front-matter/);
});

test('runCli --stdout prints markdown without touching the filesystem', async () => {
  const lines = [];
  const captureCalls = [];
  const exitCode = await runCli(
    ['save', 'https://example.com/article', '--stdout'],
    {
      cwd: os.tmpdir(),
      write: (line) => lines.push(line),
      captureArticleMarkdown: async (options) => {
        captureCalls.push(options);
        return { markdown: '---\ntitle: "Demo"\n---\n\n# Demo\n' };
      },
      saveArticle: async () => {
        throw new Error('saveArticle should not run in stdout mode');
      }
    }
  );

  assert.equal(exitCode, 0);
  assert.equal(captureCalls.length, 1);
  assert.equal(captureCalls[0].url, 'https://example.com/article');
  assert.equal(captureCalls[0].frontMatter, true);
  assert.deepEqual(lines, ['---\ntitle: "Demo"\n---\n\n# Demo']);
});

test('runCli save falls back to a clipboard URL', async () => {
  const lines = [];
  const calls = [];
  const exitCode = await runCli(
    ['save'],
    {
      cwd: os.tmpdir(),
      write: (line) => lines.push(line),
      readClipboard: async () => '  https://example.com/from-clipboard \n',
      saveArticle: async (options) => {
        calls.push(options);
        return {
          articleDir: '/tmp/articles/demo',
          manifest: { source: { id: 'generic' }, quality: 'good', warnings: [] }
        };
      }
    }
  );

  assert.equal(exitCode, 0);
  assert.equal(calls[0].url, 'https://example.com/from-clipboard');
  assert.equal(lines[0], 'Using URL from clipboard: https://example.com/from-clipboard');
});

test('runCli save rejects a clipboard without a URL', async () => {
  await assert.rejects(
    () => runCli(['save'], {
      cwd: os.tmpdir(),
      write: () => {},
      readClipboard: async () => 'not a url',
      saveArticle: async () => {
        throw new Error('should not be called');
      }
    }),
    /clipboard does not contain an http\(s\) URL/
  );
});

test('runCli --stdout keeps clipboard notice away from stdout', async () => {
  const stdoutLines = [];
  const stderrLines = [];
  const exitCode = await runCli(
    ['save', '--stdout'],
    {
      cwd: os.tmpdir(),
      write: (line) => stdoutLines.push(line),
      writeError: (line) => stderrLines.push(line),
      readClipboard: async () => 'https://example.com/from-clipboard',
      captureArticleMarkdown: async () => ({ markdown: '# Demo\n' })
    }
  );

  assert.equal(exitCode, 0);
  assert.deepEqual(stdoutLines, ['# Demo']);
  assert.deepEqual(stderrLines, ['Using URL from clipboard: https://example.com/from-clipboard']);
});

test('runCli dispatches batch command and reports summary', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-cli-'));
  try {
    const lines = [];
    const calls = [];
    const exitCode = await runCli(['batch', 'urls.txt', '--out', 'articles', '--skip-existing'], {
      cwd: tmp,
      write: (line) => lines.push(line),
      runBatch: async (options) => {
        calls.push(options);
        options.onProgress({
          type: 'item-start',
          index: 1,
          total: 2,
          line: 1,
          url: 'https://example.com/ok'
        });
        options.onProgress({
          type: 'item-done',
          item: {
            line: 1,
            url: 'https://example.com/ok',
            status: 'success',
            articleDir: path.join(options.outDir, 'ok')
          }
        });
        options.onProgress({
          type: 'item-start',
          index: 2,
          total: 2,
          line: 2,
          url: 'https://example.com/fail'
        });
        options.onProgress({
          type: 'item-done',
          item: {
            line: 2,
            url: 'https://example.com/fail',
            status: 'failed',
            error: 'boom'
          }
        });
        return {
          reportPath: path.join(options.outDir, 'batch-report.json'),
          summary: { total: 2, success: 1, skipped: 0, dryRun: 0, failed: 1 },
          items: []
        };
      }
    });

    assert.equal(exitCode, 0);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].listPath, path.join(tmp, 'urls.txt'));
    assert.equal(calls[0].outDir, path.join(tmp, 'articles'));
    assert.equal(calls[0].skipExisting, true);
    assert.deepEqual(lines, [
      '[1/2] https://example.com/ok',
      'success: https://example.com/ok',
      '[2/2] https://example.com/fail',
      'failed: https://example.com/fail',
      '  boom',
      'Batch complete: 2 total, 1 saved, 0 skipped, 0 dry-run, 1 failed',
      `Report: ${path.join(tmp, 'articles', 'batch-report.json')}`
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('runCli starts the local UI server', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-cli-'));
  try {
    const lines = [];
    const calls = [];
    const exitCode = await runCli(['ui', '--port', '4500'], {
      cwd: tmp,
      write: (line) => lines.push(line),
      startUiServer: async (options) => {
        calls.push(options);
        return {
          url: 'http://localhost:4500',
          port: 4500,
          server: {
            close() {}
          }
        };
      }
    });

    assert.equal(exitCode, 0);
    assert.deepEqual(calls, [
      {
        cwd: tmp,
        port: 4500
      }
    ]);
    assert.deepEqual(lines, [
      'article2md UI: http://localhost:4500',
      'Press Ctrl+C to stop.'
    ]);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('runCli starts the MCP server with the requested default out', async () => {
  const calls = [];
  const exitCode = await runCli(['mcp', '--out', '/notes/articles'], {
    cwd: '/base',
    write: () => {},
    startMcpServer: async (options) => {
      calls.push(options);
      return { server: { close() {} } };
    }
  });

  assert.equal(exitCode, 0);
  assert.deepEqual(calls, [{ cwd: '/base', out: '/notes/articles' }]);
});

test('runCli formats common errors with hints', async () => {
  const lines = [];

  await assert.rejects(
    () => runCli(['save', 'https://example.com/article'], {
      write: (line) => lines.push(line),
      saveArticle: async () => {
        throw new Error('Article directory already exists: demo');
      }
    }),
    /Use --force to overwrite/
  );
});
