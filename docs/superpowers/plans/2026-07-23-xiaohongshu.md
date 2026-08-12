# Xiaohongshu Source Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Xiaohongshu as a fixed source with session auth, short-link redirect follow, 图文/长文 adapters, and explicit hard-fail for video notes.

**Architecture:** Extend the existing WeChat/Zhihu pattern: register `xiaohongshu` plus short-link entrance hosts in session/profile resolution; render with `storageState` and redirect follow; detect login wall / verification / video before extract; declare a CSS adapter with lazy-image promotion; wire Referer/cookies and docs/CLI/UI.

**Tech Stack:** Node.js ESM (≥20), Playwright Chromium, JSDOM, Mozilla Readability, Node `node:test`.

## Global Constraints

- First batch: 图文笔记 + 长文 only; video notes hard-fail with clear unsupported message (no cover-only archive).
- Auth: `auth login xiaohongshu` → user-owned `storageState` under `~/.article2md/sessions/xiaohongshu/`; no password storage; no captcha bypass.
- Short links (`xhslink.com`): follow redirects; resolve source/auth using `finalUrl`; load `xiaohongshu` session before render when input is short-link or xhs host.
- ASCII registry name: `Xiaohongshu`; source id: `xiaohongshu`.
- Reuse existing image pipeline (`./assets/`, `preview.html`, cookie filter by URL).
- TDD per task; `npm test` green before each commit.
- Do not handle `xhsdiscover://` or download video streams.

---

## File Structure

| Path | Responsibility |
|------|----------------|
| `src/browser/session.js` | Add `xiaohongshu` profile + short-link host → profile mapping |
| `src/browser/login-wall.js` | Xiaohongshu login / verification heuristics |
| `src/browser/xiaohongshu-note.js` | `detectXiaohongshuVideoNote({ html, url })` |
| `src/sources/registry.js` | Register fixed source `xiaohongshu` |
| `src/sources/adapters/xiaohongshu.js` | Note + 长文 selectors, `prepareElement` |
| `src/sources/adapters.js` | Register adapter |
| `src/archive/save.js` | Video fail; XHS Referer; short-link profile before render |
| `src/cli/args.js`, `src/cli.js`, `src/browser/auth.js` | Allow `xiaohongshu` profile |
| `src/ui/server.js`, `src/ui/public/*` | UI auth for xiaohongshu |
| Docs | README EN/ZH, `docs/design.md` |

---

### Task 1: Session profile + short-link resolution

**Files:**
- Modify: `src/browser/session.js`
- Modify: `test/session.test.js`

**Interfaces:**
- Consumes: existing `AUTH_PROFILES`, `resolveAuthProfile`, `domainMatches`
- Produces:
  - `AUTH_PROFILES.xiaohongshu = { id: 'xiaohongshu', domains: ['xiaohongshu.com'], loginUrl: 'https://www.xiaohongshu.com', entranceDomains: ['xhslink.com'] }`
  - `resolveAuthProfile` returns `xiaohongshu` for `xiaohongshu.com` hosts and `xhslink.com` entrance domains
  - Prefer exporting `AUTH_PROFILE_IDS` from `session.js` for CLI/UI reuse in later tasks

- [ ] **Step 1: Write the failing tests**

```js
test('resolveAuthProfile maps Xiaohongshu and short-link hosts', () => {
  assert.equal(resolveAuthProfile('https://www.xiaohongshu.com/explore/abc'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('https://www.xiaohongshu.com/discovery/item/abc'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('https://xhslink.com/m/abcdef'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('xiaohongshu'), 'xiaohongshu');
});
```

- [ ] **Step 2: Run `node --test test/session.test.js` — expect FAIL**

- [ ] **Step 3: Implement profile + entrance domain matching in `resolveAuthProfile`**

Match `entranceDomains` the same way as `domains` (host equality / subdomain). Keep `PROFILE_IDS` derived from `Object.keys(AUTH_PROFILES)`. Update id allow-list branches that currently hardcode `zhihu || weixin`.

- [ ] **Step 4: Tests PASS; full `npm test` once**

- [ ] **Step 5: Commit**

```bash
git add src/browser/session.js test/session.test.js
git commit -m "feat: add Xiaohongshu auth profile and short-link mapping"
```

---

### Task 2: Registry source `xiaohongshu`

**Files:**
- Modify: `src/sources/registry.js`
- Modify: `test/source-registry.test.js`

**Interfaces:**
- Produces: `{ id: 'xiaohongshu', name: 'Xiaohongshu', domains: ['xiaohongshu.com'], qualityWhenMatched: 'exact-ish' }`

- [ ] **Step 1: Extend registry tests** — add id to ordered list; URL cases for explore + discovery/item; ASCII name `Xiaohongshu`.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Append source to `SOURCES` (after `weixin` is fine)**

Short-link hosts are not registry sources; after redirect, `finalUrl` on `xiaohongshu.com` matches.

- [ ] **Step 4: PASS + commit**

```bash
git add src/sources/registry.js test/source-registry.test.js
git commit -m "feat: register Xiaohongshu fixed source"
```

---

### Task 3: Login-wall + video-note detection

**Files:**
- Modify: `src/browser/login-wall.js`
- Create: `src/browser/xiaohongshu-note.js`
- Create: `test/xiaohongshu-detect.test.js`
- Create fixtures under `test/fixtures/xiaohongshu/`:
  - `login-wall.html`
  - `verify.html`
  - `video-note.html`
  - `image-note-ok.html`

**Interfaces:**
- Produces:
  - `detectLoginWall` handles `authProfile === 'xiaohongshu'` (login → `auth_login`; verify → `manual`)
  - `detectXiaohongshuVideoNote({ html, url }): { isVideo: boolean, reason: string }`

- [ ] **Step 1: Failing tests**

```js
test('detects Xiaohongshu login wall', async () => {
  const html = await readFile(fixture('login-wall.html'), 'utf8');
  const r = detectLoginWall({
    html,
    url: 'https://www.xiaohongshu.com/login',
    authProfile: 'xiaohongshu'
  });
  assert.equal(r.blocked, true);
  assert.equal(r.hint, 'auth_login');
});

test('detects Xiaohongshu verification wall', async () => {
  const html = await readFile(fixture('verify.html'), 'utf8');
  const r = detectLoginWall({
    html,
    url: 'https://www.xiaohongshu.com/explore/1',
    authProfile: 'xiaohongshu'
  });
  assert.equal(r.blocked, true);
  assert.equal(r.hint, 'manual');
});

test('detects video note for hard fail', async () => {
  const html = await readFile(fixture('video-note.html'), 'utf8');
  const r = detectXiaohongshuVideoNote({
    html,
    url: 'https://www.xiaohongshu.com/explore/vid1'
  });
  assert.equal(r.isVideo, true);
});

test('does not mark readable image note as video', async () => {
  const html = await readFile(fixture('image-note-ok.html'), 'utf8');
  const r = detectXiaohongshuVideoNote({
    html,
    url: 'https://www.xiaohongshu.com/explore/note1'
  });
  assert.equal(r.isVideo, false);
});
```

Fixtures: minimal HTML with Chinese login/verify copy or `<video>` primary content vs note text + images.

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement heuristics**

Prefer false negatives on login walls. Video detection should match fixtures clearly.

Video signals (any strong signal):
- `#video-player`, `.player-container video`, or fixture meta marking video note
- `<video>` present and no substantial note-text container

Login signals: `/login` in URL; login CTA copy; empty body + login shell.

Verify signals: captcha / 验证 / 安全检查 style copy (fixture-defined).

- [ ] **Step 4: PASS + commit**

```bash
git add src/browser/login-wall.js src/browser/xiaohongshu-note.js \
  test/xiaohongshu-detect.test.js test/fixtures/xiaohongshu
git commit -m "feat: detect Xiaohongshu login walls and video notes"
```

---

### Task 4: Xiaohongshu adapter + fixtures

**Files:**
- Create: `src/sources/adapters/xiaohongshu.js`
- Create: `test/fixtures/adapters/xiaohongshu-note.html`
- Create: `test/fixtures/adapters/xiaohongshu-article.html`
- Modify: `src/sources/adapters.js`
- Modify: `test/adapters.test.js`

**Interfaces:**
- Produces adapter `id: 'xiaohongshu'` with `articleSelectors` covering note + 长文, `prepareElement` for lazy images, `removeSelectors` for feed/comments/share/login chrome

- [ ] **Step 1: Fixtures + failing adapter tests**

Note fixture: title, author, note text containing `article body paragraph`, carousel `img[data-src]`, noise `should be removed`.

Article fixture: 长文 container with same body phrase + noise.

Tests:
- `getAdapterIds()` includes `xiaohongshu`
- `applyAdapter` on note fixture: matched, body kept, noise gone, `data-src` promoted
- `applyAdapter` on article fixture: matched + body

Because two HTML fixtures share one adapter id, either add dedicated tests (do not rely on `fixtureName(sourceId)` alone) or use filenames `xiaohongshu-note.html` / `xiaohongshu-article.html` with explicit reads.

- [ ] **Step 2: FAIL**

- [ ] **Step 3: Implement adapter** (selectors may be refined against real HTML in smoke; fixtures define the contract)

```js
export const adapter = {
  id: 'xiaohongshu',
  articleSelectors: [
    '#detail-desc',
    '.note-content',
    '.article-content',
    'article',
    'main'
  ],
  removeSelectors: [
    'nav', 'footer', 'aside',
    '[class*="comment" i]',
    '[class*="recommend" i]',
    '[class*="share" i]',
    '[class*="login" i]'
  ],
  metadataSelectors: {
    title: 'h1, #detail-title, .title',
    byline: '.author, .username, [class*="author" i]',
    date: 'time, .date'
  },
  prepareElement(element) {
    element.querySelectorAll('img[data-src]').forEach((img) => {
      const dataSrc = img.getAttribute('data-src');
      if (dataSrc) img.setAttribute('src', dataSrc);
    });
  }
};
```

- [ ] **Step 4: PASS + commit**

```bash
git add src/sources/adapters.js src/sources/adapters/xiaohongshu.js \
  test/adapters.test.js test/fixtures/adapters/xiaohongshu-note.html \
  test/fixtures/adapters/xiaohongshu-article.html
git commit -m "feat: add Xiaohongshu source adapter"
```

---

### Task 5: Wire `saveArticle` (video fail, Referer, short-link session)

**Files:**
- Modify: `src/archive/save.js`
- Create: `test/save-xiaohongshu.test.js`

**Interfaces:**
- Consumes: `resolveAuthProfile` (incl. short links), `detectLoginWall`, `detectXiaohongshuVideoNote`
- Behavior:
  1. `authProfile = resolveAuthProfile(url)` (short link → xiaohongshu before render)
  2. `renderPage(url, { authProfile })` — Playwright follows redirects; `finalUrl` is canonical
  3. Existing login-wall handling (messages work for xiaohongshu via profile interpolation)
  4. If `detectXiaohongshuVideoNote` → throw error matching `/video notes are not supported/i`
  5. `identifySource(finalUrl)` for manifest (canonical host)
  6. Image headers: Referer `https://www.xiaohongshu.com/` when profile/source is xiaohongshu

- [ ] **Step 1: Failing injected-render tests**

```js
test('fails clearly on Xiaohongshu video notes', async () => {
  await assert.rejects(
    () => saveArticle({
      url: 'https://www.xiaohongshu.com/explore/v1',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.xiaohongshu.com/explore/v1',
        title: 'Video',
        html: videoNoteHtml,
        authProfile: 'xiaohongshu',
        usedSession: true
      })
    }),
    /video notes are not supported/i
  );
});

test('login wall without session asks for auth login xiaohongshu', async () => {
  await assert.rejects(
    () => saveArticle({
      url: 'https://xhslink.com/m/abc',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.xiaohongshu.com/login',
        title: '登录',
        html: loginWallHtml,
        authProfile: 'xiaohongshu',
        usedSession: false
      })
    }),
    /auth login xiaohongshu/i
  );
});

test('forwards Xiaohongshu Referer to image fetch', async () => {
  // spy fetchBinary headers.Referer === 'https://www.xiaohongshu.com/'
});
```

- [ ] **Step 2: FAIL**

- [ ] **Step 3: Implement wiring in `save.js` / `buildImageHeaders`**

Order after render: login-wall → (weixin expired unchanged) → **video note check when profile is xiaohongshu** → extract.

- [ ] **Step 4: `npm test` PASS + commit**

```bash
git add src/archive/save.js test/save-xiaohongshu.test.js
git commit -m "feat: wire Xiaohongshu video fail and image Referer"
```

---

### Task 6: CLI + auth.js allow `xiaohongshu`

**Files:**
- Modify: `src/cli/args.js`
- Modify: `src/cli.js` (help text)
- Modify: `src/browser/auth.js` (error strings listing profiles)
- Modify: `test/cli-args.test.js`
- Modify: `test/auth-cli.test.js` if profile allow-list hardcoded

**Interfaces:**
- `auth login xiaohongshu` / `logout xiaohongshu` parse successfully
- Help lists `xiaohongshu`

- [ ] **Step 1: Failing parse tests for `xiaohongshu`**

- [ ] **Step 2–4: Replace hardcoded `zhihu|weixin` checks with `AUTH_PROFILE_IDS` (or `Object.keys(AUTH_PROFILES)`) from `session.js`**

- [ ] **Step 5: Commit**

```bash
git add src/cli/args.js src/cli.js src/browser/auth.js src/browser/session.js \
  test/cli-args.test.js test/auth-cli.test.js
git commit -m "feat: allow xiaohongshu in auth CLI"
```

---

### Task 7: Local UI auth for Xiaohongshu

**Files:**
- Modify: `src/ui/server.js` (LOGIN_PROFILES / AUTH_PROFILES sets)
- Modify: `src/ui/public/index.html`, `app.js`, `i18n.js` (and `styles.css` if needed)
- Modify: `test/ui-auth.test.js`

**Interfaces:**
- UI can login/logout/status `xiaohongshu` via same `/api/auth/*` + confirm flow

- [ ] **Step 1: Extend UI auth tests with profile `xiaohongshu`**

- [ ] **Step 2–4: Add buttons + i18n (en + zh); prefer shared profile list from `session.js`**

- [ ] **Step 5: Commit**

```bash
git add src/ui/server.js src/ui/public/index.html src/ui/public/app.js \
  src/ui/public/i18n.js src/ui/public/styles.css test/ui-auth.test.js
git commit -m "feat: add Xiaohongshu session controls to local UI"
```

---

### Task 8: Documentation

**Files:**
- Modify: `README.md`, `README.zh-CN.md`, `docs/design.md`

**Interfaces:** none

- [ ] **Step 1: Document**

  - Fixed source Xiaohongshu
  - `auth login xiaohongshu`
  - Short-link follow (`xhslink.com`)
  - Video notes unsupported
  - Manual smoke checklist (canonical note + short link)

- [ ] **Step 2: `npm test` (docs test) + commit**

```bash
git add README.md README.zh-CN.md docs/design.md
git commit -m "docs: document Xiaohongshu source and session auth"
```

---

## Spec Coverage Checklist

| Spec requirement | Task |
|------------------|------|
| Source + ASCII name | 2 |
| Short-link → profile before render + finalUrl identify | 1, 5 |
| Auth login/status/logout + UI | 6, 7 |
| Login wall / verification | 3, 5 |
| Video hard-fail | 3, 5 |
| Adapter 图文 + 长文 + lazy images | 4 |
| Referer / cookies / preview.html (existing pipeline) | 5 |
| Docs | 8 |

## Out of Plan

- Video download, App schemes, shop/live pages, captcha automation
- Live DOM discovery beyond fixtures (manual smoke may refine selectors in a follow-up commit within Task 4/5 if smoke fails)
