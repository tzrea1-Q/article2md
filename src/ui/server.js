import http from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAuthLogin as defaultRunAuthLogin } from '../browser/auth.js';
import {
  AUTH_PROFILE_IDS,
  deleteStorageState as defaultDeleteStorageState,
  listSessionStatus as defaultListSessionStatus
} from '../browser/session.js';
import { saveArticle as defaultSaveArticle } from '../archive/save.js';
import { runBatch as defaultRunBatch } from '../batch.js';
import { loadConfig } from '../config.js';

const LOGIN_PROFILES = new Set(AUTH_PROFILE_IDS);
const AUTH_PROFILES = new Set([...AUTH_PROFILE_IDS, 'all']);

const pendingAuthConfirms = new Map();

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MAX_BODY_BYTES = 1024 * 1024;

export function createUiServer({
  cwd = process.cwd(),
  saveArticle = defaultSaveArticle,
  runBatch = defaultRunBatch,
  listSessionStatus = defaultListSessionStatus,
  runAuthLogin = defaultRunAuthLogin,
  deleteStorageState = defaultDeleteStorageState
} = {}) {
  return http.createServer(async (request, response) => {
    try {
      await handleRequest({
        request,
        response,
        cwd,
        saveArticle,
        runBatch,
        listSessionStatus,
        runAuthLogin,
        deleteStorageState
      });
    } catch (error) {
      writeJson(response, 500, {
        ok: false,
        error: error?.message ?? String(error)
      });
    }
  });
}

export function startUiServer({ cwd = process.cwd(), port = 4312, host = '127.0.0.1' } = {}) {
  const server = createUiServer({ cwd });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      const address = server.address();
      const urlHost = host === '127.0.0.1' ? 'localhost' : host;
      resolve({
        server,
        port: address.port,
        host,
        url: `http://${urlHost}:${address.port}`
      });
    });
  });
}

async function handleRequest({
  request,
  response,
  cwd,
  saveArticle,
  runBatch,
  listSessionStatus,
  runAuthLogin,
  deleteStorageState
}) {
  const url = new URL(request.url, 'http://localhost');

  if (request.method === 'GET' && url.pathname === '/api/config') {
    const config = await loadConfig(cwd);
    writeJson(response, 200, {
      ok: true,
      cwd,
      config,
      outDir: path.resolve(cwd, config.out)
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/archive') {
    await handleArchiveRequest({ request, response, cwd, saveArticle, runBatch });
    return;
  }

  if (request.method === 'GET' && url.pathname === '/api/auth/status') {
    const sessions = await listSessionStatus();
    writeJson(response, 200, {
      ok: true,
      sessions
    });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login') {
    await handleAuthLoginRequest({ request, response, runAuthLogin });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/login/confirm') {
    await handleAuthLoginConfirmRequest({ request, response });
    return;
  }

  if (request.method === 'POST' && url.pathname === '/api/auth/logout') {
    await handleAuthLogoutRequest({ request, response, deleteStorageState });
    return;
  }

  if (request.method === 'GET') {
    await serveStatic(url.pathname, response);
    return;
  }

  writeJson(response, 405, {
    ok: false,
    error: 'Method not allowed.'
  });
}

async function handleAuthLoginRequest({ request, response, runAuthLogin }) {
  let payload;

  try {
    payload = await readJsonBody(request);
    validateAuthLoginPayload(payload);
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: error?.message ?? String(error)
    });
    return;
  }

  try {
    await runAuthLogin(payload.profile, {
      confirm: () => waitForAuthConfirm(payload.profile)
    });
    writeJson(response, 200, { ok: true });
  } catch (error) {
    writeJson(response, 500, {
      ok: false,
      error: error?.message ?? String(error)
    });
  } finally {
    pendingAuthConfirms.delete(payload.profile);
  }
}

async function handleAuthLoginConfirmRequest({ request, response }) {
  let payload;

  try {
    payload = await readJsonBody(request);
    validateAuthLoginPayload(payload);
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: error?.message ?? String(error)
    });
    return;
  }

  try {
    confirmAuthLogin(payload.profile);
    writeJson(response, 200, { ok: true });
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: error?.message ?? String(error)
    });
  }
}

function waitForAuthConfirm(profile) {
  return new Promise((resolve, reject) => {
    const existing = pendingAuthConfirms.get(profile);
    if (existing?.reject) {
      existing.reject(new Error('Login replaced by a new attempt.'));
    }

    pendingAuthConfirms.set(profile, { resolve, reject });
  });
}

function confirmAuthLogin(profile) {
  const pending = pendingAuthConfirms.get(profile);
  if (!pending) {
    throw new Error('No pending login for this profile.');
  }

  pending.resolve();
}

async function handleAuthLogoutRequest({ request, response, deleteStorageState }) {
  let payload;

  try {
    payload = await readJsonBody(request);
    validateAuthLogoutPayload(payload);
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: error?.message ?? String(error)
    });
    return;
  }

  try {
    await deleteStorageState(payload.profile);
    writeJson(response, 200, { ok: true });
  } catch (error) {
    writeJson(response, 500, {
      ok: false,
      error: error?.message ?? String(error)
    });
  }
}

function validateAuthLoginPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('A JSON request body is required.');
  }

  if (!LOGIN_PROFILES.has(payload.profile)) {
    throw new Error(`profile must be ${formatProfileList(LOGIN_PROFILES)}.`);
  }
}

function validateAuthLogoutPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('A JSON request body is required.');
  }

  if (!AUTH_PROFILES.has(payload.profile)) {
    throw new Error(`profile must be ${formatProfileList(AUTH_PROFILES)}.`);
  }
}

function formatProfileList(profiles) {
  const values = [...profiles].map((profile) => `"${profile}"`);
  if (values.length <= 1) {
    return values[0] ?? '';
  }

  return `${values.slice(0, -1).join(', ')} or ${values.at(-1)}`;
}

async function handleArchiveRequest({ request, response, cwd, saveArticle, runBatch }) {
  let payload;

  try {
    payload = await readJsonBody(request);
    validateArchivePayload(payload);
  } catch (error) {
    writeJson(response, 400, {
      ok: false,
      error: error?.message ?? String(error)
    });
    return;
  }

  try {
    const options = await buildArchiveOptions({ cwd, payload });

    if (payload.mode === 'batch') {
      const tempList = await writeSubmittedUrls(payload.urls);
      let result;

      try {
        result = await runBatch({
          listPath: tempList.listPath,
          ...options
        });
      } finally {
        await rm(tempList.tempDir, { recursive: true, force: true });
      }

      writeJson(response, 200, {
        ok: true,
        mode: 'batch',
        result: normalizeBatchResult(result)
      });
      return;
    }

    const result = await saveArticle({
      url: payload.url.trim(),
      ...options
    });

    writeJson(response, 200, {
      ok: true,
      mode: 'single',
      result: normalizeSaveResult(result)
    });
  } catch (error) {
    writeJson(response, 500, {
      ok: false,
      error: error?.message ?? String(error)
    });
  }
}

async function buildArchiveOptions({ cwd, payload }) {
  const config = await loadConfig(cwd);
  const out = typeof payload.out === 'string' && payload.out.trim()
    ? payload.out.trim()
    : config.out;

  return {
    outDir: path.resolve(cwd, out),
    force: Boolean(payload.force ?? config.force),
    skipExisting: Boolean(payload.skipExisting ?? config.skipExisting),
    dryRun: Boolean(payload.dryRun ?? config.dryRun),
    frontMatter: Boolean(payload.frontMatter ?? config.frontMatter),
    imageRetries: normalizeInteger(payload.imageRetries, config.imageRetries, 'imageRetries', 0),
    imageTimeoutMs: normalizeInteger(payload.imageTimeoutMs, config.imageTimeoutMs, 'imageTimeoutMs', 1)
  };
}

function validateArchivePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('A JSON request body is required.');
  }

  if (payload.force && payload.skipExisting) {
    throw new Error('Cannot use force and skipExisting together.');
  }

  if (payload.mode === 'single') {
    if (typeof payload.url !== 'string' || !payload.url.trim()) {
      throw new Error('URL is required.');
    }
    return;
  }

  if (payload.mode === 'batch') {
    if (typeof payload.urls !== 'string' || !payload.urls.trim()) {
      throw new Error('Batch URLs are required.');
    }
    return;
  }

  throw new Error('Mode must be "single" or "batch".');
}

function normalizeInteger(value, fallback, name, minimum) {
  const candidate = value ?? fallback;
  const parsed = Number(candidate);

  if (!Number.isInteger(parsed) || parsed < minimum) {
    throw new Error(`${name} must be an integer greater than or equal to ${minimum}.`);
  }

  return parsed;
}

async function writeSubmittedUrls(urls) {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'article2md-ui-batch-'));
  const listPath = path.join(tempDir, 'urls.txt');
  await writeFile(listPath, urls, 'utf8');
  return { tempDir, listPath };
}

function normalizeSaveResult(result) {
  if (result.skipped) {
    return {
      status: 'skipped',
      articleDir: result.articleDir
    };
  }

  if (result.dryRun) {
    return {
      status: 'dry-run',
      articleDir: result.articleDir,
      exists: result.exists,
      title: result.article?.title,
      source: result.source
    };
  }

  return {
    status: 'success',
    articleDir: result.articleDir,
    markdownPath: result.markdownPath,
    manifestPath: result.manifestPath,
    title: result.manifest?.title,
    source: result.manifest?.source,
    quality: result.manifest?.quality,
    warnings: result.manifest?.warnings ?? []
  };
}

function normalizeBatchResult(result) {
  return {
    reportPath: result.reportPath,
    summary: result.summary,
    items: result.items,
    raw: result.raw
  };
}

async function readJsonBody(request) {
  let size = 0;
  const chunks = [];

  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      throw new Error('Request body is too large.');
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw.trim()) {
    throw new Error('A JSON request body is required.');
  }

  return JSON.parse(raw);
}

async function serveStatic(pathname, response) {
  const fileName = pathname === '/' ? 'index.html' : pathname.slice(1);
  const staticPath = safeStaticPath(fileName);

  if (!staticPath) {
    writeJson(response, 404, {
      ok: false,
      error: 'Not found.'
    });
    return;
  }

  try {
    const body = await readFile(staticPath);
    response.writeHead(200, {
      'content-type': contentTypeFor(staticPath)
    });
    response.end(body);
  } catch (error) {
    if (error.code === 'ENOENT') {
      writeJson(response, 404, {
        ok: false,
        error: 'Not found.'
      });
      return;
    }

    throw error;
  }
}

function safeStaticPath(fileName) {
  const resolved = path.resolve(PUBLIC_DIR, fileName);
  const relative = path.relative(PUBLIC_DIR, resolved);

  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    return null;
  }

  return resolved;
}

function contentTypeFor(filePath) {
  if (filePath.endsWith('.html')) {
    return 'text/html; charset=utf-8';
  }
  if (filePath.endsWith('.css')) {
    return 'text/css; charset=utf-8';
  }
  if (filePath.endsWith('.js')) {
    return 'application/javascript; charset=utf-8';
  }
  return 'application/octet-stream';
}

function writeJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8'
  });
  response.end(`${JSON.stringify(body, null, 2)}\n`);
}
