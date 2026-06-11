# article2md Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a local CLI that archives a public article URL into semantic Markdown with downloaded images and a manifest.

**Architecture:** A Node.js ESM CLI coordinates source detection, browser rendering, Readability extraction, image localization, Markdown conversion, and filesystem output. Small modules isolate URL/source logic, slugging, image handling, conversion, and orchestration.

**Tech Stack:** Node.js, Playwright, Mozilla Readability, JSDOM, Turndown, Node built-in test runner.

---

### Task 1: Project Skeleton

**Files:**
- Create: `package.json`
- Create: `src/index.js`
- Create: `src/cli.js`

- [ ] Add package metadata, CLI bin, dependencies, and test script.
- [ ] Add the executable CLI entrypoint.
- [ ] Add a minimal command dispatcher.
- [ ] Run `npm test`.

### Task 2: Source Registry

**Files:**
- Create: `src/sources/registry.js`
- Test: `test/source-registry.test.js`

- [ ] Write tests for the 12 fixed AI sources and generic fallback.
- [ ] Implement deterministic URL matching.
- [ ] Run source registry tests.

### Task 3: Filesystem Naming

**Files:**
- Create: `src/archive/paths.js`
- Test: `test/paths.test.js`

- [ ] Write tests for slug generation and article output paths.
- [ ] Implement stable, filesystem-safe names.
- [ ] Run path tests.

### Task 4: Image Localization

**Files:**
- Create: `src/archive/images.js`
- Test: `test/images.test.js`

- [ ] Write tests for image URL resolution, extension selection, hash naming, and HTML replacement.
- [ ] Implement image downloading with injectable fetch for tests.
- [ ] Run image tests.

### Task 5: Markdown Conversion

**Files:**
- Create: `src/extract/markdown.js`
- Test: `test/markdown.test.js`

- [ ] Write tests for headings, links, lists, tables, code blocks, and local images.
- [ ] Implement Turndown GFM conversion.
- [ ] Run markdown tests.

### Task 6: Article Extraction

**Files:**
- Create: `src/extract/article.js`
- Test: `test/article.test.js`

- [ ] Write tests around static rendered HTML input.
- [ ] Implement Readability-based extraction and sanity warnings.
- [ ] Run article tests.

### Task 7: Save Orchestration

**Files:**
- Create: `src/archive/save.js`
- Test: `test/save.test.js`

- [ ] Write tests for writing `index.md`, `manifest.json`, `original.html`, and `assets/`.
- [ ] Implement orchestration with injectable renderer/fetcher.
- [ ] Run save tests.

### Task 8: CLI Integration

**Files:**
- Modify: `src/cli.js`
- Modify: `src/index.js`

- [ ] Wire `article2md save <url> --out <dir>`.
- [ ] Print output directory, source id, quality, and warnings.
- [ ] Run full tests.
