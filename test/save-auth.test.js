import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { saveArticle } from '../src/archive/save.js';
import { localizeImages } from '../src/archive/images.js';
import { writeStorageState } from '../src/browser/session.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'login-wall');

test('throws actionable error when Zhihu login wall and no session', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-auth-'));
  const zhihuSigninHtml = await readFile(path.join(dir, 'zhihu-signin.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://zhuanlan.zhihu.com/p/1',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://www.zhihu.com/signin',
          title: '登录',
          html: zhihuSigninHtml,
          authProfile: 'zhihu',
          usedSession: false
        })
      }),
      /auth login zhihu/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('throws expired-link error for WeChat expiry page', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-auth-'));
  const weixinExpiredHtml = await readFile(path.join(dir, 'weixin-expired.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://mp.weixin.qq.com/s/x',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://mp.weixin.qq.com/s/x',
          title: '微信公众平台',
          html: weixinExpiredHtml,
          authProfile: 'weixin',
          usedSession: false
        })
      }),
      /expired|过期|删除/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('localizeImages forwards Referer via injected fetchBinary', async () => {
  const dom = new JSDOM('<article><img src="https://cdn.example.com/x.jpg" alt="Photo"></article>', {
    url: 'https://mp.weixin.qq.com/s/x'
  });
  let capturedHeaders;

  await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://mp.weixin.qq.com/s/x',
    assetsDir: 'assets-out',
    headers: { Referer: 'https://mp.weixin.qq.com/' },
    fetchBinary: async (url, headers) => {
      capturedHeaders = headers;
      return { bytes: Buffer.from('x'), contentType: 'image/jpeg' };
    },
    writeFile: async () => {}
  });

  assert.equal(capturedHeaders.Referer, 'https://mp.weixin.qq.com/');
});

test('localizeImages filters cookies per image URL', async () => {
  const dom = new JSDOM(`
    <article>
      <img src="https://cdn.example.com/a.jpg" alt="A">
      <img src="https://other.example.org/b.jpg" alt="B">
    </article>
  `, {
    url: 'https://mp.weixin.qq.com/s/x'
  });
  const captured = [];

  await localizeImages({
    document: dom.window.document,
    pageUrl: 'https://mp.weixin.qq.com/s/x',
    assetsDir: 'assets-out',
    headers: { Referer: 'https://mp.weixin.qq.com/' },
    storageState: {
      cookies: [
        { name: 'cdn', value: '1', domain: 'cdn.example.com', path: '/' },
        { name: 'other', value: '2', domain: 'other.example.org', path: '/' },
        { name: 'skip', value: '3', domain: 'unrelated.com', path: '/' }
      ],
      origins: []
    },
    fetchBinary: async (url, headers) => {
      captured.push({ url, cookie: headers.Cookie ?? '' });
      return { bytes: Buffer.from('x'), contentType: 'image/jpeg' };
    },
    writeFile: async () => {}
  });

  assert.equal(captured.length, 2);
  assert.match(captured[0].cookie, /cdn=1/);
  assert.doesNotMatch(captured[0].cookie, /other=2/);
  assert.match(captured[1].cookie, /other=2/);
  assert.doesNotMatch(captured[1].cookie, /cdn=1/);
});

test('saveArticle forwards Referer and Cookie to image fetch', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-auth-'));
  const sessionsRoot = await mkdtemp(path.join(os.tmpdir(), 'article2md-sessions-'));
  const previousSessionsDir = process.env.ARTICLE2MD_SESSIONS_DIR;
  process.env.ARTICLE2MD_SESSIONS_DIR = sessionsRoot;
  let capturedHeaders;

  const weixinHtml = `
    <html><body>
      <h1 id="activity-name">示例文章标题</h1>
      <div id="js_name">示例公众号</div>
      <div id="js_content">
        <p>这是一篇正常的微信公众号文章内容，包含足够长的正文以通过提取质量检查。</p>
        <p>第二段补充说明，确保适配器提取长度超过阈值。</p>
        <img src="https://cdn.example.com/article-image.png" alt="配图">
      </div>
    </body></html>
  `;

  try {
    await writeStorageState('weixin', {
      cookies: [
        { name: 'wx_sid', value: 'abc123', domain: 'cdn.example.com', path: '/' },
        { name: 'other', value: 'nope', domain: 'other.com', path: '/' }
      ],
      origins: []
    });

    await saveArticle({
      url: 'https://mp.weixin.qq.com/s/x',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://mp.weixin.qq.com/s/x',
        title: '示例文章标题',
        html: weixinHtml,
        authProfile: 'weixin',
        usedSession: true
      }),
      fetchBinary: async (url, headers) => {
        capturedHeaders = headers;
        return { bytes: Buffer.from('image-bytes'), contentType: 'image/png' };
      }
    });

    assert.equal(capturedHeaders.Referer, 'https://mp.weixin.qq.com/');
    assert.match(capturedHeaders.Cookie, /wx_sid=abc123/);
    assert.doesNotMatch(capturedHeaders.Cookie ?? '', /other=nope/);
  } finally {
    if (previousSessionsDir === undefined) delete process.env.ARTICLE2MD_SESSIONS_DIR;
    else process.env.ARTICLE2MD_SESSIONS_DIR = previousSessionsDir;
    await rm(tmp, { recursive: true, force: true });
    await rm(sessionsRoot, { recursive: true, force: true });
  }
});

test('prefers WeChat verification error over session expired when hint is manual', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-auth-'));
  const weixinVerifyHtml = await readFile(path.join(dir, 'weixin-verify.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://mp.weixin.qq.com/s/x',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://mp.weixin.qq.com/s/x',
          title: '微信公众平台',
          html: weixinVerifyHtml,
          authProfile: 'weixin',
          usedSession: true
        })
      }),
      /verification required/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
