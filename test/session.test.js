import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  resolveAuthProfile,
  getSessionsDir,
  writeStorageState,
  readStorageState,
  deleteStorageState,
  listSessionStatus,
  cookieHeaderFromStorageState,
  cookieMatchesUrl
} from '../src/browser/session.js';

test('resolveAuthProfile maps Zhihu and Weixin URLs and source ids', () => {
  assert.equal(resolveAuthProfile('https://zhuanlan.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://www.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://mp.weixin.qq.com/s/abc'), 'weixin');
  assert.equal(resolveAuthProfile('zhihu'), 'zhihu');
  assert.equal(resolveAuthProfile('weixin'), 'weixin');
  assert.equal(resolveAuthProfile('https://openai.com/blog/x'), null);
});

test('resolveAuthProfile maps Xiaohongshu and short-link hosts', () => {
  assert.equal(resolveAuthProfile('https://www.xiaohongshu.com/explore/abc'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('https://www.xiaohongshu.com/discovery/item/abc'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('https://xhslink.com/m/abcdef'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('xiaohongshu'), 'xiaohongshu');
  assert.equal(resolveAuthProfile('https://medium.com/@writer/story-1a2b3c'), 'medium');
  assert.equal(resolveAuthProfile('https://blog.medium.com/update-3f4d5e'), 'medium');
  assert.equal(resolveAuthProfile('https://example.substack.com/p/a-post'), 'substack');
});

test('write/read/delete storageState under ARTICLE2MD_SESSIONS_DIR', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'article2md-sessions-'));
  const previous = process.env.ARTICLE2MD_SESSIONS_DIR;
  process.env.ARTICLE2MD_SESSIONS_DIR = root;

  try {
    assert.equal(getSessionsDir(), root);
    assert.equal(await readStorageState('zhihu'), null);

    await writeStorageState('zhihu', { cookies: [{ name: 'z', value: '1' }], origins: [] });
    const state = await readStorageState('zhihu');
    assert.equal(state.cookies[0].name, 'z');

    const status = await listSessionStatus();
    assert.equal(status.find((s) => s.id === 'zhihu').present, true);
    assert.match(status.find((s) => s.id === 'zhihu').savedAt, /^\d{4}-/);

    await deleteStorageState('zhihu');
    assert.equal(await readStorageState('zhihu'), null);
  } finally {
    if (previous === undefined) delete process.env.ARTICLE2MD_SESSIONS_DIR;
    else process.env.ARTICLE2MD_SESSIONS_DIR = previous;
    await rm(root, { recursive: true, force: true });
  }
});

test('cookieHeaderFromStorageState filters cookies by request URL domain, path, and expiry', () => {
  const state = {
    cookies: [
      { name: 'match', value: '1', domain: 'cdn.example.com', path: '/' },
      { name: 'sub', value: '2', domain: '.example.com', path: '/' },
      { name: 'other', value: '3', domain: 'other.com', path: '/' },
      { name: 'path', value: '4', domain: 'cdn.example.com', path: '/images' },
      { name: 'expired', value: '5', domain: 'cdn.example.com', path: '/', expires: 1 }
    ],
    origins: []
  };

  const header = cookieHeaderFromStorageState(state, 'https://cdn.example.com/a.png');
  assert.match(header, /match=1/);
  assert.match(header, /sub=2/);
  assert.doesNotMatch(header, /other=3/);
  assert.doesNotMatch(header, /path=4/);
  assert.doesNotMatch(header, /expired=5/);
});

test('cookieMatchesUrl accepts host-only and domain cookies', () => {
  assert.equal(
    cookieMatchesUrl({ name: 'a', domain: 'cdn.example.com', path: '/' }, 'https://cdn.example.com/x'),
    true
  );
  assert.equal(
    cookieMatchesUrl({ name: 'a', domain: '.example.com', path: '/' }, 'https://img.example.com/x'),
    true
  );
  assert.equal(
    cookieMatchesUrl({ name: 'a', domain: 'cdn.example.com', path: '/images' }, 'https://cdn.example.com/x'),
    false
  );
});
