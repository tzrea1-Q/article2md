export const adapter = {
  id: 'anthropic',
  articleSelectors: ['article', 'main article', 'main'],
  removeSelectors: [
    'nav',
    'footer',
    'header',
    'aside',
    'script',
    'style',
    'noscript',
    '[aria-label="Breadcrumb"]',
    '[data-testid*="share" i]',
    '[class*="related" i]',
    '[class*="newsletter" i]'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '[rel="author"], .author, [class*="author" i]',
    date: 'time'
  }
};
