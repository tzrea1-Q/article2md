import TurndownService from 'turndown';
import * as gfmPlugin from 'turndown-plugin-gfm';

export function htmlToMarkdown(html) {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    strongDelimiter: '**'
  });

  turndown.use(gfmPlugin.gfm);
  turndown.remove(['script', 'style', 'noscript']);

  // Local assets as HTML <img> — more reliable in IDE/browser previews than ![]().
  turndown.addRule('localImage', {
    filter(node) {
      return node.nodeName === 'IMG' && isLocalAssetSrc(node.getAttribute('src'));
    },
    replacement(_content, node) {
      const src = normalizeLocalAssetSrc(node.getAttribute('src') || '');
      const alt = escapeAttribute(node.getAttribute('alt') || '');
      return src ? `\n\n<img src="${src}" alt="${alt}" />\n\n` : '';
    }
  });

  turndown.addRule('figcaption', {
    filter: 'figcaption',
    replacement(content) {
      const cleaned = content.trim();
      return cleaned ? `\n\n${cleaned}\n\n` : '';
    }
  });

  return turndown
    .turndown(html)
    .replace(/^- {3}/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .concat('\n');
}

function isLocalAssetSrc(src = '') {
  return /^(?:\.\/)?assets\//.test(src);
}

function normalizeLocalAssetSrc(src) {
  if (src.startsWith('./assets/')) {
    return src;
  }
  if (src.startsWith('assets/')) {
    return `./${src}`;
  }
  return src;
}

function escapeAttribute(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;');
}
