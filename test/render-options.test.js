import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveRenderSession } from '../src/browser/render.js';

test('resolveRenderSession marks usedSession when profile and state exist', () => {
  assert.deepEqual(
    resolveRenderSession({
      url: 'https://zhuanlan.zhihu.com/p/1',
      storageState: { cookies: [], origins: [] }
    }),
    { authProfile: 'zhihu', usedSession: true }
  );

  assert.deepEqual(
    resolveRenderSession({ url: 'https://openai.com/x', storageState: null }),
    { authProfile: null, usedSession: false }
  );
});
