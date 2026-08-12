import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const AUTH_PROFILES = {
  zhihu: {
    id: 'zhihu',
    domains: ['zhihu.com', 'zhuanlan.zhihu.com'],
    loginUrl: 'https://www.zhihu.com/signin'
  },
  weixin: {
    id: 'weixin',
    domains: ['mp.weixin.qq.com'],
    loginUrl: 'https://mp.weixin.qq.com/'
  },
  xiaohongshu: {
    id: 'xiaohongshu',
    domains: ['xiaohongshu.com'],
    loginUrl: 'https://www.xiaohongshu.com',
    entranceDomains: ['xhslink.com']
  },
  medium: {
    id: 'medium',
    domains: ['medium.com'],
    loginUrl: 'https://medium.com/m/signin'
  },
  substack: {
    id: 'substack',
    domains: ['substack.com'],
    loginUrl: 'https://substack.com/sign-in'
  }
};

export const AUTH_PROFILE_IDS = Object.keys(AUTH_PROFILES);
const PROFILE_IDS = AUTH_PROFILE_IDS;

function domainMatches(host, domain) {
  const normalizedDomain = domain.toLowerCase().replace(/^www\./, '');
  return host === normalizedDomain || host.endsWith(`.${normalizedDomain}`);
}

export function getSessionsDir() {
  return process.env.ARTICLE2MD_SESSIONS_DIR ?? path.join(os.homedir(), '.article2md', 'sessions');
}

export function getStorageStatePath(profileId) {
  return path.join(getSessionsDir(), profileId, 'storageState.json');
}

export function getMetaPath(profileId) {
  return path.join(getSessionsDir(), profileId, 'meta.json');
}

export function resolveAuthProfile(urlOrSourceId) {
  if (AUTH_PROFILE_IDS.includes(urlOrSourceId)) {
    return urlOrSourceId;
  }

  let parsed;
  try {
    parsed = new URL(urlOrSourceId);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

  for (const profile of Object.values(AUTH_PROFILES)) {
    if (profile.domains.some((domain) => domainMatches(host, domain))) {
      return profile.id;
    }
    if (profile.entranceDomains?.some((domain) => domainMatches(host, domain))) {
      return profile.id;
    }
  }

  return null;
}

async function fileExists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function readStorageState(profileId) {
  const filePath = getStorageStatePath(profileId);
  if (!(await fileExists(filePath))) {
    return null;
  }

  const raw = await readFile(filePath, 'utf8');
  return JSON.parse(raw);
}

export async function writeStorageState(profileId, state, meta = {}) {
  const profile = AUTH_PROFILES[profileId];
  const profileDir = path.join(getSessionsDir(), profileId);
  await mkdir(profileDir, { recursive: true });

  await writeFile(getStorageStatePath(profileId), `${JSON.stringify(state, null, 2)}\n`, 'utf8');
  await writeFile(
    getMetaPath(profileId),
    `${JSON.stringify(
      {
        savedAt: new Date().toISOString(),
        hostnames: profile.domains,
        ...meta
      },
      null,
      2
    )}\n`,
    'utf8'
  );
}

export async function deleteStorageState(profileId) {
  if (profileId === 'all') {
    await Promise.all(PROFILE_IDS.map((id) => deleteStorageState(id)));
    return;
  }

  await rm(path.join(getSessionsDir(), profileId), { recursive: true, force: true });
}

export function cookieMatchesUrl(cookie, requestUrl) {
  if (!cookie?.name || !requestUrl) {
    return false;
  }

  let url;
  try {
    url = new URL(requestUrl);
  } catch {
    return false;
  }

  if (cookie.expires != null && cookie.expires !== -1) {
    const nowSecs = Date.now() / 1000;
    if (cookie.expires < nowSecs) {
      return false;
    }
  }

  const host = url.hostname.toLowerCase();
  const domain = (cookie.domain ?? '').toLowerCase();
  if (!domain) {
    return false;
  }

  if (domain.startsWith('.')) {
    const bare = domain.slice(1);
    if (host !== bare && !host.endsWith(domain)) {
      return false;
    }
  } else if (host !== domain) {
    return false;
  }

  const cookiePath = cookie.path || '/';
  const requestPath = url.pathname || '/';
  if (!requestPath.startsWith(cookiePath)) {
    return false;
  }

  return true;
}

export function cookieHeaderFromStorageState(storageState, requestUrl) {
  if (!storageState?.cookies?.length) {
    return '';
  }

  const cookies = requestUrl
    ? storageState.cookies.filter((cookie) => cookieMatchesUrl(cookie, requestUrl))
    : storageState.cookies;

  return cookies
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join('; ');
}

export async function listSessionStatus() {
  return Promise.all(
    PROFILE_IDS.map(async (id) => {
      const storagePath = getStorageStatePath(id);
      const present = await fileExists(storagePath);
      let savedAt = null;

      if (present) {
        const metaPath = getMetaPath(id);
        if (await fileExists(metaPath)) {
          const meta = JSON.parse(await readFile(metaPath, 'utf8'));
          savedAt = meta.savedAt ?? null;
        }
      }

      return {
        id,
        present,
        savedAt,
        path: storagePath
      };
    })
  );
}
