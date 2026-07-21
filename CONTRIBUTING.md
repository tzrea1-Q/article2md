# Contributing

Thanks for helping improve `article2md`.

## Development Setup

```powershell
npm install
npx playwright install chromium
npm test
```

## Local UI

```powershell
npm start
```

The UI defaults to `http://localhost:4312`.

## Pull Requests

- Keep changes focused and reviewable.
- Add or update tests when behavior changes.
- Update `README.md` when commands, configuration, or output shape changes.
- Run `npm test` before opening a pull request.
- Do not commit generated article archives, local configuration, browser caches, or `node_modules`.

## Source Adapters

When adding or changing a source adapter:

- Add fixture HTML under `test/fixtures/adapters/`.
- Preserve article semantics: headings, paragraphs, lists, quotes, tables, code blocks, links, images, and captions.
- Remove only page chrome such as nav, footer, related posts, popups, ads, and comments.
- Prefer conservative cleanup over aggressive rewriting.

## Access Boundaries

When working on login-gated sources (e.g. Zhihu, WeChat Official Accounts), follow this policy:

| Allowed | Forbidden |
|---------|-----------|
| User manually logs in; tool persists and reuses `storageState` | Saving passwords or automating credential entry |
| Archiving pages the logged-in user can already open | Cracking captchas, paywalls, or anti-bot challenges |
| Per-profile sessions on disk under a user-local directory | Sharing/committing session files; cross-site cookie pooling |

Session files live at `~/.article2md/sessions/` by default (override with `ARTICLE2MD_SESSIONS_DIR`). Do not commit them.
