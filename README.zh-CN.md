# article2md

[English](README.md) | [简体中文](README.zh-CN.md)

[![CI](https://github.com/tzrea1-Q/article2md/actions/workflows/ci.yml/badge.svg)](https://github.com/tzrea1-Q/article2md/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/article2md)](https://www.npmjs.com/package/article2md)
[![node](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](package.json)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

一条命令，把任意网页文章——包括登录墙内的微信公众号、知乎、小红书——变成干净的语义化 Markdown + 本地图片。为 Obsidian 类知识库和 LLM 工作流而生，完全在你自己的电脑上运行。

## 为什么选 article2md

- **搞定登录墙内的中文平台。** 公众号文章会"链接已过期"，知乎、小红书内容说删就删。article2md 复用你自己登录后的浏览器会话完成归档——不保存密码，不经过任何云端。
- **图片跟笔记住在一起。** 所有图片下载到本地 `assets/` 目录并使用稳定命名，CDN 链接失效也不会出现裂图。
- **为知识库而生。** `index.md` 自带 YAML front matter（`title`、`source`、`author`、`saved` 等），Obsidian / Logseq 开箱即用。
- **为 LLM 工作流而生。** `--stdout` 直接输出干净 Markdown，可以管道给任何 AI CLI 或脚本。
- **质量可信。** 每次归档都有质量分级和 `manifest.json`；有可疑之处还会生成 `diagnostics.json` 供人工检查。

## 快速开始

```bash
npm install -g article2md
npx playwright install chromium   # 一次性下载浏览器

article2md save "https://www.anthropic.com/engineering/building-effective-agents"
```

刚复制了一个链接？直接：

```bash
article2md save
```

想用本地网页界面？

```bash
article2md ui
```

## 和其他方案的区别

|  | article2md | 浏览器剪藏插件 | 云端 URL→Markdown 服务 |
|---|---|---|---|
| 登录墙内的微信/知乎/小红书 | 支持，使用你自己的会话 | 部分支持 | 不支持 |
| 图片下载到本地 | 支持，稳定的 `assets/` 命名 | 参差不齐 | 不支持，保留远程链接 |
| 批量归档 | 支持 | 不支持 | 支持 |
| 隐私 | 完全本地 | 本地 | 页面内容上传云端 |
| 质量报告 | manifest + diagnostics | 无 | 无 |

## 使用

```bash
# 保存单篇文章（每篇一个目录）
article2md save "https://example.com/article" --out ~/notes/articles

# 保存剪贴板里的 URL
article2md save

# 输出 Markdown 到 stdout（不写文件，适合管道给 LLM 工具）
article2md save "https://example.com/article" --stdout

# 批量保存 URL 列表
article2md batch urls.txt --out ~/notes/articles --skip-existing

# 本地网页界面
article2md ui --port 4312
```

常用选项：

```text
-o, --out <directory>     输出目录，默认 "articles"。
--stdout                  输出 Markdown 到 stdout 而不写文件（仅 save）。
--no-front-matter         不生成 YAML front matter。
--force                   覆盖已存在的文章目录。
--skip-existing           文章目录已存在时跳过。
--dry-run                 只显示计划输出路径，不写文件。
--image-retries <count>   图片下载失败重试次数，默认 1。
--image-timeout-ms <ms>   图片下载超时，默认 15000。
```

`batch` 的 URL 列表格式：

```text
# 空行和整行注释会被忽略。
https://www.anthropic.com/research/building-effective-agents
https://openai.com/research/
https://example.com/article#section
```

## 在已打开的页面里使用

`article2md/page` 可以在已经打开的页面里直接抽取文章（Electron 窗口、浏览器扩展），不需要 jsdom 和 Playwright。为浏览器打包后在页面里运行：

```js
import { extractFromPage } from 'article2md/page';

const { status, title, byline, published, markdown, images } = extractFromPage(document, location.href);
```

`status` 是 `ok`、`empty`、`gone`（已删除或过期），或 `verify`：网站要求访问者先完成验证，这时把页面显示给用户，由用户自己完成后再调用一次。页面本身不会被改动。

## 配合 AI Agent 使用（MCP）

article2md 内置 [MCP](https://modelcontextprotocol.io) 服务器，Cursor、Claude Code、Claude Desktop 等 Agent 可以在对话中直接帮你归档文章——说一句"把这篇文章存进我的知识库"就行。

添加到你的 MCP 配置（如 `~/.cursor/mcp.json` 或 Claude Desktop 的 `claude_desktop_config.json`）：

```json
{
  "mcpServers": {
    "article2md": {
      "command": "npx",
      "args": ["-y", "article2md", "mcp", "--out", "/absolute/path/to/your/articles"]
    }
  }
}
```

如果已全局安装，也可以用 `"command": "article2md", "args": ["mcp", "--out", "..."]`。

提供的工具：

- `save_article` —— 把 URL 归档为 Markdown + 本地图片，写入你的文章目录
- `read_article` —— 返回文章的干净 Markdown 文本，不写任何文件
- `auth_status` —— 查看本地保存了哪些登录会话（zhihu / weixin / xiaohongshu）

`--out` 设置默认输出目录（支持 `~` 展开），Agent 每次调用时也可以覆盖。登录墙来源仍需在终端里登录一次：`article2md auth login <profile>`。

## 输出结构

每篇文章一个目录。含中文的标题会保留汉字作为目录名；纯英文标题使用 ASCII slug。

```text
articles/
  building-effective-agents/
    index.md          # 带 YAML front matter 的 Markdown
    manifest.json     # 元数据、质量分级、图片清单
    diagnostics.json  # 仅当归档需要人工检查时生成
    original.html     # 渲染后的页面快照
    preview.html      # 带图片的本地预览
    assets/
      001-diagram-a1b2c3.png
```

`index.md` 开头是笔记工具可以直接索引的 front matter：

```yaml
---
title: "Building effective agents"
source: "https://www.anthropic.com/engineering/building-effective-agents"
site: "Anthropic"
published: "2024-12-19"
saved: "2026-08-12T15:46:18.177Z"
quality: "exact-ish"
---
```

不需要的话，用 `--no-front-matter`，或在配置文件里设 `"frontMatter": false`。

`batch-report.json` 记录每个 URL 的状态：`success`、`skipped`、`dry-run` 或 `failed`（单个 URL 失败不会中断批量任务）。

## 固定来源

以下来源会应用专门的抽取规则，其他公开网页走通用文章提取流程：

Anthropic、OpenAI、Google DeepMind、Google Research、Hugging Face、Microsoft Research、Berkeley AI Research、Lilian Weng、Chip Huyen、Simon Willison、机器之心、量子位、知乎、微信公众号、小红书、Medium、Substack、英雄联盟官网资讯。

希望支持某个网站？[提交来源请求](https://github.com/tzrea1-Q/article2md/issues/new?template=source_request.yml)，或者参考 [CONTRIBUTING.md](CONTRIBUTING.md) 自己动手加一个。

页面导航、广告、页脚、推荐内容、弹窗和评论等页面外壳会被有意忽略。

## 会话登录（知乎、微信、小红书、Medium、Substack）

部分文章需要已登录的浏览器会话——知乎登录墙、微信验证、小红书笔记、Medium 会员文章、Substack 付费内容，以及对自动化浏览器弹验证的站点。在带界面的 Chromium 中登录一次，之后的归档命令会复用保存的 Playwright `storageState`：

```bash
article2md auth login zhihu        # 或 weixin / xiaohongshu / medium / substack
article2md auth status
article2md auth logout all
```

会话按 profile 保存在 `~/.article2md/sessions/`（可用 `ARTICLE2MD_SESSIONS_DIR` 覆盖）。会话文件含 cookie，请勿提交到版本库。

## 配置

复制 `article2md.config.example.json` 为 `article2md.config.json`，设置本地默认值：

```json
{
  "out": "articles",
  "skipExisting": false,
  "force": false,
  "dryRun": false,
  "frontMatter": true,
  "imageRetries": 1,
  "imageTimeoutMs": 15000
}
```

## 安装

从源码运行：

```bash
git clone https://github.com/tzrea1-Q/article2md.git
cd article2md
npm install
npx playwright install chromium
node ./src/index.js save "https://example.com/article"
```

也可以 `npm start` 启动本地界面。

## 质量等级

- `exact-ish`：匹配到固定来源，并通过语义检查
- `good`：通用提取结果通过语义检查
- `needs-review`：提取成功，但警告提示需要人工检查
- `failed`：预留给未来的可恢复失败报告

## Roadmap

亮点（详见 [ROADMAP.md](ROADMAP.md)）：

- Medium / Substack 适配器
- 单文件导出和剪贴板监听模式
- RSS/Atom 订阅源批量归档

## 贡献

- 提交 PR 前运行 `npm test`
- 行为变更需要新增或更新测试
- 保持修改聚焦，便于 review
- 本地缺少 Chromium 时运行 `npx playwright install chromium`

## 安全边界

本工具归档你在浏览器中已能打开的页面。知乎、微信公众号与小红书支持在手动登录后保存本地 Playwright `storageState`。

| 允许 | 禁止 |
|------|------|
| 用户手动登录；工具持久化并复用 `storageState` | 保存密码或自动填写凭据 |
| 归档已登录用户有权查看的页面 | 破解验证码、付费墙或反爬挑战 |
| 会话文件保存在用户本地目录，按 profile 隔离 | 共享/提交会话文件；跨站点 cookie 混用 |

如果发现安全问题，请优先通过 GitHub Security Advisories 私下报告。

## 许可证

MIT
