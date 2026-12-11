export function buildFrontMatter({ title, url, siteName, author, published, savedAt, quality }) {
  const fields = [
    ['title', title],
    ['source', url],
    ['site', siteName],
    ['author', author],
    ['published', published],
    ['saved', savedAt],
    ['quality', quality]
  ];

  const lines = fields
    .filter(([, value]) => typeof value === 'string' && value.trim())
    .map(([key, value]) => `${key}: ${yamlString(value.trim())}`);

  if (!lines.length) {
    return '';
  }

  return ['---', ...lines, '---', '', ''].join('\n');
}

// JSON string escaping is a valid YAML double-quoted scalar, so titles with
// quotes, colons, or emoji stay parseable by Obsidian and other tools.
function yamlString(value) {
  return JSON.stringify(value);
}
