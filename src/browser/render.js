import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';
import { resolveAuthProfile, readStorageState } from './session.js';
import { DEFAULT_USER_AGENT } from './user-agent.js';

export function resolveRenderSession({ url, authProfile, storageState }) {
  const profile = authProfile ?? resolveAuthProfile(url);
  return {
    authProfile: profile,
    usedSession: Boolean(profile && storageState)
  };
}

export async function renderPage(
  url,
  { timeoutMs = 45000, authProfile: authProfileOption, storageStatePath, headless } = {}
) {
  const profile = authProfileOption ?? resolveAuthProfile(url);

  let state = null;
  if (storageStatePath) {
    const raw = await readFile(storageStatePath, 'utf8');
    state = JSON.parse(raw);
  } else if (profile) {
    state = await readStorageState(profile);
  }

  const { authProfile, usedSession } = resolveRenderSession({
    url,
    authProfile: profile,
    storageState: state
  });

  let browser;

  try {
    browser = await chromium.launch({ headless: headless !== false });
  } catch (error) {
    throw new Error(`Could not start Playwright Chromium. Run "npx playwright install chromium" if browsers are missing. ${error.message}`);
  }

  try {
    const context = await browser.newContext({
      viewport: { width: 1365, height: 900 },
      userAgent: DEFAULT_USER_AGENT,
      storageState: state || undefined
    });
    const page = await context.newPage();

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });

    try {
      await page.waitForLoadState('networkidle', { timeout: 10000 });
    } catch {
      // Some article pages keep analytics or streaming requests open; DOM content is enough.
    }

    await page.evaluate(async () => {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise((resolve) => setTimeout(resolve, 750));
      window.scrollTo(0, 0);
    });

    return {
      finalUrl: page.url(),
      title: await page.title(),
      html: await page.content(),
      authProfile,
      usedSession
    };
  } finally {
    await browser?.close();
  }
}
