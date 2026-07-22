import crypto from 'node:crypto';
import path from 'node:path';
import { mkdir, writeFile as fsWriteFile } from 'node:fs/promises';
import { DEFAULT_USER_AGENT } from '../browser/user-agent.js';
import { cookieHeaderFromStorageState } from '../browser/session.js';
import { toSafeFileStem } from './paths.js';

const CONTENT_TYPE_EXTENSIONS = new Map([
  ['image/jpeg', 'jpg'],
  ['image/jpg', 'jpg'],
  ['image/png', 'png'],
  ['image/gif', 'gif'],
  ['image/webp', 'webp'],
  ['image/svg+xml', 'svg'],
  ['image/avif', 'avif']
]);

export async function localizeImages({
  document,
  pageUrl,
  assetsDir,
  fetchBinary = defaultFetchBinary,
  writeFile = defaultWriteFile,
  headers = {},
  storageState = null,
  getCookieHeader = null,
  imageRetries = 1,
  imageTimeoutMs = 15000
}) {
  const warnings = [];
  const images = [];
  const failedImages = [];
  const elements = [...document.querySelectorAll('img')];

  for (const [index, image] of elements.entries()) {
    const rawUrl = getImageUrl(image);
    if (!rawUrl) {
      continue;
    }

    let resolvedUrl;
    try {
      resolvedUrl = new URL(rawUrl, pageUrl).href;
    } catch {
      warnings.push(`Could not resolve image URL: ${rawUrl}`);
      continue;
    }

    try {
      const response = await fetchWithRetry({
        url: resolvedUrl,
        fetchBinary,
        headers: headersForImage({
          baseHeaders: headers,
          storageState,
          getCookieHeader,
          resolvedUrl
        }),
        retries: imageRetries,
        timeoutMs: imageTimeoutMs
      });
      const bytes = Buffer.from(response.bytes);
      const contentType = normalizeContentType(response.contentType);
      const hash = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 6);
      const extension = extensionFor({ contentType, url: resolvedUrl });
      const stem = toSafeFileStem(stemFromUrl(resolvedUrl), 'image');
      const filename = `${String(index + 1).padStart(3, '0')}-${stem}-${hash}.${extension}`;
      const filePath = path.join(assetsDir, filename);

      await writeFile(filePath, bytes);

      image.setAttribute('src', `./assets/${filename}`);
      normalizeImageAlt(image);
      image.removeAttribute('srcset');
      image.removeAttribute('data-src');
      image.removeAttribute('data-original');
      image.removeAttribute('loading');

      images.push({
        originalUrl: resolvedUrl,
        filename,
        contentType,
        hash,
        alt: image.getAttribute('alt') ?? ''
      });
    } catch (error) {
      failedImages.push({
        originalUrl: resolvedUrl,
        alt: image.getAttribute('alt') ?? '',
        error: error.message
      });
      warnings.push(`Could not download image ${resolvedUrl}: ${error.message}`);
    }
  }

  return { images, failedImages, warnings };
}

async function fetchWithRetry({ url, fetchBinary, headers, retries, timeoutMs }) {
  let lastError;
  const attempts = Math.max(0, retries) + 1;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await withTimeout(fetchBinary(url, headers), timeoutMs, url);
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError;
}

async function withTimeout(promise, timeoutMs, url) {
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(new Error(`Timed out after ${timeoutMs}ms while downloading ${url}`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timeoutId);
  }
}

function getImageUrl(image) {
  return image.getAttribute('src')
    ?? image.getAttribute('data-src')
    ?? image.getAttribute('data-original')
    ?? bestSrcsetCandidate(image.getAttribute('srcset'));
}

const PLACEHOLDER_ALTS = new Set([
  '图片',
  '圖片',
  '图像',
  '圖像',
  '配图',
  '配圖',
  'image',
  'img',
  'photo',
  'picture'
]);

function normalizeImageAlt(image) {
  const alt = (image.getAttribute('alt') ?? '').trim();
  if (!alt || PLACEHOLDER_ALTS.has(alt.toLowerCase()) || PLACEHOLDER_ALTS.has(alt)) {
    image.setAttribute('alt', '');
  }
}

function bestSrcsetCandidate(srcset) {
  if (!srcset) {
    return '';
  }

  const candidates = srcset
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0])
    .filter(Boolean);

  return candidates.at(-1) ?? '';
}

function normalizeContentType(contentType = '') {
  return contentType.split(';')[0].trim().toLowerCase();
}

function extensionFor({ contentType, url }) {
  if (CONTENT_TYPE_EXTENSIONS.has(contentType)) {
    return CONTENT_TYPE_EXTENSIONS.get(contentType);
  }

  const pathname = new URL(url).pathname;
  const extension = path.extname(pathname).replace('.', '').toLowerCase();
  return extension || 'bin';
}

function stemFromUrl(url) {
  const pathname = new URL(url).pathname;
  const basename = path.basename(pathname);
  return basename.replace(/\.[a-z0-9]+$/i, '') || 'image';
}

function headersForImage({ baseHeaders, storageState, getCookieHeader, resolvedUrl }) {
  const requestHeaders = { ...baseHeaders };
  let cookie = '';

  if (typeof getCookieHeader === 'function') {
    cookie = getCookieHeader(resolvedUrl) ?? '';
  } else if (storageState) {
    cookie = cookieHeaderFromStorageState(storageState, resolvedUrl);
  }

  if (cookie) {
    requestHeaders.Cookie = cookie;
  }

  return requestHeaders;
}

async function defaultWriteFile(filePath, bytes) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await fsWriteFile(filePath, bytes);
}

async function defaultFetchBinary(url, headers = {}) {
  const response = await fetch(url, {
    headers: {
      'User-Agent': DEFAULT_USER_AGENT,
      ...headers
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return {
    bytes: Buffer.from(await response.arrayBuffer()),
    contentType: response.headers.get('content-type') ?? ''
  };
}
