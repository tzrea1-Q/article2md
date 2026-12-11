import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { identifySource } from '../sources/registry.js';
import { extractArticle } from '../extract/article.js';
import { htmlToMarkdown } from '../extract/markdown.js';
import { localizeImages } from './images.js';
import { createArticlePaths } from './paths.js';
import { buildPreviewHtml } from './preview.js';
import { renderPage as defaultRenderPage } from '../browser/render.js';
import { detectBotChallenge, detectLoginWall, detectWeixinExpired } from '../browser/login-wall.js';
import { detectXiaohongshuVideoNote } from '../browser/xiaohongshu-note.js';
import {
  resolveAuthProfile,
  readStorageState
} from '../browser/session.js';
import { evaluateArchiveQuality } from '../quality/checks.js';
import { writeDiagnostics } from './diagnostics.js';
import { buildFrontMatter } from './front-matter.js';
import { PACKAGE_VERSION } from '../version.js';

export async function saveArticle({
  url,
  outDir,
  renderPage = defaultRenderPage,
  fetchBinary,
  now = () => new Date(),
  force = false,
  skipExisting = false,
  dryRun = false,
  frontMatter = true,
  imageRetries = 1,
  imageTimeoutMs = 15000,
  onProgress = () => {}
}) {
  if (!url) {
    throw new Error('A URL is required.');
  }

  if (!outDir) {
    throw new Error('An output directory is required.');
  }

  onProgress(1, 4, 'Rendering page');
  const { rendered, finalUrl, profile, source, article } = await renderAndExtract({
    url,
    renderPage,
    onExtractStart: () => onProgress(2, 4, 'Extracting article')
  });
  const paths = createArticlePaths({ outDir, title: article.title, url: finalUrl });

  const articleDirExists = await exists(paths.articleDir);
  if (dryRun) {
    return {
      ...paths,
      dryRun: true,
      exists: articleDirExists,
      source,
      article
    };
  }

  if (articleDirExists) {
    if (skipExisting) {
      return {
        ...paths,
        skipped: true
      };
    }

    if (!force) {
      throw new Error(`Article directory already exists: ${paths.articleDir}`);
    }
  }

  if (articleDirExists && force) {
    assertSafeArticleDir({ outDir, articleDir: paths.articleDir });
    await rm(paths.articleDir, { recursive: true, force: true });
  }

  const articleDom = new JSDOM(article.contentHtml, { url: finalUrl });
  const sourceImageCount = articleDom.window.document.querySelectorAll('img').length;
  const sourceLinkCount = articleDom.window.document.querySelectorAll('a[href]').length;
  onProgress(3, 4, 'Downloading images');
  await mkdir(paths.assetsDir, { recursive: true });
  const { headers: imageHeaders, storageState } = await buildImageHeaders({
    profile,
    finalUrl,
    usedSession: rendered.usedSession
  });
  const imageResult = await localizeImages({
    document: articleDom.window.document,
    pageUrl: finalUrl,
    assetsDir: paths.assetsDir,
    fetchBinary,
    headers: imageHeaders,
    storageState,
    imageRetries,
    imageTimeoutMs
  });
  const localizedHtml = articleDom.window.document.body.innerHTML;
  const markdown = htmlToMarkdown(localizedHtml);
  const qualityResult = evaluateArchiveQuality({
    sourceQuality: source.qualityWhenMatched,
    article: {
      ...article,
      sourceImageCount,
      sourceLinkCount
    },
    markdown,
    images: imageResult.images,
    failedImages: imageResult.failedImages
  });
  const warnings = uniqueWarnings([
    ...article.warnings,
    ...imageResult.warnings,
    ...qualityResult.warnings
  ]);
  const quality = warnings.length ? 'needs-review' : qualityResult.quality;
  const capturedAt = now().toISOString();

  const manifest = {
    url,
    finalUrl,
    title: article.title,
    byline: article.byline,
    excerpt: article.excerpt,
    source: {
      id: source.id,
      name: source.name
    },
    adapter: article.adapter,
    quality,
    capturedAt,
    warnings,
    textLength: article.textLength,
    images: imageResult.images,
    failedImages: imageResult.failedImages,
    metrics: qualityResult.metrics,
    output: {
      markdown: 'index.md',
      originalHtml: 'original.html',
      previewHtml: 'preview.html',
      assets: 'assets/'
    },
    generator: {
      name: 'article2md',
      version: PACKAGE_VERSION
    }
  };

  const frontMatterBlock = frontMatter
    ? buildFrontMatter({
      title: article.title,
      url: finalUrl,
      siteName: source.id === 'generic' ? null : source.name,
      author: article.byline,
      published: article.published,
      savedAt: capturedAt,
      quality
    })
    : '';
  const finalMarkdown = frontMatterBlock + markdown;

  onProgress(4, 4, 'Writing archive');
  await writeFile(paths.originalHtmlPath, rendered.html, 'utf8');
  await writeFile(paths.markdownPath, finalMarkdown, 'utf8');
  await writeFile(
    paths.previewHtmlPath,
    buildPreviewHtml({ title: article.title, bodyHtml: localizedHtml }),
    'utf8'
  );
  await writeFile(paths.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  if (warnings.length) {
    await writeDiagnostics({ diagnosticsPath: paths.diagnosticsPath, manifest });
  }

  return {
    ...paths,
    manifest,
    markdown: finalMarkdown,
    originalHtmlPath: paths.originalHtmlPath
  };
}

export async function captureArticleMarkdown({
  url,
  renderPage = defaultRenderPage,
  now = () => new Date(),
  frontMatter = true
}) {
  if (!url) {
    throw new Error('A URL is required.');
  }

  const { finalUrl, source, article } = await renderAndExtract({ url, renderPage });
  const markdown = htmlToMarkdown(article.contentHtml);

  const frontMatterBlock = frontMatter
    ? buildFrontMatter({
      title: article.title,
      url: finalUrl,
      siteName: source.id === 'generic' ? null : source.name,
      author: article.byline,
      published: article.published,
      savedAt: now().toISOString()
    })
    : '';

  return {
    markdown: frontMatterBlock + markdown,
    article,
    source,
    finalUrl
  };
}

async function renderAndExtract({ url, renderPage, onExtractStart = () => {} }) {
  const authProfile = resolveAuthProfile(url);
  const rendered = await renderPage(url, { authProfile });
  const finalUrl = rendered.finalUrl || url;
  const profile = rendered.authProfile ?? authProfile;

  const loginWall = detectLoginWall({ html: rendered.html, url: finalUrl, authProfile: profile });
  if (loginWall.blocked) {
    if (loginWall.hint === 'manual') {
      const verificationLabels = {
        weixin: 'WeChat',
        xiaohongshu: 'Xiaohongshu'
      };
      const label = verificationLabels[profile] ?? profile;
      throw new Error(
        `${label} verification required. Complete verification, then run: article2md auth login ${profile}`
      );
    }

    if (rendered.usedSession) {
      throw new Error(
        `${profile} session expired or invalid. Run: article2md auth login ${profile}`
      );
    }

    throw new Error(`${profile} login required. Run: article2md auth login ${profile}`);
  }

  if (profile === 'weixin') {
    const expiry = detectWeixinExpired({ html: rendered.html, url: finalUrl });
    if (expiry.expired) {
      throw new Error(`WeChat article link expired or deleted: ${expiry.reason}`);
    }
  }

  if (profile === 'xiaohongshu') {
    const videoNote = detectXiaohongshuVideoNote({ html: rendered.html, url: finalUrl });
    if (videoNote.isVideo) {
      throw new Error('Xiaohongshu video notes are not supported in this version.');
    }
  }

  const challenge = detectBotChallenge({ html: rendered.html });
  if (challenge.challenged) {
    const host = safeHostname(finalUrl);
    const hint = profile
      ? `Run "article2md auth login ${profile}", complete the verification in the opened browser, then retry.`
      : 'Open the page once in your regular browser to pass the check, then try again later.';
    throw new Error(`${host} served a bot-verification challenge instead of the article. ${hint}`);
  }

  const source = identifySource(finalUrl);
  onExtractStart();
  const article = extractArticle({ html: rendered.html, url: finalUrl, sourceId: source.id });

  return { rendered, finalUrl, profile, source, article };
}

async function exists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function safeHostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return 'The site';
  }
}

function uniqueWarnings(warnings) {
  return [...new Set(warnings.filter(Boolean))];
}

async function buildImageHeaders({ profile, finalUrl, usedSession }) {
  const headers = {};

  if (profile === 'weixin') {
    headers.Referer = 'https://mp.weixin.qq.com/';
  } else if (profile === 'zhihu') {
    headers.Referer = finalUrl;
  } else if (profile === 'xiaohongshu') {
    headers.Referer = 'https://www.xiaohongshu.com/';
  }

  let storageState = null;
  if (usedSession && profile) {
    storageState = await readStorageState(profile);
  }

  return { headers, storageState };
}

function assertSafeArticleDir({ outDir, articleDir }) {
  const resolvedOut = path.resolve(outDir);
  const resolvedArticle = path.resolve(articleDir);
  const relative = path.relative(resolvedOut, resolvedArticle);

  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to remove unsafe article directory: ${articleDir}`);
  }
}
