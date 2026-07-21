import readline from 'node:readline';
import { chromium } from 'playwright';
import { DEFAULT_USER_AGENT } from './user-agent.js';
import {
  AUTH_PROFILES,
  writeStorageState,
  listSessionStatus,
  deleteStorageState,
  getStorageStatePath
} from './session.js';


export async function runAuthLogin(profileId, {
  confirm,
  write = console.log,
  launch = chromium.launch
} = {}) {
  if (!AUTH_PROFILES[profileId]) {
    throw new Error(`Unknown auth profile: ${profileId}. Use zhihu or weixin.`);
  }

  const browser = await launch({ headless: false });

  try {
    const context = await browser.newContext({ userAgent: DEFAULT_USER_AGENT });
    const page = await context.newPage();
    await page.goto(AUTH_PROFILES[profileId].loginUrl);

    if (confirm) {
      write('Log in in the opened browser, then confirm when you are done.');
    } else {
      write('Log in in the opened browser, then press Enter here...');
    }
    await (confirm ?? defaultConfirm)({ page, context, browser });

    const state = await context.storageState();
    await writeStorageState(profileId, state);

    const savedPath = getStorageStatePath(profileId);
    write(`Saved session to ${savedPath}`);
  } finally {
    await browser.close();
  }
}

function defaultConfirm() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    rl.question('', () => {
      rl.close();
      resolve();
    });
  });
}

export async function runAuthStatus({ write = console.log } = {}) {
  const sessions = await listSessionStatus();

  for (const session of sessions) {
    if (session.present) {
      write(`${session.id}: saved at ${session.savedAt} (${session.path})`);
    } else {
      write(`${session.id}: not logged in`);
    }
  }
}

export async function runAuthLogout(target) {
  if (target !== 'zhihu' && target !== 'weixin' && target !== 'all') {
    throw new Error(`Unknown auth profile: ${target}. Use zhihu, weixin, or all.`);
  }

  await deleteStorageState(target);
}
