# article2md

[English](README.md) | [简体中文](README.zh-CN.md)

Archive public articles as semantic Markdown with local images.

## What It Does

- Preserves article structure: headings, paragraphs, quotes, lists, tables, code blocks, links, and images
- Downloads images into a local `assets/` folder with stable names
- Writes `index.md`, `manifest.json`, `diagnostics.json`, and `original.html`
- Prioritizes a fixed set of AI-related sources, then falls back to generic public-page extraction

It intentionally ignores page chrome such as navigation, ads, footers, recommendations, popups, and comments.

## Fixed Sources

The project gives special handling to these public AI sources:

- Anthropic
- OpenAI
- Google DeepMind
- Google Research
- Hugging Face
- Microsoft Research
- Berkeley AI Research
- Lilian Weng
- Chip Huyen
- Simon Willison
- Jiqizhixin
- QbitAI

## Install

```powershell
npm install
npx playwright install chromium
```

## Use

Start the local UI:

```powershell
npm start
```

Or:

```powershell
node .\src\index.js ui
```

Save one article:

```powershell
node .\src\index.js save "https://www.anthropic.com/research/building-effective-agents" --out "E:\LLMwiki\articles"
```

Save many articles:

```powershell
node .\src\index.js batch .\urls.txt --out "E:\LLMwiki\articles" --skip-existing
```

Useful options:

```powershell
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --skip-existing
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --force
node .\src\index.js save "https://example.com/article" --out "E:\LLMwiki\articles" --dry-run
node .\src\index.js save "https://example.com/article" --image-retries 2 --image-timeout-ms 10000
node .\src\index.js ui --port 4500
```

URL list format:

```text
# Blank lines and full-line comments are ignored.
https://www.anthropic.com/research/building-effective-agents
https://openai.com/research/
https://example.com/article#section
```

Output shape:

```text
articles/
  batch-report.json
  building-effective-agents/
    index.md
    manifest.json
    diagnostics.json
    original.html
    assets/
      001-diagram-a1b2c3.png
```

`diagnostics.json` is written only when the archive needs review.

`batch-report.json` records every URL with its source line number and status:

- `success`: article files were written
- `skipped`: article directory already existed and `--skip-existing` was used
- `dry-run`: planned output was computed without writing article files
- `failed`: this URL failed, but the remaining URLs continued

## Configuration

Copy `article2md.config.example.json` to `article2md.config.json` to set local defaults:

```json
{
  "out": "articles",
  "skipExisting": false,
  "force": false,
  "dryRun": false,
  "imageRetries": 1,
  "imageTimeoutMs": 15000
}
```

## Project Layout

```text
src/          CLI, UI, extraction, and archive logic
test/         Node test runner suites and fixtures
docs/         Design notes and implementation plans
```

## Quality Levels

- `exact-ish`: fixed source matched and extraction passed sanity checks
- `good`: generic extraction passed sanity checks
- `needs-review`: extraction worked but warnings suggest manual review
- `failed`: reserved for future recoverable failure reporting

## Contributing

- Run `npm test` before opening a pull request
- Add or update tests for behavior changes
- Keep fixes focused and prefer small, reviewable changes
- If Chromium is missing locally, run `npx playwright install chromium`

## Security

This project does not bypass logins, paywalls, or access controls.
Please report security issues privately through GitHub Security Advisories when available.

## License

MIT
