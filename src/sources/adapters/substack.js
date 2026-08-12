export const adapter = {
  id: 'substack',
  articleSelectors: [
    '.available-content .body.markup',
    '.body.markup',
    'article .available-content',
    'article',
    'main'
  ],
  removeSelectors: [
    'nav',
    'header',
    'footer',
    'aside',
    '.subscribe-widget',
    '.subscription-widget-wrap',
    '[class*="subscribe-widget" i]',
    '[class*="paywall" i]',
    '.install-substack-app',
    '[class*="share" i]',
    '[class*="comment" i]',
    '.button-wrapper',
    '.captioned-button-wrap'
  ],
  metadataSelectors: {
    title: 'h1.post-title, h1',
    byline: '.byline-names, [class*="byline" i] a[href*="/@"], meta[name="author"]',
    date: 'time'
  }
};
