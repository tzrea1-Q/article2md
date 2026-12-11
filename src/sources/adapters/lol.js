export const adapter = {
  id: 'lol',
  articleSelectors: ['#article'],
  removeSelectors: ['.like-box'],
  metadataSelectors: {
    title: 'h1.art-tit',
    byline: '.art-palette .auth-name',
    date: '.art-palette .art-time'
  }
};
