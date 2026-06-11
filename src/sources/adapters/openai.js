export const adapter = {
  id: 'openai',
  articleSelectors: ['article', 'main article', 'main'],
  removeSelectors: [
    'nav',
    'footer',
    'header',
    'aside',
    'script',
    'style',
    'noscript',
    '[data-testid*="share" i]',
    '[aria-label*="share" i]',
    '[class*="newsletter" i]',
    '[class*="subscribe" i]',
    '[class*="related" i]'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '[rel="author"], .author, [class*="author" i]',
    date: 'time'
  }
};
