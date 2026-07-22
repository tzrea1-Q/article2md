# WeChat + Zhihu Sources with User Session Auth

## Goal

Extend `article2md` so high-quality Chinese platform articles—primarily **WeChat Official Accounts** (`mp.weixin.qq.com`) and **Zhihu** columns/articles—can be archived with quality close to what the user sees in their own browser. Login-gated pages are handled by **reusing the user's manually established Playwright `storageState`**, not by bypassing access controls.

## Product Decisions

- First-batch sources: **WeChat** and **Zhihu** (both).
- Auth UX: explicit `auth login` (headed browser, user logs in once); archive reuses saved session.
- Success bar: approach browser-parity for content the user is entitled to view; no password storage, no automated captcha/paywall bypass.
- Existing English fixed sources and anonymous public-page flow remain unchanged.

## Policy Boundary

Replace absolute “never touch login” wording with:

| Allowed | Forbidden |
|---------|-----------|
| User manually logs in; tool persists and reuses `storageState` | Saving passwords or automating credential entry |
| Archiving pages the logged-in user can already open | Cracking captchas, paywalls, or anti-bot challenges |
| Per-profile sessions on disk under a user-local directory | Sharing/committing session files; cross-site cookie pooling |

Update `README.md`, `README.zh-CN.md`, `CONTRIBUTING.md`, and `docs/design.md` to match.

## Auth Profiles and Storage

| Profile | Domains | Login entry |
|---------|---------|-------------|
| `zhihu` | `zhihu.com`, `zhuanlan.zhihu.com` | `https://www.zhihu.com/signin` |
| `weixin` | `mp.weixin.qq.com` | Target article or WeChat MP shell; session mainly for verification / image context |

Default session root (not under `articles/`):

```text
~/.article2md/sessions/
  zhihu/storageState.json
  zhihu/meta.json
  weixin/storageState.json
  weixin/meta.json
```

Override with env `ARTICLE2MD_SESSIONS_DIR`. Session files are sensitive; document that they must not be committed.

`meta.json` records at least `savedAt` and matched hostnames.

## CLI and UI

### CLI

- `article2md auth login <zhihu|weixin>` — headed Chromium; user completes login; confirm (Enter / UI button) → write `storageState`
- `article2md auth status` — which profiles exist and when saved
- `article2md auth logout <zhihu|weixin|all>` — delete session files

Ordinary archive / batch commands auto-attach session by URL profile when present.

### UI

Settings area: login Zhihu / login WeChat / status / logout. Same session module as CLI. Archive failures caused by a login wall should surface a clear “go login” action.

### Out of first batch

- Mid-archive auto-popup login (`--login` can be a later optional)
- CDP attach to an already-running Chrome
- Manual cookie paste import

## Browser / Render Changes

New layout under `src/browser/`:

| Module | Role |
|--------|------|
| `render.js` | Archive entry `renderPage(url, options)` |
| `session.js` | Resolve profile; read/write/delete `storageState` |
| `auth.js` | Headed login flow for `auth` commands only |
| `login-wall.js` | Heuristic login/verification wall detection |

`renderPage` options: `sourceId` / `authProfile`, `storageStatePath`, `headless` (default `true`; auth forces `false`), `timeoutMs`.

Flow:

1. Resolve auth profile from URL / source id → `zhihu` | `weixin` | `null`.
2. If profile has on-disk state → `browser.newContext({ storageState, ... })`; else anonymous context.
3. `goto` → soft `networkidle` → scroll for lazy content (keep current behavior).
4. Return `{ finalUrl, title, html, authProfile, usedSession }`.
5. Use a realistic desktop Chrome user-agent constant (replace the obvious `article2md/0.1` bot UA for these paths; prefer one shared realistic UA for all renders once changed).

Non-WeChat/Zhihu URLs keep today’s anonymous headless behavior.

### Images

Image request headers follow the matched source, not only session state:

- **Cookies**: attach when `usedSession` is true (same context cookies as render).
- **WeChat Referer**: always `https://mp.weixin.qq.com/` for `weixin` articles (anti-hotlink), whether or not a session was used.
- **Zhihu Referer**: article page URL for `zhihu` articles.

Single image failures remain warnings, not whole-article failure.

## Login Wall Detection

Run after render, before extraction. Prefer false negatives over false positives on short legitimate articles.

**Zhihu — strong signals (any → blocked):**

- Redirect / URL contains `/signin`
- Empty article body plus known login chrome (selectors + copy such as login-to-read prompts, `.SignFlow`, etc.)
- Obvious “please log in” interstitial shell

**WeChat — different baseline (most articles work without login):**

- “环境异常” / complete-verification interstitial → `blocked` with `hint: 'manual'` (user completes verification via `auth login weixin` headed session, then retry)
- Missing `#js_content` plus error shell → blocked
- Title present but no `#js_content` alone → warning only; escalate if verification copy is also present

Result shape: `{ blocked, reason, hint: 'auth_login' | 'retry' | 'manual' }`, recorded in diagnostics / manifest warnings.

`saveArticle` behavior:

- Wall + no session → `failed` + instruct `auth login <profile>`
- Wall + session used → `failed` + instruct re-login (expired session)
- WeChat expired link page → `failed` + expired-link message

## Source Registry and Adapters

### Registry

| id | Domains | Path notes |
|----|---------|------------|
| `zhihu` | `zhihu.com`, `zhuanlan.zhihu.com` | v1 focus: `/p/` and zhuanlan articles; answer URLs identifiable, weaker adapter / `needs-review` OK |
| `weixin` | `mp.weixin.qq.com` | `/s` article links |

`authProfile` aligns with `sourceId` for these two.

### Zhihu adapter

- Article selectors: Post/RichText containers (validated against fixtures)
- Remove: sidebar, recommendations, comments, share chrome, leftover login modals
- Metadata: title, author, date
- v1 depth: **columns/articles**; answers best-effort

### WeChat adapter

- Body: `#js_content` (required)
- Remove: bottom promo, follow QR, toolbars
- Metadata: `#activity-name`, `#js_name`, publish time / meta
- Normalize `data-src` → `src` before the image pipeline
- Clear failure when the page is an expired/invalid share link

### Quality mapping

| Situation | Quality |
|-----------|---------|
| Matched source + adequate body | `exact-ish` |
| Matched source but thin body / many missing images | `needs-review` |
| Login wall without usable session | `failed` |
| Session present but still looks like wall | `failed` |
| WeChat link expired | `failed` |

## Priority Within First Batch

1. **P0** Zhihu column/article + session auth  
2. **P0** WeChat article + session/image Referer + verification detection  
3. **P1** Deeper Zhihu answer support (after P0 ships)

Also register domain-level fixed sources even if adapter polish follows immediately in the same effort (adapters are in scope for P0).

## Testing

| Kind | Scope |
|------|--------|
| Unit | Profile resolution, session IO, login-wall heuristics on HTML fixtures |
| Adapter | WeChat + Zhihu column fixtures → title/body selectors |
| Manual / local smoke | Headed `auth login` (not in CI) |
| Regression | Existing adapter + registry tests stay green |

## Acceptance Criteria

- `auth login|status|logout` work for `zhihu` and `weixin`.
- Archiving a public WeChat article extracts `#js_content` and localizes images with correct Referer when needed.
- Archiving a Zhihu column/article with a valid saved session extracts title and body when the page is readable in that session.
- Login-wall without session fails with an actionable `auth login` message.
- Expired WeChat links fail with an expired-link message.
- Anonymous archive of existing fixed sources still works; `npm test` passes.
- Docs state the user-session policy boundary.

## Non-Goals (This Spec)

- Supporting every Chinese media site (少数派, 掘金, etc.)
- Full Zhihu answer / question thread fidelity
- WeChat search / non-`mp.weixin.qq.com` hosts
- Automated captcha solving or shared/team session vaults
