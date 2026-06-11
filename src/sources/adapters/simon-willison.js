export const adapter = {
  id: 'simon_willison',
  articleSelectors: ['article', 'main article', '#main article', 'main'],
  removeSelectors: [
    'nav',
    'footer',
    'header',
    'aside',
    'script',
    'style',
    'noscript',
    '.comments',
    '#comments',
    '[class*="comment" i]',
    '[class*="related" i]',
    '[class*="subscribe" i]'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '.byline, [rel="author"], .author, [class*="author" i]',
    date: 'time'
  }
};
