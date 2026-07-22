# WeChat + Zhihu Session Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add WeChat (`mp.weixin.qq.com`) and Zhihu column/article sources with user-owned Playwright `storageState` sessions so login-gated pages can be archived without bypassing access controls.

**Architecture:** Introduce per-profile session storage under `~/.article2md/sessions/`, explicit `auth login|status|logout` CLI (and UI wrappers), session-aware `renderPage`, login-wall heuristics before extraction, and declarative adapters for `weixin` / `zhihu`. Image downloads gain source-aware Referer and optional session cookies.

**Tech Stack:** Node.js ESM (≥20), Playwright Chromium, JSDOM, Mozilla Readability, Node built-in `node:test`.

## Global Constraints

- User-owned sessions only: never store passwords; never automate credential entry or captcha solving.
- Session files live outside `articles/`; default `~/.article2md/sessions/`; override via `ARTICLE2MD_SESSIONS_DIR`.
- Do not bypass paywalls or anti-bot challenges; reuse only what the user’s headed login produced.
- Keep existing anonymous archive path working for all current fixed sources.
- ASCII source `name` values in the registry (e.g. `Zhihu`, `Weixin`).
- v1 Zhihu depth: columns/articles (`zhuanlan` / `/p/`); answers best-effort / `needs-review` OK.
- No mid-archive auto-login popup in v1; fail with actionable `auth login` guidance.
- TDD: write failing tests before implementation in each task; run `npm test` before each commit.

---

## File Structure

| Path | Responsibility |
|------|----------------|
| `src/browser/user-agent.js` | Shared realistic Chrome UA string |
| `src/browser/session.js` | Auth profiles, paths, read/write/delete/status |
| `src/browser/login-wall.js` | Detect Zhihu login / WeChat verification / expired WeChat |
| `src/browser/auth.js` | Headed `login` flow writing `storageState` |
| `src/browser/render.js` | Session-aware page render (modify) |
| `src/sources/registry.js` | Register `zhihu`, `weixin` |
| `src/sources/adapters/zhihu.js` | Zhihu column/article selectors |
| `src/sources/adapters/weixin.js` | WeChat `#js_content` selectors |
| `src/sources/adapters.js` | Register new adapters; optional `prepareElement` |
| `src/archive/images.js` | Referer + Cookie-aware `fetchBinary` |
| `src/archive/save.js` | Wire render options, wall check, image headers |
| `src/cli/args.js` | Parse `auth` subcommands |
| `src/cli.js` | Dispatch auth; help text |
| `src/ui/server.js` | `/api/auth/*` endpoints |
| `src/ui/public/*` | Session status + login/logout controls |
| Docs | Policy wording in README(s), CONTRIBUTING, `docs/design.md` |

---

### Task 1: Session storage module

**Files:**
- Create: `src/browser/session.js`
- Create: `test/session.test.js`

**Interfaces:**
- Consumes: `node:fs/promises`, `node:os`, `node:path`, `process.env.ARTICLE2MD_SESSIONS_DIR`
- Produces:
  - `AUTH_PROFILES`: `{ zhihu: { id, domains, loginUrl }, weixin: { id, domains, loginUrl } }`
  - `resolveAuthProfile(urlOrSourceId: string): 'zhihu' | 'weixin' | null`
  - `getSessionsDir(): string`
  - `getStorageStatePath(profileId: string): string`
  - `getMetaPath(profileId: string): string`
  - `readStorageState(profileId: string): Promise<object | null>`
  - `writeStorageState(profileId: string, state: object, meta?: object): Promise<void>`
  - `deleteStorageState(profileId: string | 'all'): Promise<void>`
  - `listSessionStatus(): Promise<Array<{ id, present, savedAt: string | null, path }>>`

- [ ] **Step 1: Write the failing test**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  resolveAuthProfile,
  getSessionsDir,
  writeStorageState,
  readStorageState,
  deleteStorageState,
  listSessionStatus
} from '../src/browser/session.js';

test('resolveAuthProfile maps Zhihu and Weixin URLs and source ids', () => {
  assert.equal(resolveAuthProfile('https://zhuanlan.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://www.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://mp.weixin.qq.com/s/abc'), 'weixin');
  assert.equal(resolveAuthProfile('zhihu'), 'zhihu');
  assert.equal(resolveAuthProfile('weixin'), 'weixin');
  assert.equal(resolveAuthProfile('https://openai.com/blog/x'), null);
});

test('write/read/delete storageState under ARTICLE2MD_SESSIONS_DIR', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'article2md-sessions-'));
  const previous = process.env.ARTICLE2MD_SESSIONS_DIR;
  process.env.ARTICLE2MD_SESSIONS_DIR = root;

  try {
    assert.equal(getSessionsDir(), root);
    assert.equal(await readStorageState('zhihu'), null);

    await writeStorageState('zhihu', { cookies: [{ name: 'z', value: '1' }], origins: [] });
    const state = await readStorageState('zhihu');
    assert.equal(state.cookies[0].name, 'z');

    const status = await listSessionStatus();
    assert.equal(status.find((s) => s.id === 'zhihu').present, true);
    assert.match(status.find((s) => s.id === 'zhihu').savedAt, /^\d{4}-/);

    await deleteStorageState('zhihu');
    assert.equal(await readStorageState('zhihu'), null);
  } finally {
    if (previous === undefined) delete process.env.ARTICLE2MD_SESSIONS_DIR;
    else process.env.ARTICLE2MD_SESSIONS_DIR = previous;
    await rm(root, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/session.test.js`  
Expected: FAIL (module or exports missing)

- [ ] **Step 3: Write minimal implementation**

Implement `src/browser/session.js`:

- Default sessions dir: `path.join(os.homedir(), '.article2md', 'sessions')`
- Profiles:
  - `zhihu`: domains `zhihu.com`, `zhuanlan.zhihu.com`; loginUrl `https://www.zhihu.com/signin`
  - `weixin`: domains `mp.weixin.qq.com`; loginUrl `https://mp.weixin.qq.com/`
- `resolveAuthProfile`: if value is `zhihu`/`weixin` return it; else parse URL, strip `www.`, match domain (same rules as registry `domainMatches`)
- `writeStorageState`: mkdir profile dir; write `storageState.json`; write `meta.json` with `{ savedAt: ISO, hostnames: profile.domains }`
- `deleteStorageState('all')`: delete both profile dirs

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test test/session.test.js`  
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/browser/session.js test/session.test.js
git commit -m "feat: add auth session storage helpers"
```

---

### Task 2: Login-wall and expired-link detection

**Files:**
- Create: `src/browser/login-wall.js`
- Create: `test/login-wall.test.js`
- Create: `test/fixtures/login-wall/zhihu-signin.html`
- Create: `test/fixtures/login-wall/zhihu-ok.html`
- Create: `test/fixtures/login-wall/weixin-verify.html`
- Create: `test/fixtures/login-wall/weixin-expired.html`
- Create: `test/fixtures/login-wall/weixin-ok.html`

**Interfaces:**
- Consumes: none (pure HTML/URL heuristics)
- Produces:
  - `detectLoginWall({ html, url, authProfile }): { blocked: boolean, reason: string, hint: 'auth_login' | 'retry' | 'manual' | null }`
  - `detectWeixinExpired({ html, url }): { expired: boolean, reason: string }`

- [ ] **Step 1: Write fixtures + failing tests**

Fixtures (minimal):

- `zhihu-signin.html`: body with class `SignFlow` and text `登录后查看完整内容`
- `zhihu-ok.html`: article with `.Post-RichText` and long paragraph
- `weixin-verify.html`: text `环境异常` and `完成验证后即可继续访问`, no `#js_content`
- `weixin-expired.html`: text like `该内容已被发布者删除` or `链接已过期`, no `#js_content`
- `weixin-ok.html`: `#activity-name`, `#js_content` with paragraph

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { detectLoginWall, detectWeixinExpired } from '../src/browser/login-wall.js';

const dir = path.join(import.meta.dirname, 'fixtures', 'login-wall');

test('detects Zhihu sign-in interstitial', async () => {
  const html = await readFile(path.join(dir, 'zhihu-signin.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://www.zhihu.com/signin?next=%2Fp%2F1',
    authProfile: 'zhihu'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'auth_login');
});

test('does not block readable Zhihu article HTML', async () => {
  const html = await readFile(path.join(dir, 'zhihu-ok.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://zhuanlan.zhihu.com/p/1',
    authProfile: 'zhihu'
  });
  assert.equal(result.blocked, false);
});

test('detects WeChat verification page as manual hint', async () => {
  const html = await readFile(path.join(dir, 'weixin-verify.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://mp.weixin.qq.com/s/abc',
    authProfile: 'weixin'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'manual');
});

test('detects expired WeChat link', async () => {
  const html = await readFile(path.join(dir, 'weixin-expired.html'), 'utf8');
  const result = detectWeixinExpired({ html, url: 'https://mp.weixin.qq.com/s/abc' });
  assert.equal(result.expired, true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test test/login-wall.test.js`  
Expected: FAIL

- [ ] **Step 3: Implement `login-wall.js`**

Rules (prefer false negatives):

**Zhihu `blocked` if any:**
- `url` includes `/signin`
- HTML matches `/SignFlow/` or Chinese login-to-read phrases AND article body selectors (`.Post-RichText`, `.RichText`, `article`) have under 80 chars of text

**Weixin `blocked` if:**
- HTML includes `环境异常` or `完成验证后即可继续访问`

**Weixin expired if:**
- Missing `#js_content` AND HTML matches deletion/expiry phrases (`已被发布者删除`, `链接已过期`, `内容不存在`, etc.)

Return `{ blocked: false, reason: '', hint: null }` when clear.

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add src/browser/login-wall.js test/login-wall.test.js test/fixtures/login-wall
git commit -m "feat: detect Zhihu login walls and WeChat blocks"
```

---

### Task 3: Register Zhihu and Weixin sources

**Files:**
- Modify: `src/sources/registry.js`
- Modify: `test/source-registry.test.js`

**Interfaces:**
- Consumes: existing `identifySource` / `SOURCES`
- Produces: sources `zhihu` (`Zhihu`) and `weixin` (`Weixin`) with `qualityWhenMatched: 'exact-ish'`

- [ ] **Step 1: Extend failing expectations in `test/source-registry.test.js`**

Add ids `zhihu`, `weixin` to the ordered list (after `qbitai` is fine).

Add cases:

```js
['https://zhuanlan.zhihu.com/p/123456', 'zhihu'],
['https://www.zhihu.com/p/123456', 'zhihu'],
['https://mp.weixin.qq.com/s/abcdef', 'weixin'],
['https://mp.weixin.qq.com/s?__biz=x&mid=1&idx=1&sn=y', 'weixin']
```

Assert ASCII names: `Zhihu`, `Weixin`.

- [ ] **Step 2: Run test — expect FAIL**

Run: `node --test test/source-registry.test.js`

- [ ] **Step 3: Add sources to `SOURCES` in `registry.js`**

```js
{
  id: 'zhihu',
  name: 'Zhihu',
  domains: ['zhihu.com'],
  qualityWhenMatched: 'exact-ish'
},
{
  id: 'weixin',
  name: 'Weixin',
  domains: ['mp.weixin.qq.com'],
  qualityWhenMatched: 'exact-ish'
}
```

Use only `zhihu.com` so `zhuanlan.zhihu.com` matches via existing subdomain logic (`host.endsWith('.zhihu.com')`).

- [ ] **Step 4: Run tests — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add src/sources/registry.js test/source-registry.test.js
git commit -m "feat: register Zhihu and Weixin fixed sources"
```

---

### Task 4: Zhihu and Weixin adapters

**Files:**
- Create: `src/sources/adapters/zhihu.js`
- Create: `src/sources/adapters/weixin.js`
- Create: `test/fixtures/adapters/zhihu.html`
- Create: `test/fixtures/adapters/weixin.html`
- Modify: `src/sources/adapters.js`
- Modify: `test/adapters.test.js`

**Interfaces:**
- Consumes: existing `applyAdapter` / `getAdapter`
- Produces: adapters `zhihu`, `weixin`; optional `prepareElement(element)` hook called from `applyAdapter` after clone, before removeNoise

- [ ] **Step 1: Write fixtures and extend adapter tests**

`zhihu.html`: include `.Post-RichText` body with `article body paragraph`, noise nav/aside with `should be removed`, `h1` title, author node.

`weixin.html`:

```html
<h1 id="activity-name">Weixin Title</h1>
<div id="js_name">Example Account</div>
<em id="publish_time">2026-01-01</em>
<div id="js_content">
  <p>article body paragraph</p>
  <img data-src="https://example.com/a.png" src="">
</div>
<div class="qr_code_pc">should be removed</div>
```

Update `getAdapterIds()` expectation to include `zhihu`, `weixin`.

Add loop coverage for both ids (same assertions as existing adapters).

Add WeChat-specific test: after `applyAdapter`, `img[src]` should be the promoted `data-src` URL (requires `prepareElement`).

- [ ] **Step 2: Run tests — expect FAIL**

- [ ] **Step 3: Implement adapters + `prepareElement` support**

`zhihu.js`:

```js
export const adapter = {
  id: 'zhihu',
  articleSelectors: ['.Post-RichText', '.RichText', 'article', 'main'],
  removeSelectors: [
    'nav', 'footer', 'header', 'aside',
    '[class*="Comment" i]', '[class*="recommend" i]',
    '[class*="Share" i]', '.SignFlow'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '[class*="Author" i], .UserLink, meta[itemprop="author"]',
    date: 'time, [class*="Time" i]'
  }
};
```

`weixin.js`:

```js
export const adapter = {
  id: 'weixin',
  articleSelectors: ['#js_content'],
  removeSelectors: [
    '.qr_code_pc', '#js_pc_qr_code', '.rich_media_tool',
    '#js_tags', '.reward_area'
  ],
  metadataSelectors: {
    title: '#activity-name',
    byline: '#js_name',
    date: '#publish_time, em#publish_time, #publish_time span'
  },
  prepareElement(element) {
    element.querySelectorAll('img[data-src]').forEach((img) => {
      const dataSrc = img.getAttribute('data-src');
      if (dataSrc) img.setAttribute('src', dataSrc);
    });
  }
};
```

In `applyAdapter`, after `cloneNode`:

```js
if (typeof adapter.prepareElement === 'function') {
  adapter.prepareElement(element);
}
```

Register both adapters in `ADAPTERS`.

- [ ] **Step 4: Run `node --test test/adapters.test.js` — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add src/sources/adapters.js src/sources/adapters/zhihu.js src/sources/adapters/weixin.js \
  test/adapters.test.js test/fixtures/adapters/zhihu.html test/fixtures/adapters/weixin.html
git commit -m "feat: add Zhihu and Weixin source adapters"
```

---

### Task 5: Session-aware render + shared UA

**Files:**
- Create: `src/browser/user-agent.js`
- Modify: `src/browser/render.js`
- Create: `test/render-options.test.js`

**Interfaces:**
- Consumes: `session.readStorageState`, `session.resolveAuthProfile`
- Produces:
  - `DEFAULT_USER_AGENT` string (desktop Chrome)
  - `renderPage(url, { timeoutMs, authProfile, storageStatePath, headless })`
  - `resolveRenderSession({ url, authProfile, storageState })`
  - Return from `renderPage`: `{ finalUrl, title, html, authProfile, usedSession }`

- [ ] **Step 1: Write failing tests for session resolution helper**

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRenderSession } from '../src/browser/render.js';

test('resolveRenderSession marks usedSession when profile and state exist', () => {
  assert.deepEqual(
    resolveRenderSession({
      url: 'https://zhuanlan.zhihu.com/p/1',
      storageState: { cookies: [], origins: [] }
    }),
    { authProfile: 'zhihu', usedSession: true }
  );

  assert.deepEqual(
    resolveRenderSession({ url: 'https://openai.com/x', storageState: null }),
    { authProfile: null, usedSession: false }
  );
});
```

Keep live Playwright smoke manual (not CI).

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement**

`user-agent.js`:

```js
export const DEFAULT_USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
```

`render.js` changes:

1. Import `DEFAULT_USER_AGENT`, `resolveAuthProfile`, `readStorageState`
2. Export `resolveRenderSession` as above
3. Resolve profile; load state from `storageStatePath` (JSON file) or `readStorageState(profile)`
4. `chromium.launch({ headless: headless !== false })`
5. `browser.newContext({ viewport, userAgent: DEFAULT_USER_AGENT, storageState: state || undefined })`
6. Return `authProfile` + `usedSession: Boolean(state)`

Do not change scroll / networkidle behavior.

- [ ] **Step 4: Run relevant tests + `npm test` — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add src/browser/user-agent.js src/browser/render.js test/render-options.test.js
git commit -m "feat: render pages with optional storageState session"
```

---

### Task 6: Auth CLI (`login` / `status` / `logout`)

**Files:**
- Create: `src/browser/auth.js`
- Modify: `src/cli/args.js`
- Modify: `src/cli.js`
- Modify: `test/cli-args.test.js`
- Create: `test/auth-cli.test.js`

**Interfaces:**
- Consumes: Playwright, `session.*`, readline
- Produces:
  - `runAuthLogin(profileId, { confirm?: () => Promise<void>, write? })`
  - `runAuthStatus({ write })`
  - `runAuthLogout(target)`
  - CLI: `auth login <zhihu|weixin>`, `auth status`, `auth logout <zhihu|weixin|all>`

- [ ] **Step 1: Failing CLI parse tests**

```js
assert.deepEqual(parseCliArgs(['auth', 'status']), { command: 'auth', action: 'status' });
assert.deepEqual(parseCliArgs(['auth', 'login', 'zhihu']), {
  command: 'auth',
  action: 'login',
  profile: 'zhihu'
});
assert.deepEqual(parseCliArgs(['auth', 'logout', 'all']), {
  command: 'auth',
  action: 'logout',
  profile: 'all'
});
assert.throws(() => parseCliArgs(['auth', 'login']), /Usage/);
assert.throws(() => parseCliArgs(['auth', 'login', 'openai']), /zhihu|weixin/);
```

- [ ] **Step 2: Run `node --test test/cli-args.test.js` — expect FAIL**

- [ ] **Step 3: Implement parse + auth runner + cli dispatch**

`parseCliArgs`: if `command === 'auth'`, parse action; validate profiles.

`auth.js` `runAuthLogin`:

1. Validate profile
2. `chromium.launch({ headless: false })`
3. `newContext` + `newPage` with `DEFAULT_USER_AGENT`
4. `goto(AUTH_PROFILES[profile].loginUrl)`
5. `write('Log in in the opened browser, then press Enter here...')`
6. `await confirm()` (default: readline question)
7. `const state = await context.storageState()`
8. `await writeStorageState(profile, state)`
9. Close browser; print saved path

`runCli`: branch on `command.command === 'auth'`.

Update `printHelp` with auth usage.

- [ ] **Step 4: Tests PASS**

- [ ] **Step 5: Commit**

```bash
git add src/browser/auth.js src/cli/args.js src/cli.js test/cli-args.test.js test/auth-cli.test.js
git commit -m "feat: add auth login/status/logout CLI"
```

---

### Task 7: Wire `saveArticle` + image headers

**Files:**
- Modify: `src/archive/save.js`
- Modify: `src/archive/images.js`
- Modify: `src/browser/session.js` (add `cookieHeaderFromStorageState` if needed)
- Create: `test/save-auth.test.js`

**Interfaces:**
- Consumes: `detectLoginWall`, `detectWeixinExpired`, `resolveAuthProfile`, render return fields
- Produces: early hard errors with actionable messages; `localizeImages` accepts per-request headers

- [ ] **Step 1: Write failing tests**

`save-auth.test.js` with injected `renderPage`:

```js
test('throws actionable error when Zhihu login wall and no session', async () => {
  await assert.rejects(
    () => saveArticle({
      url: 'https://zhuanlan.zhihu.com/p/1',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.zhihu.com/signin',
        title: '登录',
        html: zhihuSigninHtml,
        authProfile: 'zhihu',
        usedSession: false
      })
    }),
    /auth login zhihu/i
  );
});

test('throws expired-link error for WeChat expiry page', async () => {
  await assert.rejects(
    () => saveArticle({
      url: 'https://mp.weixin.qq.com/s/x',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://mp.weixin.qq.com/s/x',
        title: '微信公众平台',
        html: weixinExpiredHtml,
        authProfile: 'weixin',
        usedSession: false
      })
    }),
    /expired|过期|删除/i
  );
});
```

Also test that `localizeImages` forwards `Referer` via injected `fetchBinary`.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement wiring**

In `saveArticle`:

```js
const authProfile = resolveAuthProfile(url);
const rendered = await renderPage(url, { authProfile });
```

Then run `detectLoginWall` / `detectWeixinExpired` and throw actionable errors per spec (session expired vs missing session vs WeChat expiry).

`localizeImages` / `defaultFetchBinary`: accept `headers`; use `DEFAULT_USER_AGENT`.

From `saveArticle`, set:

- Weixin: `Referer: https://mp.weixin.qq.com/`
- Zhihu: `Referer: finalUrl`
- If `rendered.usedSession`: add `Cookie` from `cookieHeaderFromStorageState(state)`

- [ ] **Step 4: `npm test` PASS**

- [ ] **Step 5: Commit**

```bash
git add src/archive/save.js src/archive/images.js src/browser/session.js test/save-auth.test.js
git commit -m "feat: enforce login walls and source image headers"
```

---

### Task 8: Local UI auth endpoints and controls

**Files:**
- Modify: `src/ui/server.js`
- Modify: `src/ui/public/app.js`
- Modify: `src/ui/public/i18n.js`
- Modify: `src/ui/public/index.html`
- Create: `test/ui-auth.test.js`

**Interfaces:**
- Consumes: `listSessionStatus`, `runAuthLogin`, `deleteStorageState`
- Produces:
  - `GET /api/auth/status` → `{ ok, sessions }`
  - `POST /api/auth/logout` body `{ profile: 'zhihu'|'weixin'|'all' }`
  - `POST /api/auth/login` body `{ profile }` — headed login on local machine

- [ ] **Step 1: Failing server tests with injected auth deps**

Extend `createUiServer` options: `listSessionStatus`, `runAuthLogin`, `deleteStorageState`.

Test status/logout without launching browser. Login endpoint stubs `runAuthLogin`.

- [ ] **Step 2: Run — expect FAIL**

- [ ] **Step 3: Implement API + minimal UI**

Settings section:

- Show session present/savedAt for Zhihu / Weixin
- Buttons: Login Zhihu, Login Weixin, Logout each / all
- On archive error matching `/auth login/`, show guidance to log in

i18n keys for en + zh.

- [ ] **Step 4: Tests PASS**

- [ ] **Step 5: Commit**

```bash
git add src/ui/server.js src/ui/public/app.js src/ui/public/i18n.js src/ui/public/index.html test/ui-auth.test.js
git commit -m "feat: expose auth session controls in local UI"
```

---

### Task 9: Documentation and policy wording

**Files:**
- Modify: `README.md`
- Modify: `README.zh-CN.md`
- Modify: `CONTRIBUTING.md`
- Modify: `docs/design.md`

**Interfaces:** none

- [ ] **Step 1: Update docs**

Required copy points:

1. Fixed sources now include Zhihu and Weixin (note adapters).
2. New `auth` commands with examples.
3. Policy: user-owned `storageState` allowed; no password storage; no bypass of captcha/paywall.
4. Session path `~/.article2md/sessions/` + `ARTICLE2MD_SESSIONS_DIR`.
5. CONTRIBUTING: replace absolute “do not bypass logins” with the allowed/forbidden table from the spec.
6. `docs/design.md`: scope paragraph matches policy; list new sources.

Manual smoke checklist (document, do not automate in CI):

```text
1. article2md auth login zhihu
2. article2md auth status
3. article2md save "https://zhuanlan.zhihu.com/p/..." --out ./articles
4. article2md save "https://mp.weixin.qq.com/s/..." --out ./articles
5. article2md auth logout all
```

- [ ] **Step 2: Commit**

```bash
git add README.md README.zh-CN.md CONTRIBUTING.md docs/design.md
git commit -m "docs: document WeChat/Zhihu sources and session auth policy"
```

---

## Spec Coverage Checklist

| Spec requirement | Task |
|------------------|------|
| Auth profiles + `~/.article2md/sessions` | 1 |
| `auth login/status/logout` | 6 |
| Policy docs update | 9 |
| Session-aware render + realistic UA | 5 |
| Login-wall + WeChat expiry | 2, 7 |
| Registry `zhihu` / `weixin` | 3 |
| Adapters + `data-src` promote | 4 |
| Image Referer (+ cookies when session) | 7 |
| UI session controls | 8 |
| No mid-archive auto-login | 6/7 (errors only) |
| Answers best-effort only | 4 |

## Out of Plan (explicit)

- CDP attach to running Chrome
- Cookie paste import
- Deep Zhihu answer threads
- CI headed login tests
- Other Chinese sites (少数派, 掘金, …)
