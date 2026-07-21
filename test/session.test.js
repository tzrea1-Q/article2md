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
  listSessionStatus
} from '../src/browser/session.js';

test('resolveAuthProfile maps Zhihu and Weixin URLs and source ids', () => {
  assert.equal(resolveAuthProfile('https://zhuanlan.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://www.zhihu.com/p/123'), 'zhihu');
  assert.equal(resolveAuthProfile('https://mp.weixin.qq.com/s/abc'), 'weixin');
  assert.equal(resolveAuthProfile('zhihu'), 'zhihu');
  assert.equal(resolveAuthProfile('weixin'), 'weixin');
  assert.equal(resolveAuthProfile('https://openai.com/blog/x'), null);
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
