import test from 'node:test';
import assert from 'node:assert/strict';
import { htmlToMarkdown } from '../src/extract/markdown.js';

test('converts semantic article HTML to GitHub-flavored Markdown', () => {
  const markdown = htmlToMarkdown(`
    <article>
      <h1>Title</h1>
      <p>Hello <strong>world</strong> with <a href="https://example.com">link</a>.</p>
      <blockquote><p>Important note.</p></blockquote>
      <ul><li>One</li><li>Two</li></ul>
      <pre><code>const x = 1;</code></pre>
      <table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table>
      <figure><img src="assets/001-demo.png" alt="Demo"><figcaption>Demo caption</figcaption></figure>
    </article>
  `);

  assert.match(markdown, /^# Title/m);
  assert.match(markdown, /Hello \*\*world\*\* with \[link\]\(https:\/\/example\.com\)\./);
  assert.match(markdown, /> Important note\./);
  assert.match(markdown, /- One/);
  assert.match(markdown, /```[\s\S]*const x = 1;[\s\S]*```/);
  assert.match(markdown, /\| A \| B \|/);
  assert.match(markdown, /<img src="\.\/assets\/001-demo\.png" alt="Demo" \/>/);
  assert.match(markdown, /Demo caption/);
});
