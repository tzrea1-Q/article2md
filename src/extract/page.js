// Extraction inside a page that is already open: a browser extension, or an
// Electron window the user is looking at. Works on the live DOM, so it needs
// neither jsdom nor Playwright. Nothing here may import them.
import { Readability } from '@mozilla/readability';
import { isWeixinVerificationText, weixinGonePhrase } from '../browser/weixin-status.js';
import { applyAdapter, getAdapter } from '../sources/adapters.js';
import { identifySource } from '../sources/registry.js';
import { htmlToMarkdown } from './markdown.js';
import { normalizePublished } from './published.js';

const MIN_IMAGE_SIDE = 300;

/**
 * Returns `{ status, source, title, byline, published, markdown, images }`.
 *
 * `status` is `ok`, `verify` (the site wants the visitor to prove to be human
 * first; show the page to the user and try again), `gone` (deleted or expired)
 * or `empty`. `images` are the absolute URLs in the order of the Markdown,
 * each once.
 */
export function extractFromPage(document, url) {
  const source = identifySource(url);
  const adapted = applyAdapter(document, getAdapter(source.id));
  const found = adapted.matched && hasContent(adapted.element)
    ? adapted
    : readable(document, adapted);

  if (source.id === 'weixin' && !adapted.matched) {
    const text = document.body?.textContent ?? '';
    if (isWeixinVerificationText(text)) return blank('verify', source);
    if (weixinGonePhrase(text)) return blank('gone', source);
  }

  const container = document.createElement('div');
  container.append(...[...(found.element?.childNodes ?? [])].map((node) => node.cloneNode(true)));
  // Posts made of pictures only keep them outside of the text.
  if (!container.querySelector('img')) {
    container.append(...largeImages(document).map((image) => {
      const copy = document.createElement('img');
      copy.setAttribute('src', image.currentSrc || image.src);
      return copy;
    }));
  }

  const images = [];
  container.querySelectorAll('img').forEach((image) => {
    const src = absolute(image.getAttribute('src') || image.getAttribute('data-src'), url);
    if (!src) {
      image.remove();
      return;
    }
    image.setAttribute('src', src);
    if (!images.includes(src)) images.push(src);
  });

  const markdown = htmlToMarkdown(container.innerHTML);
  return {
    status: markdown.trim() ? 'ok' : 'empty',
    source: source.id,
    title: found.title || cleanText(document.title),
    byline: found.byline,
    published: normalizePublished(found.date),
    markdown,
    images
  };
}

function readable(document, adapted) {
  const parsed = new Readability(document.cloneNode(true)).parse();
  const element = document.createElement('div');
  // A document without a browsing context runs no scripts and loads no images.
  const inert = document.implementation.createHTMLDocument('');
  inert.body.innerHTML = parsed?.content ?? '';
  element.append(...[...inert.body.childNodes].map((node) => document.importNode(node, true)));
  return {
    element,
    title: adapted.title || cleanText(parsed?.title),
    byline: adapted.byline || cleanText(parsed?.byline),
    date: adapted.date || cleanText(parsed?.publishedTime)
  };
}

function hasContent(element) {
  return cleanText(element.textContent).length > 0 || element.querySelector('img') !== null;
}

function largeImages(document) {
  return [...document.images].filter((image) =>
    image.naturalWidth >= MIN_IMAGE_SIDE && image.naturalHeight >= MIN_IMAGE_SIDE);
}

function blank(status, source) {
  return { status, source: source.id, title: '', byline: '', published: '', markdown: '', images: [] };
}

function absolute(src, base) {
  if (!src) return '';
  try {
    const url = new URL(src, base);
    return /^https?:$/.test(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

function cleanText(value = '') {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}
