# Xiaohongshu Source Support Design

## Goal

Extend `article2md` so **Xiaohongshu (小红书)** 图文笔记 and 长文 can be archived with user-owned Playwright `storageState`, including **short-link follow** (`xhslink.com` → canonical note/article URL). Video notes fail explicitly. Approach matches the existing WeChat/Zhihu session-auth architecture.

## Product Decisions

- First batch content: **image notes (图文)** and **long articles (长文)** — both.
- Auth: explicit `auth login xiaohongshu` (headed manual login → persist `storageState` → archive reuses session).
- Short links: Playwright follows redirects; source/auth resolution uses **`finalUrl`**.
- Video notes: **hard fail** with a clear unsupported message (no cover-only archive).
- Reuse existing policy: user-owned sessions only; no password storage; no captcha bypass.

## Fixed Source and Short-Link Entrances

| id | name | domains |
|----|------|---------|
| `xiaohongshu` | Xiaohongshu | `xiaohongshu.com` (incl. `www` / subdomains) |

Short-link / share hosts are **entrances**, not separate sources:

| Host | Behavior |
|------|----------|
| `xhslink.com` | `goto` with redirect follow in the same browser context |
| Other share shells discovered in implementation | Same follow-to-canonical behavior if needed |

**Identification timing**

1. If the input URL is a known short-link host (or `xiaohongshu.com`), set `authProfile = xiaohongshu` **before** render so session cookies apply.
2. After render, run `identifySource(finalUrl)` / profile checks on the **canonical** URL.
3. Do not treat App private schemes (`xhsdiscover://`) as in-scope; only `http(s)`.

**Canonical path expectations (v1, refine with fixtures)**

- Image notes: e.g. `/explore/{id}`, `/discovery/item/{id}` (allow multiple patterns).
- Long articles: paths or DOM structures that indicate article/长文 layout (adapter distinguishes note vs article).
- Video notes: detect and fail before body extraction.

`authProfile` aligns with source id: `xiaohongshu`.

Session files:

```text
~/.article2md/sessions/xiaohongshu/storageState.json
~/.article2md/sessions/xiaohongshu/meta.json
```

Override root via `ARTICLE2MD_SESSIONS_DIR` (unchanged).

## Auth CLI and UI

Extend existing auth surface:

- `article2md auth login xiaohongshu`
- `article2md auth status` / `auth logout xiaohongshu|all`
- Local UI: login / logout / status for Xiaohongshu; same deferred-confirm pattern as Zhihu/Weixin (`POST /api/auth/login` + confirm).

Login entry URL: `https://www.xiaohongshu.com` (or the stable login entry discovered during implementation).

Archive / batch auto-attach session when profile resolves to `xiaohongshu` (including short links).

## Login Wall, Verification, Video Detection

Extend `login-wall.js` (or sibling detectors) for profile `xiaohongshu`.

**Login wall → `blocked`, `hint: auth_login`**

- Redirect / URL indicates sign-in.
- Empty article body plus login chrome (selectors + copy such as login-to-view).
- No session → instruct `auth login xiaohongshu`.
- Session used but still looks like wall → instruct re-login (expired session).

**Human verification / risk control → `blocked`, `hint: manual`**

- Captcha / environment check interstitial.
- User completes verification via headed `auth login xiaohongshu`, then retries.
- No automated captcha solving.

**Video note → hard `failed` (not login wall)**

Detect before extraction when the main content is a video note, e.g.:

- Primary `<video>` / site video-note container without a 图文/长文 body, and/or
- Meta / structure marking note type as video (validate with fixtures).

Error message must state clearly that **Xiaohongshu video notes are not supported** in this version. Do not archive cover-only stubs.

## Adapter and Media

Single source id `xiaohongshu` with one adapter (internal branching OK):

| Kind | Article selectors | Remove | Metadata |
|------|-------------------|--------|----------|
| Image note | Title + description/正文容器 (fixture-driven) | Feed, comments, bottom bar, share chrome, login modals | title, author, date |
| Long article | Article / 长文 main container | Above + side TOC / promo | title, author, date |

`prepareElement`:

- Promote lazy images (`data-src`, `srcset`, site-specific attrs) to downloadable `src`.
- Keep content images from carousels; drop only reliably identifiable chrome icons.

**Image pipeline (existing behavior)**

- Download into `assets/`; Markdown emits `<img src="./assets/...">`.
- Write `preview.html`.
- Referer: `https://www.xiaohongshu.com/` or the note page URL (choose by anti-hotlink smoke).
- When session used, attach cookies filtered by image URL (`cookieHeaderFromStorageState`).
- Single image failure → warning, not whole-article failure.

## Quality Mapping

| Situation | Quality |
|-----------|---------|
| Matched source + adequate 长文 body, or note with title + text + (preferably) images | `exact-ish` |
| Thin body / many missing images | `needs-review` |
| Login wall / verification / video note | `failed` with actionable or explicit unsupported message |

## Testing

| Kind | Scope |
|------|--------|
| Unit | Profile resolution for `xiaohongshu.com` + `xhslink.com`; login-wall; video hard-fail; adapter fixtures (note + 长文) |
| Manual smoke | Headed `auth login xiaohongshu`; one canonical note URL; one short link (not in CI) |
| Regression | Existing suite stays green |

## Acceptance Criteria

1. After `auth login xiaohongshu`, archiving a 图文笔记 and a 长文 yields usable Markdown, local images, and `preview.html`.
2. A short link (`xhslink.com`) follows to a canonical page and archives when the note/article is supported.
3. Video notes fail with an explicit unsupported message.
4. Login wall without session fails with `auth login xiaohongshu` guidance.
5. `npm test` passes; docs list Xiaohongshu source, auth profile, short-link follow, and video non-support.

## Non-Goals (This Spec)

- Downloading video streams or live content
- App private URL schemes
- Product cards / shop pages as “articles”
- Automated captcha solving or shared session vaults
- Cover-only stubs for video notes
