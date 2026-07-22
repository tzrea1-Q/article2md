import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { detectLoginWall, detectWeixinExpired } from '../src/browser/login-wall.js';

const dir = path.join(import.meta.dirname, 'fixtures', 'login-wall');

test('detects Zhihu sign-in interstitial', async () => {
  const html = await readFile(path.join(dir, 'zhihu-signin.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://www.zhihu.com/signin?next=%2Fp%2F1',
    authProfile: 'zhihu'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'auth_login');
});

test('does not block readable Zhihu article HTML', async () => {
  const html = await readFile(path.join(dir, 'zhihu-ok.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://zhuanlan.zhihu.com/p/1',
    authProfile: 'zhihu'
  });
  assert.equal(result.blocked, false);
});

test('detects WeChat verification page as manual hint', async () => {
  const html = await readFile(path.join(dir, 'weixin-verify.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://mp.weixin.qq.com/s/abc',
    authProfile: 'weixin'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'manual');
});

test('detects expired WeChat link', async () => {
  const html = await readFile(path.join(dir, 'weixin-expired.html'), 'utf8');
  const result = detectWeixinExpired({ html, url: 'https://mp.weixin.qq.com/s/abc' });
  assert.equal(result.expired, true);
});
