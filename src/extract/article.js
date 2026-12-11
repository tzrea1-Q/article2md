import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';
import { applyAdapter, getAdapter } from '../sources/adapters.js';
import { normalizePublished } from './published.js';

const SHORT_ARTICLE_THRESHOLD = 80;

export function extractArticle({ html, url, sourceId = 'generic' }) {
  const dom = new JSDOM(html, { url });
  const document = dom.window.document;
  const adapterResult = applyAdapter(document, getAdapter(sourceId));
  const adapterExtraction = adapterResult.matched
    ? extractFromDocument({
      document: new JSDOM(wrapArticleHtml(adapterResult.contentHtml), { url }).window.document,
      fallback: adapterFallback(adapterResult),
      url,
      adapter: adapterResult
    })
    : null;

  if (adapterExtraction && adapterExtraction.textLength >= SHORT_ARTICLE_THRESHOLD) {
    return adapterExtraction;
  }

  const genericExtraction = extractFromDocument({
    document,
    fallback: fallbackArticle(document),
    url,
    adapter: adapterResult
  });

  if (adapterExtraction) {
    genericExtraction.warnings.unshift(
      `Adapter ${adapterResult.adapter.id} extraction was short (${adapterExtraction.textLength} characters); used generic fallback.`
    );
  }

  return genericExtraction;
}

function extractFromDocument({ document, fallback, url, adapter }) {
  const readability = new Readability(document.cloneNode(true));
  const parsed = readability.parse();
  const contentChoice = chooseContent({
    parsedContent: parsed?.content,
    fallbackContent: fallback.contentHtml,
    url
  });

  const title = adapter.matched
    ? fallback.title || cleanText(parsed?.title) || titleFromUrl(url)
    : cleanText(parsed?.title) || fallback.title || titleFromUrl(url);
  const byline = adapter.matched
    ? fallback.byline || cleanText(parsed?.byline)
    : cleanText(parsed?.byline) || fallback.byline;
  const excerpt = cleanText(parsed?.excerpt);
  const contentHtml = ensureTitleHeading(contentChoice.html, title);
  const textLength = textLengthFromHtml(contentHtml, url);
  const warnings = [];

  if (textLength < SHORT_ARTICLE_THRESHOLD) {
    warnings.push(`Extracted article text is short (${textLength} characters); review manually.`);
  }

  return {
    title,
    byline,
    excerpt,
    published: normalizePublished(adapter.date || parsed?.publishedTime),
    contentHtml,
    textLength,
    warnings,
    adapter: {
      id: adapter.adapter?.id ?? null,
      matched: adapter.matched
    }
  };
}

function chooseContent({ parsedContent, fallbackContent, url }) {
  const parsedLength = parsedContent ? textLengthFromHtml(parsedContent, url) : 0;
  const fallbackLength = fallbackContent ? textLengthFromHtml(fallbackContent, url) : 0;

  if (fallbackLength > parsedLength) {
    return { html: fallbackContent, textLength: fallbackLength };
  }

  return { html: parsedContent || fallbackContent, textLength: parsedLength || fallbackLength };
}

function wrapArticleHtml(contentHtml) {
  return `<!doctype html><html><body>${contentHtml}</body></html>`;
}

function adapterFallback(adapterResult) {
  return {
    title: adapterResult.title,
    byline: adapterResult.byline,
    contentHtml: adapterResult.contentHtml
  };
}

function fallbackArticle(document) {
  const container = bestContentContainer(document);
  const clone = container.cloneNode(true);
  clone.querySelectorAll('script, style, noscript, nav, footer, header, aside, form, iframe').forEach((node) => node.remove());

  return {
    title: cleanText(clone.querySelector('h1')?.textContent) || cleanText(document.title),
    byline: cleanText(clone.querySelector('[rel="author"], .byline, .author')?.textContent),
    contentHtml: clone.outerHTML
  };
}

function bestContentContainer(document) {
  const semanticCandidates = [...document.querySelectorAll('article, main, [role="main"]')];
  const candidates = semanticCandidates.length ? semanticCandidates : [document.body].filter(Boolean);

  return candidates
    .map((element) => ({ element, textLength: cleanText(element.textContent).length }))
    .sort((a, b) => b.textLength - a.textLength)[0]?.element ?? document.body;
}

function ensureTitleHeading(contentHtml, title) {
  if (!title) {
    return contentHtml;
  }

  const fragment = new JSDOM(contentHtml);
  const existingH1 = cleanText(fragment.window.document.querySelector('h1')?.textContent);

  if (existingH1 && sameLooseText(existingH1, title)) {
    return contentHtml;
  }

  return `<h1>${escapeHtml(title)}</h1>\n${contentHtml}`;
}

function textLengthFromHtml(html, url) {
  const dom = new JSDOM(html, { url });
  return cleanText(dom.window.document.body.textContent).length;
}

function sameLooseText(a, b) {
  return cleanText(a).toLowerCase() === cleanText(b).toLowerCase();
}

function cleanText(value = '') {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function titleFromUrl(url) {
  try {
    const parsed = new URL(url);
    return decodeURIComponent(parsed.pathname.split('/').filter(Boolean).at(-1) ?? parsed.hostname);
  } catch {
    return 'Untitled Article';
  }
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
