export const adapter = {
  id: 'weixin',
  articleSelectors: ['#js_content'],
  removeSelectors: [
    '.qr_code_pc',
    '#js_pc_qr_code',
    '.rich_media_tool',
    '#js_tags',
    '.reward_area'
  ],
  metadataSelectors: {
    title: '#activity-name',
    byline: '#js_name',
    date: '#publish_time, em#publish_time, #publish_time span'
  },
  prepareElement(element) {
    element.querySelectorAll('img[data-src]').forEach((img) => {
      const dataSrc = img.getAttribute('data-src');
      if (dataSrc) img.setAttribute('src', dataSrc);
    });
  }
};
