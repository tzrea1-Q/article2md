import path from 'node:path';

const WINDOWS_RESERVED = new Set([
  'CON', 'PRN', 'AUX', 'NUL',
  'COM1', 'COM2', 'COM3', 'COM4', 'COM5', 'COM6', 'COM7', 'COM8', 'COM9',
  'LPT1', 'LPT2', 'LPT3', 'LPT4', 'LPT5', 'LPT6', 'LPT7', 'LPT8', 'LPT9'
]);

// Keep titles readable while rejecting path separators and Windows-illegal characters.
const UNSAFE_CHARS = /[<>:"/\\|?*\u0000-\u001f]/g;
const MAX_SLUG_LENGTH = 120;

export function slugifyTitle(title, fallbackUrl = '') {
  const slug = toSafeTitleSlug(title ?? '');

  if (slug) {
    return slug;
  }

  if (fallbackUrl) {
    const urlSlug = slugFromUrl(fallbackUrl);
    if (urlSlug) {
      return urlSlug;
    }
  }

  return 'untitled-article';
}

export function createArticlePaths({ outDir, title, url }) {
  const slug = slugifyTitle(title, url);
  const articleDir = path.join(outDir, slug);
  const assetsDir = path.join(articleDir, 'assets');

  return {
    slug,
    articleDir,
    assetsDir,
    markdownPath: path.join(articleDir, 'index.md'),
    manifestPath: path.join(articleDir, 'manifest.json'),
    diagnosticsPath: path.join(articleDir, 'diagnostics.json'),
    originalHtmlPath: path.join(articleDir, 'original.html'),
    previewHtmlPath: path.join(articleDir, 'preview.html')
  };
}

export function toSafeFileStem(value, fallback = 'image') {
  return toAsciiSlug(value ?? '') || fallback;
}

function slugFromUrl(inputUrl) {
  try {
    const parsed = new URL(inputUrl);
    const segments = parsed.pathname.split('/').filter(Boolean);
    return toAsciiSlug(decodeURIComponent(segments.at(-1) ?? parsed.hostname));
  } catch {
    return '';
  }
}

function toSafeTitleSlug(value) {
  const trimmed = String(value).trim();
  if (!trimmed) {
    return '';
  }

  let slug = containsCjk(trimmed) ? sanitizeUnicodeTitle(trimmed) : toAsciiSlug(trimmed);

  if (!slug) {
    return '';
  }

  if (WINDOWS_RESERVED.has(slug.toUpperCase())) {
    return `_${slug}`;
  }

  return slug;
}

function sanitizeUnicodeTitle(trimmed) {
  let slug = trimmed
    .replace(UNSAFE_CHARS, '-')
    // Fullwidth punctuation often breaks Markdown preview relative image URLs.
    .replace(/[：；，、？！．。!?,.;:]+/gu, '-')
    .replace(/[^\p{L}\p{N}\p{Script=Han}\-_]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!slug) {
    return '';
  }

  if ([...slug].length > MAX_SLUG_LENGTH) {
    slug = [...slug].slice(0, MAX_SLUG_LENGTH).join('').replace(/-+$/g, '');
  }

  return slug;
}

function containsCjk(value) {
  return /[\u3400-\u9fff\uf900-\ufaff]/u.test(value);
}

function toAsciiSlug(value) {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}
