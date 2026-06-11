# article2md Usability and Stability Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make `article2md` easier to use daily and more stable across fixed AI article sources while preserving semantic fidelity.

**Architecture:** Keep the current small-module Node.js design. Add usability features at the CLI boundary, stability features inside extraction/image/archive modules, and source-specific behavior through a dedicated adapter layer with fixture-based regression tests.

**Tech Stack:** Node.js ESM, Playwright, Mozilla Readability, JSDOM, Turndown, Node built-in test runner.

---

## Priority Roadmap

### P0: Daily Usability

The next release should make one-command use pleasant and predictable:

- Better CLI help and examples.
- Sensible default output directory.
- `--force`, `--skip-existing`, and `--dry-run`.
- Clear progress output for render, extract, download images, write files.
- Friendly failure messages with next-action hints.
- Optional `article2md.config.json` for default output path and behavior.

### P1: Stability and Recovery

The second layer should make failure modes boring:

- Retry image downloads with timeout.
- Continue archiving when non-critical images fail.
- Track failed, skipped, and successful assets separately.
- Detect suspiciously short output, missing title, missing images, and broken local image paths.
- Preserve a structured `diagnostics.json` when extraction quality is weak.

### P2: Source-Specific Adapters

The third layer should improve semantic fidelity for priority AI sources:

- Add source adapter interface.
- Start with `anthropic`, `openai`, `huggingface`, `lilian_weng`, and `simon_willison`.
- Each adapter should define article selectors, noise selectors, metadata selectors, and image/caption handling rules.
- Every adapter needs one static fixture test and one optional live smoke target.

### P3: Batch Workflow

After single-link behavior is stable:

- Add `article2md batch urls.txt --out articles`.
- Support resume behavior.
- Generate `batch-report.json`.
- Avoid re-downloading existing successful articles by default.

### P4: Knowledge Base Polish

Once capture quality is steady:

- Add YAML frontmatter for Obsidian.
- Support tags by source.
- Add backlinks to original URL.
- Add optional `README.md` index per archive folder.

---

## File Structure Changes

Planned files:

- Create `src/config.js`: load defaults from `article2md.config.json`.
- Create `src/cli/args.js`: parse commands and options.
- Create `src/cli/progress.js`: consistent progress and warning output.
- Create `src/sources/adapters.js`: adapter registry and fallback adapter.
- Create `src/sources/adapters/anthropic.js`: Anthropic cleanup rules.
- Create `src/sources/adapters/openai.js`: OpenAI cleanup rules.
- Create `src/sources/adapters/huggingface.js`: Hugging Face cleanup rules.
- Create `src/quality/checks.js`: semantic fidelity and output checks.
- Create `src/archive/diagnostics.js`: write diagnostics when warnings exist.
- Create `test/fixtures/`: static HTML fixtures for deterministic tests.
- Create `test/quality.test.js`: quality check coverage.
- Create `test/cli-args.test.js`: CLI behavior coverage.
- Create `test/adapters.test.js`: source adapter coverage.
- Modify `src/cli.js`: use config, parser, progress, and new options.
- Modify `src/archive/save.js`: add overwrite/resume behavior, quality checks, diagnostics.
- Modify `src/archive/images.js`: add timeout, retry, and richer result states.
- Modify `README.md`: update usage examples and troubleshooting.

---

## Task 1: CLI Argument and Config Layer

**Files:**
- Create: `E:\LLMwiki\article2md\src\cli\args.js`
- Create: `E:\LLMwiki\article2md\src\config.js`
- Test: `E:\LLMwiki\article2md\test\cli-args.test.js`
- Modify: `E:\LLMwiki\article2md\src\cli.js`

- [ ] **Step 1: Write failing tests for CLI parsing**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCliArgs } from '../src/cli/args.js';

test('parses save command with defaults', () => {
  assert.deepEqual(
    parseCliArgs(['save', 'https://example.com/article']),
    {
      command: 'save',
      url: 'https://example.com/article',
      out: 'articles',
      force: false,
      skipExisting: false,
      dryRun: false
    }
  );
});

test('parses save command options', () => {
  assert.deepEqual(
    parseCliArgs(['save', 'https://example.com/article', '--out', 'E:\\LLMwiki\\articles', '--force', '--dry-run']),
    {
      command: 'save',
      url: 'https://example.com/article',
      out: 'E:\\LLMwiki\\articles',
      force: true,
      skipExisting: false,
      dryRun: true
    }
  );
});

test('rejects force and skip-existing together', () => {
  assert.throws(
    () => parseCliArgs(['save', 'https://example.com/article', '--force', '--skip-existing']),
    /Cannot use --force and --skip-existing together/
  );
});
```

- [ ] **Step 2: Run test to verify it fails**

Run:

```powershell
npm test -- test/cli-args.test.js
```

Expected: fail with missing `src/cli/args.js`.

- [ ] **Step 3: Implement minimal parser and config loader**

Add `parseCliArgs(argv)` with the exact shape tested above. Add `loadConfig(cwd)` that returns `{ out: 'articles' }` when no config file exists and merges JSON config when present.

- [ ] **Step 4: Wire `src/cli.js` to the parser**

Use parser output to call `saveArticle({ url, outDir, force, skipExisting, dryRun })`.

- [ ] **Step 5: Verify**

Run:

```powershell
npm test -- test/cli-args.test.js
node .\src\index.js --help
```

Expected: parser tests pass and help lists `--out`, `--force`, `--skip-existing`, and `--dry-run`.

---

## Task 2: Overwrite, Resume, and Dry Run Behavior

**Files:**
- Modify: `E:\LLMwiki\article2md\src\archive\save.js`
- Test: `E:\LLMwiki\article2md\test\save.test.js`

- [ ] **Step 1: Write failing tests**

Add tests that verify:

- Existing article directory fails by default.
- `skipExisting: true` returns `{ skipped: true }` without rewriting files.
- `force: true` overwrites existing output.
- `dryRun: true` returns planned paths and does not write files.

- [ ] **Step 2: Run tests to verify failure**

Run:

```powershell
npm test -- test/save.test.js
```

Expected: fail because current `saveArticle` does not support these options.

- [ ] **Step 3: Implement behavior**

Add `force`, `skipExisting`, and `dryRun` options to `saveArticle`. Check `paths.articleDir` before writing. Never delete unrelated paths; only overwrite files inside the computed article directory.

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- test/save.test.js
```

Expected: all save tests pass.

---

## Task 3: Progress and Friendly Errors

**Files:**
- Create: `E:\LLMwiki\article2md\src\cli\progress.js`
- Modify: `E:\LLMwiki\article2md\src\cli.js`
- Test: `E:\LLMwiki\article2md\test\progress.test.js`

- [ ] **Step 1: Write failing tests for progress formatting**

Test that progress messages are stable:

```text
[1/4] Rendering page
[2/4] Extracting article
[3/4] Downloading images
[4/4] Writing archive
```

- [ ] **Step 2: Implement progress helper**

Expose `createProgressReporter(write)` with `step(current, total, label)`, `warning(message)`, and `done(result)`.

- [ ] **Step 3: Wire into CLI**

Use the reporter around save orchestration without changing core save behavior.

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- test/progress.test.js
node .\src\index.js save "https://www.anthropic.com/research/building-effective-agents" --out ".\smoke-output" --force
```

Expected: progress messages appear and archive succeeds.

---

## Task 4: Image Download Reliability

**Files:**
- Modify: `E:\LLMwiki\article2md\src\archive\images.js`
- Test: `E:\LLMwiki\article2md\test\images.test.js`

- [ ] **Step 1: Write failing tests**

Add tests for:

- Retry once after a transient image download error.
- Mark permanent failures in `failedImages`.
- Keep original image URL in HTML when download fails.
- Timeout error message includes the image URL.

- [ ] **Step 2: Implement retry and timeout**

Add options:

```js
{
  imageRetries: 1,
  imageTimeoutMs: 15000
}
```

Return:

```js
{
  images: [],
  failedImages: [],
  warnings: []
}
```

- [ ] **Step 3: Verify**

Run:

```powershell
npm test -- test/images.test.js
```

Expected: all image tests pass.

---

## Task 5: Source Adapter Interface

**Files:**
- Create: `E:\LLMwiki\article2md\src\sources\adapters.js`
- Create: `E:\LLMwiki\article2md\src\sources\adapters\anthropic.js`
- Create: `E:\LLMwiki\article2md\src\sources\adapters\openai.js`
- Create: `E:\LLMwiki\article2md\src\sources\adapters\huggingface.js`
- Modify: `E:\LLMwiki\article2md\src\extract\article.js`
- Test: `E:\LLMwiki\article2md\test\adapters.test.js`

- [ ] **Step 1: Write failing adapter tests**

Use fixture HTML snippets that include article content plus navigation/footer/promo blocks. Verify adapter cleanup removes known noise while preserving body content and images.

- [ ] **Step 2: Implement adapter contract**

Each adapter exports:

```js
export const adapter = {
  id: 'anthropic',
  articleSelector: 'article, main',
  removeSelectors: ['nav', 'footer', '[aria-label="Breadcrumb"]'],
  metadataSelectors: {
    title: 'h1',
    byline: '[rel="author"], .author',
    date: 'time'
  }
};
```

- [ ] **Step 3: Apply adapter before Readability fallback**

For matched sources, clean the DOM with adapter rules, then pass cleaned HTML into Readability. If adapter extraction is too short, fall back to the current generic path and add a warning.

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- test/adapters.test.js test/article.test.js
```

Expected: adapter and generic extraction tests pass.

---

## Task 6: Quality Checks and Diagnostics

**Files:**
- Create: `E:\LLMwiki\article2md\src\quality\checks.js`
- Create: `E:\LLMwiki\article2md\src\archive\diagnostics.js`
- Modify: `E:\LLMwiki\article2md\src\archive\save.js`
- Test: `E:\LLMwiki\article2md\test\quality.test.js`
- Test: `E:\LLMwiki\article2md\test\save.test.js`

- [ ] **Step 1: Write failing quality tests**

Verify warnings for:

- Text length below threshold.
- No local images when original article HTML had images.
- Broken local image path in Markdown.
- Missing title.
- Link count drops to zero when source HTML had links.

- [ ] **Step 2: Implement quality checker**

Expose:

```js
export function evaluateArchiveQuality({ article, markdown, localizedHtml, images, failedImages }) {
  return {
    quality: 'exact-ish',
    warnings: [],
    metrics: {
      textLength: 0,
      imageCount: 0,
      failedImageCount: 0,
      linkCount: 0
    }
  };
}
```

- [ ] **Step 3: Write diagnostics on warnings**

When warnings exist, write `diagnostics.json` next to `manifest.json` with metrics, warnings, and failed image details.

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- test/quality.test.js test/save.test.js
```

Expected: quality tests pass and `saveArticle` writes diagnostics only when needed.

---

## Task 7: Batch Command

**Files:**
- Create: `E:\LLMwiki\article2md\src\batch.js`
- Modify: `E:\LLMwiki\article2md\src\cli.js`
- Test: `E:\LLMwiki\article2md\test\batch.test.js`

- [ ] **Step 1: Write failing batch tests**

Test a URL file with comments, blank lines, two valid URLs, and one invalid URL. Verify the report includes `success`, `failed`, and `skipped` entries.

- [ ] **Step 2: Implement batch runner**

Expose `runBatch({ inputPath, outDir, saveArticle })`. Process sequentially first for simpler logs and less pressure on article sites.

- [ ] **Step 3: Add CLI command**

Support:

```powershell
node .\src\index.js batch .\urls.txt --out E:\LLMwiki\articles --skip-existing
```

- [ ] **Step 4: Verify**

Run:

```powershell
npm test -- test/batch.test.js
```

Expected: batch tests pass.

---

## Task 8: Obsidian-Friendly Markdown

**Files:**
- Modify: `E:\LLMwiki\article2md\src\extract\markdown.js`
- Modify: `E:\LLMwiki\article2md\src\archive\save.js`
- Test: `E:\LLMwiki\article2md\test\markdown.test.js`
- Test: `E:\LLMwiki\article2md\test\save.test.js`

- [ ] **Step 1: Write failing tests for frontmatter**

Verify `index.md` begins with:

```yaml
---
title: "Article Title"
source: "anthropic"
url: "https://example.com/article"
captured: "2026-06-10T08:00:00.000Z"
quality: "exact-ish"
---
```

- [ ] **Step 2: Implement frontmatter helper**

Add `withFrontmatter(markdown, manifest)` and keep body Markdown unchanged.

- [ ] **Step 3: Verify**

Run:

```powershell
npm test -- test/markdown.test.js test/save.test.js
```

Expected: Markdown tests pass and frontmatter is present.

---

## Task 9: Documentation and Smoke Matrix

**Files:**
- Modify: `E:\LLMwiki\article2md\README.md`
- Create: `E:\LLMwiki\article2md\docs\smoke-matrix.md`

- [ ] **Step 1: Update README**

Document:

- `save`
- `batch`
- config file
- quality levels
- common failures
- source support policy

- [ ] **Step 2: Add smoke matrix**

Track live smoke URLs for:

- Anthropic
- OpenAI
- Google DeepMind
- Hugging Face
- Lilian Weng
- Simon Willison

- [ ] **Step 3: Verify docs**

Run:

```powershell
npm test
node .\src\index.js --help
```

Expected: tests pass and CLI help matches README examples.

---

## Recommended Execution Order

1. Task 1: CLI Argument and Config Layer.
2. Task 2: Overwrite, Resume, and Dry Run Behavior.
3. Task 3: Progress and Friendly Errors.
4. Task 4: Image Download Reliability.
5. Task 6: Quality Checks and Diagnostics.
6. Task 5: Source Adapter Interface.
7. Task 8: Obsidian-Friendly Markdown.
8. Task 7: Batch Command.
9. Task 9: Documentation and Smoke Matrix.

This order improves daily use first, then extraction confidence, then source-specific fidelity, then batch scale.

## Acceptance Criteria

- `npm test` passes.
- `node .\src\index.js --help` documents all supported commands and options.
- Anthropic smoke archive succeeds with `quality: exact-ish`.
- At least three fixed-source adapters have fixture coverage.
- Failed image downloads no longer fail the whole archive.
- `manifest.json` includes quality metrics and warnings.
- `diagnostics.json` appears only when warnings exist.
- README has copy-pasteable PowerShell commands.
