export const adapter = {
  id: 'zhihu',
  articleSelectors: ['.Post-RichText', '.RichText', 'article', 'main'],
  removeSelectors: [
    'nav',
    'footer',
    'header',
    'aside',
    '[class*="Comment" i]',
    '[class*="recommend" i]',
    '[class*="Share" i]',
    '.SignFlow'
  ],
  metadataSelectors: {
    title: 'h1',
    byline: '[class*="Author" i], .UserLink, meta[itemprop="author"]',
    date: 'time, [class*="Time" i]'
  }
};
