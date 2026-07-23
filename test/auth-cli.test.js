import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { runAuthLogin, runAuthStatus, runAuthLogout } from '../src/browser/auth.js';
import {
  readStorageState,
  getStorageStatePath
} from '../src/browser/session.js';
import { runCli } from '../src/cli.js';

function withSessionsDir(fn) {
  return async (t) => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'article2md-auth-cli-'));
    const previous = process.env.ARTICLE2MD_SESSIONS_DIR;
    process.env.ARTICLE2MD_SESSIONS_DIR = root;

    t.after(async () => {
      if (previous === undefined) delete process.env.ARTICLE2MD_SESSIONS_DIR;
      else process.env.ARTICLE2MD_SESSIONS_DIR = previous;
      await rm(root, { recursive: true, force: true });
    });

    await fn(root);
  };
}

test('runAuthLogin saves storageState after confirm', withSessionsDir(async () => {
  const mockState = { cookies: [{ name: 'session', value: 'abc' }], origins: [] };
  let confirmed = false;
  let gotoUrl = null;

  const launch = async () => ({
    newContext: async () => ({
      newPage: async () => ({
        goto: async (url) => {
          gotoUrl = url;
        }
      }),
      storageState: async () => mockState
    }),
    close: async () => {}
  });

  const lines = [];
  await runAuthLogin('zhihu', {
    confirm: async () => {
      confirmed = true;
    },
    write: (line) => lines.push(line),
    launch
  });

  assert.equal(confirmed, true);
  assert.equal(gotoUrl, 'https://www.zhihu.com/signin');
  assert.deepEqual(await readStorageState('zhihu'), mockState);
  assert.match(lines.join('\n'), /Log in in the opened browser/);
  assert.match(lines.join('\n'), /Saved session to/);
}));

test('runAuthStatus reports present and missing sessions', withSessionsDir(async (root) => {
  const { writeStorageState } = await import('../src/browser/session.js');
  await writeStorageState('zhihu', { cookies: [], origins: [] });

  const lines = [];
  await runAuthStatus({ write: (line) => lines.push(line) });

  const output = lines.join('\n');
  assert.match(output, /zhihu: saved/);
  assert.match(output, new RegExp(getStorageStatePath('zhihu').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.match(output, /weixin: not logged in/);
}));

test('runAuthLogout deletes one or all profiles', withSessionsDir(async () => {
  const { writeStorageState } = await import('../src/browser/session.js');
  await writeStorageState('zhihu', { cookies: [], origins: [] });
  await writeStorageState('weixin', { cookies: [], origins: [] });

  await runAuthLogout('zhihu');
  assert.equal(await readStorageState('zhihu'), null);
  assert.notEqual(await readStorageState('weixin'), null);

  await runAuthLogout('all');
  assert.equal(await readStorageState('weixin'), null);
}));

test('help lists xiaohongshu auth profile', async () => {
  const lines = [];
  await runCli(['--help'], { write: (line) => lines.push(line) });
  assert.match(lines.join('\n'), /xiaohongshu/);
});

test('runAuthLogin accepts xiaohongshu profile', withSessionsDir(async () => {
  let gotoUrl = null;

  const launch = async () => ({
    newContext: async () => ({
      newPage: async () => ({
        goto: async (url) => {
          gotoUrl = url;
        }
      }),
      storageState: async () => ({ cookies: [], origins: [] })
    }),
    close: async () => {}
  });

  await runAuthLogin('xiaohongshu', {
    confirm: async () => {},
    write: () => {},
    launch
  });

  assert.equal(gotoUrl, 'https://www.xiaohongshu.com');
}));

test('runCli dispatches auth login', withSessionsDir(async () => {
  const calls = [];

  const exitCode = await runCli(['auth', 'login', 'weixin'], {
    write: () => {},
    runAuthLogin: async (profile, options) => {
      calls.push({ profile, hasWrite: typeof options.write === 'function' });
    }
  });

  assert.equal(exitCode, 0);
  assert.deepEqual(calls, [{ profile: 'weixin', hasWrite: true }]);
}));

test('runCli dispatches auth login xiaohongshu', withSessionsDir(async () => {
  const calls = [];

  const exitCode = await runCli(['auth', 'login', 'xiaohongshu'], {
    write: () => {},
    runAuthLogin: async (profile) => {
      calls.push(profile);
    }
  });

  assert.equal(exitCode, 0);
  assert.deepEqual(calls, ['xiaohongshu']);
}));

test('runCli dispatches auth status and logout', withSessionsDir(async () => {
  const statusLines = [];
  const logoutLines = [];
  const logoutCalls = [];

  assert.equal(
    await runCli(['auth', 'status'], {
      write: (line) => statusLines.push(line),
      runAuthStatus: async ({ write }) => {
        write('zhihu: not logged in');
        write('weixin: not logged in');
      }
    }),
    0
  );

  assert.equal(
    await runCli(['auth', 'logout', 'all'], {
      write: (line) => logoutLines.push(line),
      runAuthLogout: async (target) => {
        logoutCalls.push(target);
      }
    }),
    0
  );

  assert.deepEqual(statusLines, ['zhihu: not logged in', 'weixin: not logged in']);
  assert.deepEqual(logoutCalls, ['all']);
  assert.deepEqual(logoutLines, ['Logged out all.']);
}));
