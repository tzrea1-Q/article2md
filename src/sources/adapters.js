import { adapter as anthropic } from './adapters/anthropic.js';
import { adapter as openai } from './adapters/openai.js';
import { adapter as huggingface } from './adapters/huggingface.js';
import { adapter as lilianWeng } from './adapters/lilian-weng.js';
import { adapter as simonWillison } from './adapters/simon-willison.js';
import { adapter as zhihu } from './adapters/zhihu.js';
import { adapter as weixin } from './adapters/weixin.js';
import { adapter as xiaohongshu } from './adapters/xiaohongshu.js';
import { adapter as medium } from './adapters/medium.js';
import { adapter as lol } from './adapters/lol.js';
import { adapter as substack } from './adapters/substack.js';

const ADAPTERS = [
  anthropic,
  openai,
  huggingface,
  lilianWeng,
  simonWillison,
  zhihu,
  weixin,
  xiaohongshu,
  medium,
  substack,
  lol
];

const COMMON_REMOVE_SELECTORS = [
  'script',
  'style',
  'noscript',
  'iframe',
  'form'
];

export function getAdapterIds() {
  return ADAPTERS.map((adapter) => adapter.id);
}

export function getAdapter(sourceId) {
  return ADAPTERS.find((adapter) => adapter.id === sourceId) ?? null;
}

export function applyAdapter(document, adapter) {
  if (!adapter) {
    return unmatched(null);
  }

  const sourceElement = firstMatch(document, adapter.articleSelectors);
  if (!sourceElement) {
    return unmatched(adapter);
  }

  const element = sourceElement.cloneNode(true);
  if (typeof adapter.prepareElement === 'function') {
    adapter.prepareElement(element);
  }
  removeNoise(element, [...COMMON_REMOVE_SELECTORS, ...adapter.removeSelectors]);

  return {
    adapter,
    matched: true,
    element,
    title: textFromSelector(element, document, adapter.metadataSelectors?.title),
    byline: textFromSelector(element, document, adapter.metadataSelectors?.byline),
    date: textFromSelector(element, document, adapter.metadataSelectors?.date),
    contentHtml: element.outerHTML,
    textLength: cleanText(element.textContent).length
  };
}

function firstMatch(document, selectors = []) {
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      return element;
    }
  }

  return null;
}

function removeNoise(element, selectors) {
  for (const selector of selectors) {
    element.querySelectorAll(selector).forEach((node) => node.remove());
  }
}

// Comma lists are tried one selector at a time, in order. A plain
// `querySelector('h1.post-title, h1')` would return whichever matches first in
// document order, letting a site masthead <h1> shadow the real article title.
function textFromSelector(element, document, selector) {
  if (!selector) {
    return '';
  }

  const selectors = String(selector)
    .split(',')
    .map((candidate) => candidate.trim())
    .filter(Boolean);

  for (const candidate of selectors) {
    const text = cleanText(
      element.querySelector(candidate)?.textContent
        ?? document.querySelector(candidate)?.textContent
    );

    if (text) {
      return text;
    }
  }

  return '';
}

function cleanText(value = '') {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function unmatched(adapter) {
  return {
    adapter,
    matched: false,
    element: null,
    title: '',
    byline: '',
    date: '',
    contentHtml: '',
    textLength: 0
  };
}
