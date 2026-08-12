# Changelog

All notable changes to this project will be documented in this file.

The format follows the spirit of Keep a Changelog, and this project uses semantic versioning once tagged releases begin.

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
