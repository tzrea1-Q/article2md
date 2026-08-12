import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { parseCliArgs } from '../src/cli/args.js';
import { loadConfig } from '../src/config.js';

test('parses save command with defaults', () => {
  assert.deepEqual(
    parseCliArgs(['save', 'https://example.com/article']),
    {
      command: 'save',
      url: 'https://example.com/article',
      stdout: false,
      out: 'articles',
      force: false,
      skipExisting: false,
      dryRun: false,
      frontMatter: true,
      imageRetries: 1,
      imageTimeoutMs: 15000
    }
  );
});

test('parses save command options', () => {
  assert.deepEqual(
    parseCliArgs([
      'save',
      'https://example.com/article',
      '--out',
      'E:\\LLMwiki\\articles',
      '--force',
      '--dry-run',
      '--image-retries',
      '2',
      '--image-timeout-ms',
      '5000'
    ]),
    {
      command: 'save',
      url: 'https://example.com/article',
      stdout: false,
      out: 'E:\\LLMwiki\\articles',
      force: true,
      skipExisting: false,
      dryRun: true,
      frontMatter: true,
      imageRetries: 2,
      imageTimeoutMs: 5000
    }
  );
});

test('parses save without a URL for clipboard fallback', () => {
  const noUrl = parseCliArgs(['save']);
  assert.equal(noUrl.command, 'save');
  assert.equal(noUrl.url, null);

  const withOptions = parseCliArgs(['save', '--stdout', '--no-front-matter']);
  assert.equal(withOptions.url, null);
  assert.equal(withOptions.stdout, true);
  assert.equal(withOptions.frontMatter, false);
});

test('parses --stdout and --no-front-matter for save', () => {
  const command = parseCliArgs(['save', 'https://example.com/article', '--stdout', '--no-front-matter']);
  assert.equal(command.stdout, true);
  assert.equal(command.frontMatter, false);
});

test('rejects --stdout with --dry-run', () => {
  assert.throws(
    () => parseCliArgs(['save', 'https://example.com/article', '--stdout', '--dry-run']),
    /Cannot use --stdout with --dry-run/
  );
});

test('rejects --stdout for batch', () => {
  assert.throws(
    () => parseCliArgs(['batch', 'urls.txt', '--stdout']),
    /--stdout is only supported with "save"/
  );
});

test('parses batch command with shared options', () => {
  assert.deepEqual(
    parseCliArgs(['batch', 'urls.txt', '--out', 'E:\\LLMwiki\\articles', '--skip-existing']),
    {
      command: 'batch',
      file: 'urls.txt',
      out: 'E:\\LLMwiki\\articles',
      force: false,
      skipExisting: true,
      dryRun: false,
      frontMatter: true,
      imageRetries: 1,
      imageTimeoutMs: 15000
    }
  );
});

test('batch still requires a url file', () => {
  assert.throws(() => parseCliArgs(['batch']), /Usage: article2md batch/);
  assert.throws(() => parseCliArgs(['batch', '--out', 'articles']), /Usage: article2md batch/);
});

test('parses ui command with port option', () => {
  assert.deepEqual(
    parseCliArgs(['ui', '--port', '4312']),
    {
      command: 'ui',
      port: 4312
    }
  );
});

test('parses mcp command with optional out directory', () => {
  assert.deepEqual(parseCliArgs(['mcp']), { command: 'mcp', out: null });
  assert.deepEqual(parseCliArgs(['mcp', '--out', '/notes/articles']), {
    command: 'mcp',
    out: '/notes/articles'
  });
  assert.throws(() => parseCliArgs(['mcp', '--port', '1']), /Unknown option/);
});

test('parses auth status command', () => {
  assert.deepEqual(parseCliArgs(['auth', 'status']), { command: 'auth', action: 'status' });
});

test('parses auth login command', () => {
  assert.deepEqual(parseCliArgs(['auth', 'login', 'zhihu']), {
    command: 'auth',
    action: 'login',
    profile: 'zhihu'
  });
});

test('parses auth login xiaohongshu command', () => {
  assert.deepEqual(parseCliArgs(['auth', 'login', 'xiaohongshu']), {
    command: 'auth',
    action: 'login',
    profile: 'xiaohongshu'
  });
});

test('parses auth logout command', () => {
  assert.deepEqual(parseCliArgs(['auth', 'logout', 'all']), {
    command: 'auth',
    action: 'logout',
    profile: 'all'
  });
});

test('parses auth logout xiaohongshu command', () => {
  assert.deepEqual(parseCliArgs(['auth', 'logout', 'xiaohongshu']), {
    command: 'auth',
    action: 'logout',
    profile: 'xiaohongshu'
  });
});

test('rejects auth login without profile', () => {
  assert.throws(() => parseCliArgs(['auth', 'login']), /Usage/);
});

test('rejects auth login with unknown profile', () => {
  assert.throws(() => parseCliArgs(['auth', 'login', 'openai']), /zhihu|weixin/);
});

test('rejects force and skip-existing together', () => {
  assert.throws(
    () => parseCliArgs(['save', 'https://example.com/article', '--force', '--skip-existing']),
    /Cannot use --force and --skip-existing together/
  );
});

test('loads default config when no file exists', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-config-'));
  try {
    assert.deepEqual(await loadConfig(tmp), {
      out: 'articles',
      force: false,
      skipExisting: false,
      dryRun: false,
      frontMatter: true,
      imageRetries: 1,
      imageTimeoutMs: 15000
    });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('loads article2md config and ignores unknown keys', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-config-'));
  try {
    await writeFile(
      path.join(tmp, 'article2md.config.json'),
      JSON.stringify({
        out: 'E:\\LLMwiki\\articles',
        skipExisting: true,
        imageRetries: 3,
        unknown: 'ignored'
      }),
      'utf8'
    );

    assert.deepEqual(await loadConfig(tmp), {
      out: 'E:\\LLMwiki\\articles',
      force: false,
      skipExisting: true,
      dryRun: false,
      frontMatter: true,
      imageRetries: 3,
      imageTimeoutMs: 15000
    });

    const raw = await readFile(path.join(tmp, 'article2md.config.json'), 'utf8');
    assert.match(raw, /unknown/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
