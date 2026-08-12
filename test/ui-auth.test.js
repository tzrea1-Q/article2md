import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createUiServer } from '../src/ui/server.js';

test('GET /api/auth/status returns injected session status', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const sessions = [
    { id: 'zhihu', present: true, savedAt: '2026-07-21T10:00:00.000Z', path: '/tmp/zhihu/storageState.json' },
    { id: 'weixin', present: false, savedAt: null, path: '/tmp/weixin/storageState.json' }
  ];
  const server = createUiServer({
    cwd: tmp,
    listSessionStatus: async () => sessions
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/status`);

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(response.body.sessions, sessions);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/logout dispatches deleteStorageState', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    deleteStorageState: async (profile) => {
      calls.push(profile);
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      body: { profile: 'zhihu' }
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(calls, ['zhihu']);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/logout accepts all profiles', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    deleteStorageState: async (profile) => {
      calls.push(profile);
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      body: { profile: 'all' }
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(calls, ['all']);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/login accepts xiaohongshu profile', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    runAuthLogin: async (profile, options) => {
      calls.push({ profile, hasConfirm: typeof options?.confirm === 'function' });
      await options.confirm();
    }
  });

  try {
    const baseUrl = await listen(server);
    const loginPromise = fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: { profile: 'xiaohongshu' }
    });

    await delay(20);

    const confirmResponse = await fetchJson(`${baseUrl}/api/auth/login/confirm`, {
      method: 'POST',
      body: { profile: 'xiaohongshu' }
    });
    assert.equal(confirmResponse.status, 200);

    const response = await loginPromise;

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(calls, [{ profile: 'xiaohongshu', hasConfirm: true }]);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/logout accepts xiaohongshu profile', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    deleteStorageState: async (profile) => {
      calls.push(profile);
    }
  });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      body: { profile: 'xiaohongshu' }
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(calls, ['xiaohongshu']);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/login stubs runAuthLogin without launching browser', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const calls = [];
  const server = createUiServer({
    cwd: tmp,
    runAuthLogin: async (profile, options) => {
      calls.push({ profile, hasConfirm: typeof options?.confirm === 'function' });
      await options.confirm();
    }
  });

  try {
    const baseUrl = await listen(server);
    const loginPromise = fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: { profile: 'weixin' }
    });

    await delay(20);

    const confirmResponse = await fetchJson(`${baseUrl}/api/auth/login/confirm`, {
      method: 'POST',
      body: { profile: 'weixin' }
    });
    assert.equal(confirmResponse.status, 200);

    const response = await loginPromise;

    assert.equal(response.status, 200);
    assert.equal(response.body.ok, true);
    assert.deepEqual(calls, [{ profile: 'weixin', hasConfirm: true }]);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/login/confirm resolves pending login', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  let confirmCalled = false;
  let loginDone = false;

  const server = createUiServer({
    cwd: tmp,
    runAuthLogin: async (profile, options) => {
      assert.equal(profile, 'zhihu');
      await options.confirm();
      confirmCalled = true;
    }
  });

  try {
    const baseUrl = await listen(server);
    const loginPromise = fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: { profile: 'zhihu' }
    });

    await delay(20);

    const confirmResponse = await fetchJson(`${baseUrl}/api/auth/login/confirm`, {
      method: 'POST',
      body: { profile: 'zhihu' }
    });

    assert.equal(confirmResponse.status, 200);
    assert.equal(confirmResponse.body.ok, true);

    const loginResponse = await loginPromise;
    assert.equal(loginResponse.status, 200);
    assert.equal(loginResponse.body.ok, true);
    assert.equal(confirmCalled, true);
    loginDone = true;
    assert.equal(loginDone, true);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/login/confirm returns error when no pending login', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/login/confirm`, {
      method: 'POST',
      body: { profile: 'weixin' }
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.ok, false);
    assert.match(response.body.error, /pending login/i);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/login returns validation errors for unknown profile', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      body: { profile: 'unknown' }
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.ok, false);
    assert.match(response.body.error, /profile/i);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('POST /api/auth/logout returns validation errors for unknown profile', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);
    const response = await fetchJson(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      body: { profile: 'unknown' }
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.ok, false);
    assert.match(response.body.error, /profile/i);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

test('serves auth settings section in local UI shell', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-auth-'));
  const server = createUiServer({ cwd: tmp });

  try {
    const baseUrl = await listen(server);
    const page = await fetchText(`${baseUrl}/`);
    const app = await fetchText(`${baseUrl}/app.js`);
    const i18n = await fetchText(`${baseUrl}/i18n.js`);

    assert.match(page.body, /id="authSection"/);
    assert.match(page.body, /id="authStatus"/);
    assert.match(page.body, /data-i18n="auth\.title"/);
    assert.match(page.body, /id="loginZhihuButton"/);
    assert.match(page.body, /id="loginWeixinButton"/);
    assert.match(page.body, /id="loginXiaohongshuButton"/);
    assert.match(page.body, /id="loginConfirmButton"/);
    assert.match(page.body, /id="logoutXiaohongshuButton"/);
    assert.match(page.body, /id="logoutAllButton"/);

    assert.match(app.body, /\/api\/auth\/status/);
    assert.match(app.body, /\/api\/auth\/login\/confirm/);
    assert.match(app.body, /confirmPendingLogin/);

    assert.match(i18n.body, /auth\.title/);
    assert.match(i18n.body, /auth\.loginConfirm/);
    assert.match(i18n.body, /登录知乎/);
    assert.match(i18n.body, /auth\.xiaohongshu/);
    assert.match(i18n.body, /登录小红书/);
  } finally {
    await close(server);
    await rm(tmp, { recursive: true, force: true });
  }
});

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      resolve(`http://127.0.0.1:${address.port}`);
    });
  });
}

function close(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

async function fetchText(url) {
  const response = await fetch(url);
  return {
    status: response.status,
    contentType: response.headers.get('content-type') ?? '',
    body: await response.text()
  };
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    method: options.method ?? 'GET',
    headers: {
      'content-type': 'application/json'
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  return {
    status: response.status,
    body: await response.json()
  };
}
