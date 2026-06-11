import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import { identifySource } from '../sources/registry.js';
import { extractArticle } from '../extract/article.js';
import { htmlToMarkdown } from '../extract/markdown.js';
import { localizeImages } from './images.js';
import { createArticlePaths } from './paths.js';
import { renderPage as defaultRenderPage } from '../browser/render.js';
import { evaluateArchiveQuality } from '../quality/checks.js';
import { writeDiagnostics } from './diagnostics.js';

export async function saveArticle({
  url,
  outDir,
  renderPage = defaultRenderPage,
  fetchBinary,
  now = () => new Date(),
  force = false,
  skipExisting = false,
  dryRun = false,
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
  const rendered = await renderPage(url);
  const finalUrl = rendered.finalUrl || url;
  const source = identifySource(finalUrl);
  onProgress(2, 4, 'Extracting article');
  const article = extractArticle({ html: rendered.html, url: finalUrl, sourceId: source.id });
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
  const imageResult = await localizeImages({
    document: articleDom.window.document,
    pageUrl: finalUrl,
    assetsDir: paths.assetsDir,
    fetchBinary,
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
    capturedAt: now().toISOString(),
    warnings,
    textLength: article.textLength,
    images: imageResult.images,
    failedImages: imageResult.failedImages,
    metrics: qualityResult.metrics,
    output: {
      markdown: 'index.md',
      originalHtml: 'original.html',
      assets: 'assets/'
    },
    generator: {
      name: 'article2md',
      version: '0.1.0'
    }
  };

  onProgress(4, 4, 'Writing archive');
  await writeFile(paths.originalHtmlPath, rendered.html, 'utf8');
  await writeFile(paths.markdownPath, markdown, 'utf8');
  await writeFile(paths.manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  if (warnings.length) {
    await writeDiagnostics({ diagnosticsPath: paths.diagnosticsPath, manifest });
  }

  return {
    ...paths,
    manifest,
    markdown,
    originalHtmlPath: paths.originalHtmlPath
  };
}

async function exists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

function uniqueWarnings(warnings) {
  return [...new Set(warnings.filter(Boolean))];
}

function assertSafeArticleDir({ outDir, articleDir }) {
  const resolvedOut = path.resolve(outDir);
  const resolvedArticle = path.resolve(articleDir);
  const relative = path.relative(resolvedOut, resolvedArticle);

  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`Refusing to remove unsafe article directory: ${articleDir}`);
  }
}
