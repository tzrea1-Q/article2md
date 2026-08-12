# Contributing

Thanks for helping improve `article2md`.

## Development setup

```bash
npm install
npx playwright install chromium
npm test
```

## Local UI

```bash
npm start
```

The UI defaults to `http://localhost:4312`.

## Pull requests

- Keep changes focused and reviewable.
- Add or update tests when behavior changes.
- Update `README.md` and `README.zh-CN.md` when commands, configuration, or output shape changes.
- Run `npm test` before opening a pull request.
- Do not commit generated article archives, local configuration, browser caches, or `node_modules`.

## Adding a source adapter

Source adapters are the easiest way to contribute — each one makes a whole site archive better. A finished adapter usually touches five places:

1. **Registry** — add the source to `src/sources/registry.js` with its `id`, display `name`, and `domains`. Subdomains match automatically (`medium.com` also matches `blog.medium.com`).
2. **Adapter** — create `src/sources/adapters/<id>.js` and register it in `src/sources/adapters.js`:
   - `articleSelectors`: candidate containers for the article body, most specific first.
   - `removeSelectors`: page chrome to strip (nav, subscribe boxes, share buttons, comments).
   - `metadataSelectors`: `title` / `byline` / `date`. Comma lists are tried one selector at a time, in priority order.
   - optional `prepareElement(element)`: normalize lazy-loaded images (`data-src` → `src`) and similar quirks.
3. **Fixture** — save a trimmed, representative HTML file under `test/fixtures/adapters/<id>.html`. Include realistic noise (masthead, subscribe widget) marked with "should be removed" so tests can assert cleanup.
4. **Tests** — add the source to `test/adapters.test.js` and `test/source-registry.test.js`.
5. **Docs** — add the source to the fixed-source lists in both READMEs and `docs/design.md`.

If the site has a login wall or paywall, also:

- Add an auth profile in `src/browser/session.js` (`domains` + `loginUrl`).
- Add detection in `src/browser/login-wall.js` with a fixture under `test/fixtures/<id>/`. Gate text markers by rendered article length so full articles seen by logged-in users are not misdetected.

Guidelines:

- Preserve article semantics: headings, paragraphs, lists, quotes, tables, code blocks, links, images, and captions.
- Remove only page chrome such as nav, footer, related posts, popups, ads, and comments.
- Prefer conservative cleanup over aggressive rewriting.

## Access boundaries

When working on login-gated sources (e.g. Zhihu, WeChat Official Accounts, Medium), follow this policy:

| Allowed | Forbidden |
|---------|-----------|
| User manually logs in; tool persists and reuses `storageState` | Saving passwords or automating credential entry |
| Archiving pages the logged-in user can already open | Cracking captchas, paywalls, or anti-bot challenges |
| Per-profile sessions on disk under a user-local directory | Sharing/committing session files; cross-site cookie pooling |

Session files live at `~/.article2md/sessions/` by default (override with `ARTICLE2MD_SESSIONS_DIR`). Do not commit them.
