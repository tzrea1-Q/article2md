export const adapter = {
  id: 'lilian_weng',
  articleSelectors: ['article', 'main article', 'main', '.post'],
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
    '[class*="related" i]'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '.post-meta, [rel="author"], .author, [class*="author" i]',
    date: 'time, .post-date'
  }
};
