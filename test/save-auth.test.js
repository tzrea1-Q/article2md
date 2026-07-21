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
