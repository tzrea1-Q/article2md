# Roadmap

This roadmap tracks where article2md is heading. Items move up when users ask for them — open an issue if something here matters to you.

## v0.4 (current)

- Medium and Substack sources with session auth, member-wall/paywall detection
- Bot-challenge detection with a manual-login recovery path
- Community templates and a source-adapter contribution guide

## v0.3

- MCP server — `article2md mcp` exposes `save_article` / `read_article` / `auth_status` over stdio, so agents like Cursor, Claude Code, and Claude Desktop can archive articles mid-conversation.

## v0.2

- Xiaohongshu source with session auth
- YAML front matter in `index.md` for Obsidian/Logseq
- `--stdout` mode for LLM pipelines
- Clipboard URL fallback (`article2md save` with no arguments)
- npm distribution (`npm install -g article2md`)

## v0.5 (next)

- **Single-file export** — `--single-file` writing one `.md` beside your notes instead of a folder, with images inlined or kept remote.
- **More sources** — driven by [source requests](https://github.com/tzrea1-Q/article2md/issues/new?template=source_request.yml) from users.

## Later

- Clipboard watch mode: keep the tool running, archive every article URL you copy
- RSS/Atom feed input for `batch`
- EPUB / PDF export
- Obsidian plugin wrapping the local UI
- Browser extension companion (send current tab to a running `article2md ui`)
- Full-text search across an archive directory

## Non-goals

- Storing passwords or automating logins
- Bypassing captchas, paywalls, or anti-bot systems
- Cloud service — article2md stays local-first
