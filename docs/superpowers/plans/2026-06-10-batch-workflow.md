# article2md Batch Workflow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a batch command that archives many public article URLs from a text file, continues after individual failures, and writes a machine-readable batch report.

**Architecture:** Keep single-article archiving in `saveArticle`. Add a focused `runBatch` module that reads a URL list, invokes `saveArticle` sequentially, records per-URL results, and writes `batch-report.json` into the output directory. Extend CLI parsing and dispatch so `article2md batch <file>` reuses the same output, overwrite, dry-run, and image options as `save`.

**Tech Stack:** Node.js ESM, Node built-in `fs/promises`, Node built-in test runner, existing `saveArticle` dependency injection.

---

## Scope

This batch covers:

- `article2md batch <url-file> [options]`
- Blank-line and full-line `#` comment skipping.
- Sequential URL processing.
- Reuse of `saveArticle` and its options.
- Per-URL status values: `success`, `skipped`, `dry-run`, `failed`.
- `batch-report.json` written in the output directory.
- CLI help and README documentation.

This batch does not cover:

- Parallel workers.
- Rate limit scheduling.
- URL discovery from feeds or sitemaps.
- Obsidian frontmatter.
- Retry of entire failed articles.

## Planned Files

- Create `src/batch.js`: URL-list parsing, sequential processing, report generation.
- Create `test/batch.test.js`: direct batch behavior tests using injected `saveArticle`.
- Modify `src/cli/args.js`: parse `batch <file>` and shared options.
- Modify `test/cli-args.test.js`: parser coverage for the new command.
- Modify `src/cli.js`: dispatch `batch` to `runBatch`.
- Modify `test/cli.test.js`: CLI dispatch and help coverage.
- Modify `README.md`: document batch usage and report shape.

---

## Task 1: Batch Module

**Files:**
- Create: `E:\LLMwiki\article2md\src\batch.js`
- Test: `E:\LLMwiki\article2md\test\batch.test.js`

- [ ] **Step 1: Write failing tests for URL file parsing**

```js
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
```

- [ ] **Step 2: Run the test and verify it fails because `src/batch.js` does not exist**

Run: `node --test test/batch.test.js`
Expected: FAIL with module-not-found or missing export.

- [ ] **Step 3: Implement `readBatchUrls`**

```js
import { readFile } from 'node:fs/promises';

export async function readBatchUrls(listPath) {
  const raw = await readFile(listPath, 'utf8');
  return raw
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, url: line.trim() }))
    .filter((entry) => entry.url && !entry.url.startsWith('#'));
}
```

- [ ] **Step 4: Run the parsing test and verify it passes**

Run: `node --test test/batch.test.js`
Expected: PASS for parsing.

- [ ] **Step 5: Write failing tests for sequential processing and report generation**

```js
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
        calls.push(options.url);
        if (options.url.endsWith('/skip')) {
          return { articleDir: path.join(outDir, 'skip'), skipped: true };
        }
        if (options.url.endsWith('/fail')) {
          throw new Error('boom');
        }
        return {
          articleDir: path.join(outDir, 'ok'),
          manifest: { source: { id: 'generic' }, quality: 'good', warnings: [] }
        };
      },
      now: () => new Date('2026-06-10T09:00:00.000Z')
    });

    assert.deepEqual(calls, [
      'https://example.com/ok',
      'https://example.com/skip',
      'https://example.com/fail'
    ]);
    assert.equal(result.summary.total, 3);
    assert.equal(result.summary.success, 1);
    assert.equal(result.summary.skipped, 1);
    assert.equal(result.summary.failed, 1);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
```

- [ ] **Step 6: Run the test and verify it fails because `runBatch` is missing**

Run: `node --test test/batch.test.js`
Expected: FAIL with missing export.

- [ ] **Step 7: Implement `runBatch`**

The implementation must:

- Create `outDir`.
- Call `saveArticle` once per parsed URL.
- Pass `force`, `skipExisting`, `dryRun`, `imageRetries`, `imageTimeoutMs`, and `onProgress`.
- Catch per-URL errors and continue.
- Write `batch-report.json` with `createdAt`, `listPath`, `outDir`, `summary`, and `items`.

- [ ] **Step 8: Run batch tests**

Run: `node --test test/batch.test.js`
Expected: all batch tests PASS.

---

## Task 2: CLI Parser and Dispatch

**Files:**
- Modify: `E:\LLMwiki\article2md\src\cli\args.js`
- Modify: `E:\LLMwiki\article2md\src\cli.js`
- Test: `E:\LLMwiki\article2md\test\cli-args.test.js`
- Test: `E:\LLMwiki\article2md\test\cli.test.js`

- [ ] **Step 1: Write failing parser test**

```js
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
      imageRetries: 1,
      imageTimeoutMs: 15000
    }
  );
});
```

- [ ] **Step 2: Run parser test and verify it fails with unknown command**

Run: `node --test test/cli-args.test.js`
Expected: FAIL on batch parser.

- [ ] **Step 3: Refactor parser to support `save` and `batch`**

Keep one shared option parser for both commands. `save` returns `url`; `batch` returns `file`.

- [ ] **Step 4: Run parser tests**

Run: `node --test test/cli-args.test.js`
Expected: PASS.

- [ ] **Step 5: Write failing CLI dispatch test**

```js
test('runCli dispatches batch command and reports summary', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-cli-'));
  try {
    const lines = [];
    const exitCode = await runCli(['batch', 'urls.txt', '--out', 'articles'], {
      cwd: tmp,
      write: (line) => lines.push(line),
      runBatch: async (options) => ({
        reportPath: path.join(options.outDir, 'batch-report.json'),
        summary: { total: 2, success: 1, skipped: 0, dryRun: 0, failed: 1 },
        items: []
      })
    });

    assert.equal(exitCode, 0);
    assert.match(lines.join('\n'), /Batch complete/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
```

- [ ] **Step 6: Run CLI test and verify it fails because `runCli` lacks batch dispatch**

Run: `node --test test/cli.test.js`
Expected: FAIL on batch dispatch.

- [ ] **Step 7: Implement CLI batch dispatch**

Add `runBatch` dependency injection to `runCli`, resolve the list file and output directory against `cwd`, and print a concise summary plus report path.

- [ ] **Step 8: Run CLI tests**

Run: `node --test test/cli.test.js`
Expected: PASS.

---

## Task 3: Documentation and Full Verification

**Files:**
- Modify: `E:\LLMwiki\article2md\README.md`

- [ ] **Step 1: Update CLI help**

Add:

```text
article2md batch <url-file> [options]
```

and an example:

```powershell
node .\src\index.js batch .\urls.txt --out "E:\LLMwiki\articles" --skip-existing
```

- [ ] **Step 2: Update README**

Document URL file format, batch command, and `batch-report.json` statuses.

- [ ] **Step 3: Run full test suite**

Run: `npm test`
Expected: all tests PASS.

- [ ] **Step 4: Verify help output**

Run: `node .\src\index.js --help`
Expected: help lists both `save` and `batch`.

- [ ] **Step 5: Verify non-network dry-run batch**

Create a temporary URL list and run:

```powershell
node .\src\index.js batch .\tmp-urls.txt --out .\tmp-batch-output --dry-run
```

Expected: `batch-report.json` is written, items use `dry-run` when rendering/extraction succeeds. If the sample URL cannot render, status is `failed` and the report still writes.

## Acceptance Criteria

- `npm test` passes.
- `article2md batch <url-file>` is available in CLI help.
- Batch processing reads URL files, ignores blank lines and full-line comments, and preserves URL fragments.
- Batch processing is sequential and continues after per-URL failures.
- `batch-report.json` is written to the selected output directory.
- Per-URL entries contain source line number, URL, status, and either output metadata or an error message.
- Existing `save` command behavior remains unchanged.
