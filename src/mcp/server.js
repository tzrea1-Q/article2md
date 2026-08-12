import os from 'node:os';
import path from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import {
  saveArticle as defaultSaveArticle,
  captureArticleMarkdown as defaultCaptureArticleMarkdown
} from '../archive/save.js';
import { listSessionStatus as defaultListSessionStatus } from '../browser/session.js';
import { loadConfig } from '../config.js';
import { PACKAGE_VERSION } from '../version.js';

export function createMcpServer({
  cwd = process.cwd(),
  defaultOut = null,
  saveArticle = defaultSaveArticle,
  captureArticleMarkdown = defaultCaptureArticleMarkdown,
  listSessionStatus = defaultListSessionStatus
} = {}) {
  const server = new McpServer({ name: 'article2md', version: PACKAGE_VERSION });

  server.registerTool(
    'save_article',
    {
      title: 'Save article',
      description: [
        'Archive a web article as clean Markdown with locally downloaded images.',
        'Writes a folder containing index.md (with YAML front matter), manifest.json, original.html, preview.html, and assets/.',
        'Handles WeChat Official Accounts (mp.weixin.qq.com), Zhihu, Xiaohongshu, Medium, Substack, and any public article URL.',
        'Login-walled pages need a one-time "article2md auth login <profile>" in a terminal first; use auth_status to check.'
      ].join(' '),
      inputSchema: {
        url: z.string().url().describe('The article URL to archive'),
        outDir: z.string().optional().describe(
          'Output directory (absolute, or relative to the server working directory; "~" is expanded). Defaults to the server\'s configured output directory.'
        ),
        force: z.boolean().optional().describe('Overwrite the article directory if it already exists'),
        skipExisting: z.boolean().optional().describe('Return "skipped" instead of failing when the article directory already exists'),
        frontMatter: z.boolean().optional().describe('Include YAML front matter in index.md (default true)')
      }
    },
    async ({ url, outDir, force = false, skipExisting = false, frontMatter = true }) => {
      try {
        const resolvedOut = await resolveOutDir({ cwd, defaultOut, outDir });
        const result = await saveArticle({
          url,
          outDir: resolvedOut,
          force,
          skipExisting,
          frontMatter
        });

        if (result.skipped) {
          return jsonResult({
            status: 'skipped',
            articleDir: result.articleDir,
            note: 'Article directory already exists; nothing was written.'
          });
        }

        return jsonResult({
          status: 'saved',
          articleDir: result.articleDir,
          markdownPath: result.markdownPath,
          title: result.manifest.title,
          source: result.manifest.source.id,
          quality: result.manifest.quality,
          warnings: result.manifest.warnings,
          imageCount: result.manifest.images.length,
          failedImageCount: result.manifest.failedImages.length
        });
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    'read_article',
    {
      title: 'Read article',
      description: [
        'Fetch a web article and return it as clean Markdown text without writing any files.',
        'Image URLs stay remote. Ideal for reading an article into context;',
        'use save_article instead to archive it permanently with local images.'
      ].join(' '),
      inputSchema: {
        url: z.string().url().describe('The article URL to read'),
        frontMatter: z.boolean().optional().describe('Prepend a YAML front matter block (default true)')
      }
    },
    async ({ url, frontMatter = true }) => {
      try {
        const result = await captureArticleMarkdown({ url, frontMatter });
        return {
          content: [{ type: 'text', text: result.markdown }]
        };
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  server.registerTool(
    'auth_status',
    {
      title: 'Auth status',
      description: [
        'List which login sessions (zhihu, weixin, xiaohongshu, medium, substack) are saved locally.',
        'Sessions are needed to archive login-walled articles.',
        'To log in, the user must run "article2md auth login <profile>" in a terminal (a browser window opens for manual login).'
      ].join(' '),
      inputSchema: {}
    },
    async () => {
      try {
        const sessions = await listSessionStatus();
        return jsonResult({
          sessions: sessions.map(({ id, present, savedAt }) => ({ id, present, savedAt })),
          hint: 'Log in from a terminal with: article2md auth login <profile>'
        });
      } catch (error) {
        return errorResult(error);
      }
    }
  );

  return server;
}

export async function startMcpServer({ cwd = process.cwd(), out = null } = {}) {
  const server = createMcpServer({ cwd, defaultOut: out });
  const transport = new StdioServerTransport();
  await server.connect(transport);
  return { server };
}

async function resolveOutDir({ cwd, defaultOut, outDir }) {
  const chosen = outDir || defaultOut || (await loadConfig(cwd)).out;
  return path.resolve(cwd, expandHome(chosen));
}

function expandHome(target) {
  if (target === '~' || target.startsWith('~/')) {
    return path.join(os.homedir(), target.slice(1));
  }
  return target;
}

function jsonResult(payload) {
  return {
    content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }]
  };
}

function errorResult(error) {
  return {
    content: [{ type: 'text', text: error?.message ?? String(error) }],
    isError: true
  };
}
