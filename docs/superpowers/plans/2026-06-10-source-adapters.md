# article2md Source Adapters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve semantic fidelity for priority AI sources by adding source-specific cleanup and metadata adapters before the generic Readability fallback.

**Architecture:** Add a source adapter registry keyed by source id. `saveArticle` already identifies the source, then passes the source id into `extractArticle`. `extractArticle` applies adapter cleanup on a cloned DOM before Readability, records adapter metadata, and falls back to the existing generic path when no adapter matches.

**Tech Stack:** Node.js ESM, JSDOM, Mozilla Readability, Node built-in test runner.

---

## Scope

This batch covers:

- Adapter contract and registry.
- Priority adapters: `anthropic`, `openai`, `huggingface`, `lilian_weng`, `simon_willison`.
- Fixture tests for adapter cleanup.
- Extraction tests proving adapter metadata and fallback behavior.
- Manifest field showing which adapter was used.
- ASCII source names in registry to avoid mojibake in terminals and manifests.

This batch does not cover:

- Live smoke matrix for every source.
- Batch command.
- Obsidian frontmatter.
- Deep per-site browser interaction or login handling.

## Planned Files

- Create `src/sources/adapters.js`: adapter registry, lookup, and DOM cleanup helpers.
- Create `src/sources/adapters/anthropic.js`
- Create `src/sources/adapters/openai.js`
- Create `src/sources/adapters/huggingface.js`
- Create `src/sources/adapters/lilian-weng.js`
- Create `src/sources/adapters/simon-willison.js`
- Create `test/fixtures/adapters/*.html`
- Create `test/adapters.test.js`
- Modify `src/extract/article.js`: accept `sourceId`, apply adapter before Readability.
- Modify `src/archive/save.js`: pass source id and store adapter info in manifest.
- Modify `src/sources/registry.js`: use ASCII names for Chinese sources.
- Modify `README.md`: document adapter-backed sources.

---

## Task 1: Adapter Contract and Fixtures

**Files:**
- Create: `E:\LLMwiki\article2md\src\sources\adapters.js`
- Create: `E:\LLMwiki\article2md\test\fixtures\adapters\anthropic.html`
- Create: `E:\LLMwiki\article2md\test\fixtures\adapters\openai.html`
- Create: `E:\LLMwiki\article2md\test\fixtures\adapters\huggingface.html`
- Create: `E:\LLMwiki\article2md\test\fixtures\adapters\lilian-weng.html`
- Create: `E:\LLMwiki\article2md\test\fixtures\adapters\simon-willison.html`
- Test: `E:\LLMwiki\article2md\test\adapters.test.js`

- [ ] Write failing tests for `getAdapter(sourceId)` and `applyAdapter(document, adapter)`.
- [ ] Verify known adapters remove nav/footer/promo/signup/comment noise.
- [ ] Verify headings, paragraphs, links, code blocks, figures, images, and captions survive.
- [ ] Verify unknown sources return `null` and leave DOM unchanged.

## Task 2: Implement Priority Adapters

**Files:**
- Create adapter modules under `src/sources/adapters/`
- Modify `src/sources/adapters.js`

- [ ] Implement a small adapter object per source:

```js
export const adapter = {
  id: 'anthropic',
  articleSelectors: ['article', 'main'],
  removeSelectors: ['nav', 'footer', 'script', 'style', '[aria-label="Breadcrumb"]'],
  metadataSelectors: {
    title: 'h1',
    byline: '[rel="author"], .author',
    date: 'time'
  }
};
```

- [ ] Keep selectors conservative; remove obvious chrome only.
- [ ] Run adapter tests.

## Task 3: Extraction Integration

**Files:**
- Modify: `E:\LLMwiki\article2md\src\extract\article.js`
- Test: `E:\LLMwiki\article2md\test\article.test.js`

- [ ] Add `sourceId` option to `extractArticle({ html, url, sourceId })`.
- [ ] Apply matching adapter before Readability.
- [ ] Return:

```js
adapter: {
  id: 'anthropic',
  matched: true
}
```

- [ ] Preserve generic behavior when no adapter matches.
- [ ] Add a warning if adapter cleanup produces short text and generic fallback is used.

## Task 4: Save and Manifest Integration

**Files:**
- Modify: `E:\LLMwiki\article2md\src\archive\save.js`
- Test: `E:\LLMwiki\article2md\test\save.test.js`

- [ ] Pass `source.id` into `extractArticle`.
- [ ] Include `adapter` in `manifest.json`.
- [ ] Include adapter metadata in `diagnostics.json` when warnings exist.
- [ ] Preserve existing manifest compatibility.

## Task 5: Registry Name Cleanup and Docs

**Files:**
- Modify: `E:\LLMwiki\article2md\src\sources\registry.js`
- Modify: `E:\LLMwiki\article2md\README.md`
- Test: `E:\LLMwiki\article2md\test\source-registry.test.js`

- [ ] Change `jiqizhixin` name to `Jiqizhixin`.
- [ ] Change `qbitai` name to `QbitAI`.
- [ ] Add tests for ASCII source names.
- [ ] Update README to distinguish adapter-backed sources from generic fixed-source detection.

## Acceptance Criteria

- `npm test` passes.
- `test/adapters.test.js` proves all five priority adapters clean fixture pages.
- Existing generic extraction tests still pass.
- Real Anthropic smoke archive remains `quality: exact-ish`.
- Manifest includes adapter info for Anthropic smoke output.
- Unknown sources still use generic extraction without adapter metadata claiming a match.
