import TurndownService from 'turndown';
import * as gfmPlugin from 'turndown-plugin-gfm';

export function htmlToMarkdown(html) {
  const turndown = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '*',
    strongDelimiter: '**'
  });

  turndown.use(gfmPlugin.gfm);
  turndown.remove(['script', 'style', 'noscript']);

  turndown.addRule('figcaption', {
    filter: 'figcaption',
    replacement(content) {
      const cleaned = content.trim();
      return cleaned ? `\n\n${cleaned}\n\n` : '';
    }
  });

  return turndown
    .turndown(html)
    .replace(/^- {3}/gm, '- ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .concat('\n');
}
