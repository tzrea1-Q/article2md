export function buildPreviewHtml({ title, bodyHtml }) {
  const safeTitle = escapeHtml(title || 'Article');
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safeTitle}</title>
  <style>
    :root { color-scheme: light; }
    body {
      max-width: 760px;
      margin: 2rem auto;
      padding: 0 1.25rem 3rem;
      font: 16px/1.7 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      color: #1f2937;
    }
    img { max-width: 100%; height: auto; display: block; margin: 1rem 0; }
    pre, code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    blockquote {
      margin: 1rem 0;
      padding: 0.25rem 0 0.25rem 1rem;
      border-left: 3px solid #cbd5e1;
      color: #475569;
    }
  </style>
</head>
<body>
  <article>
    <h1>${safeTitle}</h1>
    ${bodyHtml || ''}
  </article>
</body>
</html>
`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
