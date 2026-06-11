import test from 'node:test';
import assert from 'node:assert/strict';
import { extractArticle } from '../src/extract/article.js';

test('extracts title, byline, excerpt, and article HTML from rendered HTML', () => {
  const result = extractArticle({
    html: `
      <!doctype html>
      <html>
        <head><title>Demo Article</title></head>
        <body>
          <nav>Navigation</nav>
          <article>
            <h1>Demo Article</h1>
            <p class="byline">Jane Doe</p>
            <p>This is a useful article about AI systems and evaluation.</p>
            <p>It has enough semantic body text for a reliable archive.</p>
            <img src="/diagram.png" alt="Diagram">
          </article>
          <footer>Footer</footer>
        </body>
      </html>
    `,
    url: 'https://example.com/demo'
  });

  assert.equal(result.title, 'Demo Article');
  assert.match(result.contentHtml, /useful article/);
  assert.doesNotMatch(result.contentHtml, /Navigation/);
  assert.equal(result.warnings.length, 0);
});

test('marks very short extracted articles for review', () => {
  const result = extractArticle({
    html: '<html><body><article><h1>Short</h1><p>Tiny.</p></article></body></html>',
    url: 'https://example.com/short'
  });

  assert.equal(result.title, 'Short');
  assert.match(result.warnings[0], /Extracted article text is short/);
});

test('uses source adapter cleanup before extracting known sources', () => {
  const result = extractArticle({
    html: `
      <!doctype html>
      <html>
        <body>
          <nav>Anthropic navigation should be removed</nav>
          <article>
            <div aria-label="Breadcrumb">Research / Agents</div>
            <h1>Adapter Driven Extraction</h1>
            <p>This Anthropic article body paragraph is long enough for adapter extraction checks.</p>
            <p>It keeps semantic content while removing page chrome and related links.</p>
            <aside>Related articles should be removed</aside>
          </article>
          <footer>Footer should be removed</footer>
        </body>
      </html>
    `,
    url: 'https://www.anthropic.com/research/adapter-demo',
    sourceId: 'anthropic'
  });

  assert.deepEqual(result.adapter, {
    id: 'anthropic',
    matched: true
  });
  assert.equal(result.title, 'Adapter Driven Extraction');
  assert.match(result.contentHtml, /Anthropic article body paragraph/);
  assert.doesNotMatch(result.contentHtml, /should be removed/);
});

test('prefers adapter h1 title over readability slug title for known sources', () => {
  const result = extractArticle({
    html: `
      <!doctype html>
      <html>
        <head><title>adapter-title-demo</title></head>
        <body>
          <article>
            <h1>Adapter Title Demo</h1>
            <p>This Anthropic article body paragraph is long enough for title precedence checks.</p>
            <p>The readable title should come from the article heading, not the URL slug.</p>
          </article>
        </body>
      </html>
    `,
    url: 'https://www.anthropic.com/research/adapter-title-demo',
    sourceId: 'anthropic'
  });

  assert.equal(result.title, 'Adapter Title Demo');
});

test('uses document-level adapter h1 when article container excludes the title', () => {
  const result = extractArticle({
    html: `
      <!doctype html>
      <html>
        <head><title>document-level-title-demo</title></head>
        <body>
          <main>
            <h1>Document Level Title Demo</h1>
            <article>
              <p>This Anthropic article body paragraph is long enough for document level title checks.</p>
              <p>The title lives outside the article container on some modern article pages.</p>
            </article>
          </main>
        </body>
      </html>
    `,
    url: 'https://www.anthropic.com/research/document-level-title-demo',
    sourceId: 'anthropic'
  });

  assert.deepEqual(result.adapter, {
    id: 'anthropic',
    matched: true
  });
  assert.equal(result.title, 'Document Level Title Demo');
});

test('reports no adapter match for generic extraction', () => {
  const result = extractArticle({
    html: `
      <html>
        <body>
          <article>
            <h1>Generic Article</h1>
            <p>This generic article has enough body text to avoid review warnings.</p>
            <p>It should keep using the existing Readability based fallback path.</p>
          </article>
        </body>
      </html>
    `,
    url: 'https://example.com/generic',
    sourceId: 'generic'
  });

  assert.deepEqual(result.adapter, {
    id: null,
    matched: false
  });
  assert.equal(result.title, 'Generic Article');
});

test('falls back to generic extraction when adapter content is too short', () => {
  const result = extractArticle({
    html: `
      <!doctype html>
      <html>
        <body>
          <article>
            <h1>Stub</h1>
            <p>Tiny.</p>
          </article>
          <main>
            <h1>Fallback Article</h1>
            <p>This fallback article body paragraph is long enough to prove generic extraction works.</p>
            <p>It should be used when the source adapter matched a short stub instead of the real article body.</p>
          </main>
        </body>
      </html>
    `,
    url: 'https://www.anthropic.com/research/fallback-demo',
    sourceId: 'anthropic'
  });

  assert.deepEqual(result.adapter, {
    id: 'anthropic',
    matched: true
  });
  assert.equal(result.title, 'Fallback Article');
  assert.match(result.contentHtml, /fallback article body paragraph/);
  assert.match(result.warnings.join('\n'), /Adapter anthropic extraction was short/);
});
