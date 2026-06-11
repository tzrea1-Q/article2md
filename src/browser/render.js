import { chromium } from 'playwright';

export async function renderPage(url, { timeoutMs = 45000 } = {}) {
  let browser;

  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    throw new Error(`Could not start Playwright Chromium. Run "npx playwright install chromium" if browsers are missing. ${error.message}`);
  }

  try {
    const page = await browser.newPage({
      viewport: { width: 1365, height: 900 },
      userAgent: 'Mozilla/5.0 article2md/0.1'
    });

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
      html: await page.content()
    };
  } finally {
    await browser?.close();
  }
}
