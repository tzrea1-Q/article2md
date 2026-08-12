export const adapter = {
  id: 'xiaohongshu',
  articleSelectors: [
    '#detail-desc',
    '.note-content',
    '.article-content',
    'article',
    'main'
  ],
  removeSelectors: [
    'nav',
    'footer',
    'aside',
    '[class*="comment" i]',
    '[class*="recommend" i]',
    '[class*="share" i]',
    '[class*="login" i]'
  ],
  metadataSelectors: {
    title: 'h1, #detail-title, .title',
    byline: '.author, .username, [class*="author" i]',
    date: 'time, .date'
  },
  prepareElement(element) {
    element.querySelectorAll('img[data-src]').forEach((img) => {
      const dataSrc = img.getAttribute('data-src');
      if (dataSrc) img.setAttribute('src', dataSrc);
    });
  }
};
