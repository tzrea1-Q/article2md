import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { localizeImages } from '../src/archive/images.js';

test('downloads article images and replaces src with local asset paths', async () => {
  const dom = new JSDOM(`
    <article>
      <h1>Demo</h1>
      <img src="/images/diagram.png" alt="Diagram">
      <figure>
        <img src="https://cdn.example.com/photo?id=7" alt="Photo">
        <figcaption>A photo</figcaption>
      </figure>
    </article>
  `, { url: 'https://example.com/posts/demo' });

  const writes = new Map();
  const result = await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://example.com/posts/demo',
    assetsDir: 'assets-out',
    fetchBinary: async (url) => ({
      bytes: Buffer.from(`bytes:${url}`),
      contentType: url.endsWith('.png') ? 'image/png' : 'image/jpeg'
    }),
    writeFile: async (filePath, bytes) => {
      writes.set(filePath, bytes.toString('utf8'));
    }
  });

  const images = [...dom.window.document.querySelectorAll('img')];
  assert.equal(images[0].getAttribute('src'), './assets/001-diagram-7aae0b.png');
  assert.equal(images[1].getAttribute('src'), './assets/002-photo-f70df9.jpg');
  assert.equal(result.images.length, 2);
  assert.equal(result.images[0].originalUrl, 'https://example.com/images/diagram.png');
  assert.equal(result.images[1].filename, '002-photo-f70df9.jpg');
  assert.equal(writes.size, 2);
});

test('records warnings instead of failing when an image cannot be downloaded', async () => {
  const dom = new JSDOM('<article><img src="missing.png" alt="Missing"></article>', {
    url: 'https://example.com/demo'
  });

  const result = await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://example.com/demo',
    assetsDir: 'assets-out',
    fetchBinary: async () => {
      throw new Error('404');
    },
    writeFile: async () => {}
  });

  assert.equal(result.images.length, 0);
  assert.equal(result.failedImages.length, 1);
  assert.equal(result.failedImages[0].originalUrl, 'https://example.com/missing.png');
  assert.match(result.failedImages[0].error, /404/);
  assert.match(result.warnings[0], /Could not download image/);
  assert.equal(dom.window.document.querySelector('img').getAttribute('src'), 'missing.png');
});

test('retries transient image download failures', async () => {
  const dom = new JSDOM('<article><img src="diagram.png" alt="Diagram"></article>', {
    url: 'https://example.com/demo'
  });
  let attempts = 0;

  const result = await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://example.com/demo',
    assetsDir: 'assets-out',
    imageRetries: 1,
    fetchBinary: async (url) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error('network reset');
      }

      return {
        bytes: Buffer.from(`bytes:${url}`),
        contentType: 'image/png'
      };
    },
    writeFile: async () => {}
  });

  assert.equal(attempts, 2);
  assert.equal(result.images.length, 1);
  assert.equal(result.failedImages.length, 0);
  assert.match(dom.window.document.querySelector('img').getAttribute('src'), /^\.\/assets\/001-diagram-/);
});

test('times out slow image downloads with the image URL in the warning', async () => {
  const dom = new JSDOM('<article><img src="slow.png" alt="Slow"></article>', {
    url: 'https://example.com/demo'
  });

  const result = await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://example.com/demo',
    assetsDir: 'assets-out',
    imageTimeoutMs: 1,
    imageRetries: 0,
    fetchBinary: async () => new Promise((resolve) => {
      setTimeout(() => resolve({
        bytes: Buffer.from('late'),
        contentType: 'image/png'
      }), 50);
    }),
    writeFile: async () => {}
  });

  assert.equal(result.images.length, 0);
  assert.equal(result.failedImages.length, 1);
  assert.match(result.failedImages[0].error, /Timed out/);
  assert.match(result.warnings[0], /https:\/\/example.com\/slow.png/);
  assert.equal(dom.window.document.querySelector('img').getAttribute('src'), 'slow.png');
});

test('clears WeChat-style placeholder alt text after localization', async () => {
  const dom = new JSDOM('<article><img src="a.png" alt="图片"><img src="b.png" alt="Diagram"></article>', {
    url: 'https://example.com/demo'
  });

  await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://example.com/demo',
    assetsDir: 'assets-out',
    fetchBinary: async () => ({
      bytes: Buffer.from('img'),
      contentType: 'image/png'
    }),
    writeFile: async () => {}
  });

  const images = [...dom.window.document.querySelectorAll('img')];
  assert.equal(images[0].getAttribute('alt'), '');
  assert.equal(images[1].getAttribute('alt'), 'Diagram');
});
