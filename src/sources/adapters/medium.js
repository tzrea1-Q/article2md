export const adapter = {
  id: 'medium',
  articleSelectors: ['article', 'main'],
  removeSelectors: [
    'nav',
    'header',
    'footer',
    'aside',
    'button',
    '[data-testid="audioPlayButton"]',
    '[data-testid="headerClapButton"]',
    '[data-testid="storyFooter"]',
    '[data-testid="responses"]',
    '[aria-label="responses"]',
    '[aria-label="clap"]',
    '[class*="speechify" i]',
    '[class*="postFooter" i]',
    '[class*="recommend" i]'
  ],
  metadataSelectors: {
    title: 'h1[data-testid="storyTitle"], h1',
    byline: '[data-testid="authorName"], a[rel="author"]',
    date: '[data-testid="storyPublishDate"], time'
  }
};
