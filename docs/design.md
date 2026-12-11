# article2md Design

## Goal

`article2md` archives public AI articles into clean Markdown while preserving the article's semantic body: title hierarchy, paragraphs, lists, tables, code blocks, quotes, links, images, and captions.

## Scope

The MVP supports one URL at a time. It prioritizes fixed high-quality AI sources and falls back to generic article extraction for other public pages. For Zhihu, WeChat Official Accounts, and Xiaohongshu, it reuses a user-owned Playwright `storageState` after manual login—it does not store passwords or bypass captchas, paywalls, or anti-bot systems. Xiaohongshu short links (`xhslink.com`) follow redirects before source detection; video notes fail explicitly.

## Fixed Sources

- `anthropic`: `anthropic.com`
- `openai`: `openai.com`
- `google_deepmind`: `deepmind.google`
- `google_research`: `research.google`
- `huggingface`: `huggingface.co`
- `microsoft_research`: `microsoft.com/en-us/research`
- `bair`: `bair.berkeley.edu`
- `lilian_weng`: `lilianweng.github.io`
- `chip_huyen`: `huyenchip.com`
- `simon_willison`: `simonwillison.net`
- `jiqizhixin`: `jiqizhixin.com`
- `qbitai`: `qbitai.com`
- `zhihu`: `zhihu.com`, `zhuanlan.zhihu.com`
- `weixin`: `mp.weixin.qq.com`
- `xiaohongshu`: `xiaohongshu.com` (short-link entrances: `xhslink.com`; video notes unsupported)
- `medium`: `medium.com` (member-only stories need a logged-in session)
- `substack`: `substack.com` subdomains (paid posts need a logged-in subscriber session; custom domains fall back to generic extraction)
- `lol`: `lol.qq.com/news/` (posts shared from the League of Legends app)

## Architecture

The tool uses a source registry to identify known sources by URL. Known sources can define CSS selectors or cleanup rules later; unknown sources use the generic extractor.

The extraction pipeline is:

1. Render the page with Playwright.
2. Save rendered HTML as `original.html`.
3. Extract the article body with a source-specific extractor or Mozilla Readability.
4. Normalize article HTML.
5. Download article images into `assets/`.
6. Replace image URLs with local Markdown-friendly paths.
7. Convert article HTML to GitHub-flavored Markdown.
8. Write `index.md` and `manifest.json`.

## Output

Each article is written to its own folder. Folder names keep Chinese characters when present; spaces and punctuation that break Markdown previews are normalized to `-`. English-only titles still use ASCII slugs:

```text
articles/
  从概念到工程实践/
    index.md
    manifest.json
    original.html
    assets/
      001-cover-a1b2c3.png
      002-diagram-d4e5f6.png
```

`index.md` opens with a YAML front matter block (`title`, `source`, `site`, `author`, `saved`, `quality`) so knowledge-base tools can index archives; `--no-front-matter` or `"frontMatter": false` disables it.

`save --stdout` skips the folder entirely: it prints front matter plus Markdown to stdout with remote image URLs preserved, for piping into other tools. `save` without a URL falls back to the clipboard.

`article2md mcp` runs an MCP stdio server that reuses the same pipeline: `save_article` maps to the archive flow, `read_article` maps to the stdout capture flow, and `auth_status` reports saved sessions. Nothing outside the protocol is written to stdout.

## Quality Levels

- `exact-ish`: fixed source matched and extraction passed sanity checks.
- `good`: generic extraction passed sanity checks.
- `needs-review`: extraction succeeded but warnings suggest manual review.
- `failed`: the article could not be extracted reliably.

## Validation

The MVP validates non-empty title, meaningful body length, local image path replacement, manifest integrity, and deterministic source detection.
