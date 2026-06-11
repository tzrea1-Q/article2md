import path from 'node:path';
import { pinyin } from 'pinyin-pro';

export function slugifyTitle(title, fallbackUrl = '') {
  const transliterated = transliterateChinese(title ?? '');
  const slug = toAsciiSlug(transliterated);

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
    originalHtmlPath: path.join(articleDir, 'original.html')
  };
}

export function toSafeFileStem(value, fallback = 'image') {
  return toAsciiSlug(transliterateChinese(value ?? '')) || fallback;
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

function transliterateChinese(value) {
  let output = '';

  for (const char of value) {
    if (isCjk(char)) {
      output += ` ${pinyin(char, { toneType: 'none' })} `;
    } else {
      output += char;
    }
  }

  return output;
}

function isCjk(char) {
  return /[\u3400-\u9fff\uf900-\ufaff]/u.test(char);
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
