# Changelog

All notable changes to this project will be documented in this file.

The format follows the spirit of Keep a Changelog, and this project uses semantic versioning once tagged releases begin.

## Unreleased

### Added

- `published` in the front matter: the publication time, for sources whose page gives one.
- `article2md/page`: `extractFromPage(document, url)` extracts an article inside a page that is already open, such as an Electron window or a browser extension, without jsdom or Playwright.
- Adapter for League of Legends China news (`lol.qq.com/news/`).

## 0.4.0 - 2026-08-13

### Added

- Medium and Substack fixed sources with dedicated adapters, member-wall/paywall detection, and session auth (`auth login medium` / `auth login substack`).
- Bot-challenge detection: pages like Cloudflare "Just a moment…" now fail with an actionable error (log in via `auth login <profile>` to reuse a verified session) instead of being archived as if they were articles.
- Issue templates (bug, feature, source adapter request), a pull request template, and a step-by-step adapter guide in CONTRIBUTING.md.

### Changed

- Adapter metadata selectors with comma lists are now tried in priority order, fixing wrong titles when a site masthead `<h1>` appears before the article title (e.g. Substack).
- The local UI renders login/logout controls dynamically from the auth profile registry, so new sources need no UI changes.
- The release workflow publishes to npm via OIDC trusted publishing; no token secret required.

## 0.3.0 - 2026-08-13

### Added

- MCP server: `article2md mcp` exposes `save_article`, `read_article`, and `auth_status` tools over stdio, so MCP clients like Cursor, Claude Code, and Claude Desktop can archive articles mid-conversation. `--out` sets the default output directory (`~` is expanded); tool calls can override it.

## 0.2.0 - 2026-08-12

### Added

- Xiaohongshu (小红书) source with session auth, short-link support, and image/long-article note adapters.
- YAML front matter in `index.md` (`title`, `source`, `site`, `author`, `saved`, `quality`) for Obsidian/Logseq. Disable with `--no-front-matter` or `"frontMatter": false`.
- `--stdout` mode: print clean Markdown to stdout without writing files, for LLM pipelines.
- Clipboard fallback: `article2md save` with no URL reads the link from your clipboard (macOS, Windows, Linux).
- npm publishing metadata and a tag-triggered release workflow.
- `ROADMAP.md` and rewritten bilingual READMEs around the installed CLI.

### Changed

- `manifest.json` `generator.version` now reads the real package version.
- CLI help now documents all commands with cross-platform examples.

## 0.1.0 - 2026-06-11

### Added

- English/Simplified Chinese README language links and a full `README.zh-CN.md`.
- Local UI language switching with browser-language defaults and persisted user preference.
- CLI for saving one public article to Markdown.
- Batch mode for URL lists.
- Local UI for single and batch archive jobs.
- Fixed AI source registry with adapter-backed cleanup for priority sources.
- Local image downloading with stable asset names.
- Manifest and diagnostics output.
- Node test suite.
