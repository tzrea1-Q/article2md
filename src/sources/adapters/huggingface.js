export const adapter = {
  id: 'huggingface',
  articleSelectors: ['article', 'main article', 'main'],
  removeSelectors: [
    'nav',
    'footer',
    'header',
    'aside',
    'script',
    'style',
    'noscript',
    '.not-prose',
    '[class*="newsletter" i]',
    '[class*="subscribe" i]',
    '[class*="share" i]',
    '[class*="related" i]'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '[rel="author"], .author, [class*="author" i]',
    date: 'time'
  }
};
