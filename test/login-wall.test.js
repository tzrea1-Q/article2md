import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { detectBotChallenge, detectLoginWall, detectWeixinExpired } from '../src/browser/login-wall.js';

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

const mediumDir = path.join(import.meta.dirname, 'fixtures', 'medium');
const substackDir = path.join(import.meta.dirname, 'fixtures', 'substack');

test('detects a truncated Medium member-only story', async () => {
  const html = await readFile(path.join(mediumDir, 'member-wall.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://medium.com/@writer/a-locked-story-1a2b3c',
    authProfile: 'medium'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'auth_login');
  assert.equal(result.reason, 'medium login required');
});

test('does not block a full member story rendered with a session', async () => {
  const html = await readFile(path.join(mediumDir, 'member-full.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://medium.com/@writer/a-readable-story-1a2b3c',
    authProfile: 'medium'
  });
  assert.equal(result.blocked, false);
});

test('detects a Substack paid-subscriber paywall', async () => {
  const html = await readFile(path.join(substackDir, 'paywall.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://example.substack.com/p/a-paid-post',
    authProfile: 'substack'
  });
  assert.equal(result.blocked, true);
  assert.equal(result.hint, 'auth_login');
  assert.equal(result.reason, 'substack login required');
});

test('detects a Cloudflare bot challenge page', async () => {
  const html = await readFile(path.join(dir, 'cloudflare-challenge.html'), 'utf8');
  const result = detectBotChallenge({ html });
  assert.equal(result.challenged, true);
});

test('detects the full Cloudflare block page even with a long body', async () => {
  const blockText = 'Please enable cookies. Sorry, you have been blocked. Why have I been blocked? '.repeat(25);
  const html = `<html><head><title>Attention Required! | Cloudflare</title></head><body><p>${blockText}</p></body></html>`;
  const result = detectBotChallenge({ html });
  assert.equal(result.challenged, true);
});

test('does not flag long articles that mention challenge vendors', async () => {
  const padding = 'A real article paragraph about web infrastructure. '.repeat(40);
  const html = `<html><head><title>How Cloudflare works</title></head><body><article><p>${padding}</p><p>See /cdn-cgi/challenge-platform internals.</p></article></body></html>`;
  const result = detectBotChallenge({ html });
  assert.equal(result.challenged, false);
});

test('does not flag Medium markers for other profiles', async () => {
  const html = await readFile(path.join(mediumDir, 'member-wall.html'), 'utf8');
  const result = detectLoginWall({
    html,
    url: 'https://example.com/article',
    authProfile: null
  });
  assert.equal(result.blocked, false);
});
