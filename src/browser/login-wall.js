import { JSDOM } from 'jsdom';

const ZHIHU_ARTICLE_SELECTORS = ['.Post-RichText', '.RichText', 'article'];
const ZHIHU_LOGIN_PHRASES = ['登录后查看完整内容', '登录查看完整内容', '请登录后查看'];
const WEIXIN_EXPIRED_PHRASES = ['已被发布者删除', '链接已过期', '内容不存在'];
const XIAOHONGSHU_LOGIN_PHRASES = ['登录后查看', '请登录', '立即登录', '登录查看'];
const XIAOHONGSHU_VERIFY_PHRASES = ['安全检查', '完成验证后即可继续访问', '请完成验证后继续访问'];
const MEDIUM_WALL_MARKERS = ['"isAccessibleForFree":false', 'Member-only story', 'member-only story'];
const SUBSTACK_PAYWALL_PHRASES = [
  'This post is for paid subscribers',
  'This post is for subscribers',
  'Subscribe to keep reading',
  'This post is for founding members'
];

function getMaxArticleTextLength(document) {
  let maxLen = 0;
  for (const selector of ZHIHU_ARTICLE_SELECTORS) {
    const el = document.querySelector(selector);
    if (el) {
      maxLen = Math.max(maxLen, (el.textContent ?? '').trim().length);
    }
  }
  return maxLen;
}

function isZhihuLoginWall(html, url) {
  if (url.includes('/signin')) {
    return true;
  }

  const hasLoginSignal = /SignFlow/.test(html) || ZHIHU_LOGIN_PHRASES.some((phrase) => html.includes(phrase));
  if (!hasLoginSignal) {
    return false;
  }

  const document = new JSDOM(html).window.document;
  return getMaxArticleTextLength(document) < 80;
}

function isWeixinVerificationWall(html) {
  return html.includes('环境异常') || html.includes('完成验证后即可继续访问');
}

function isXiaohongshuVerificationWall(html) {
  return XIAOHONGSHU_VERIFY_PHRASES.some((phrase) => html.includes(phrase))
    || /captcha/i.test(html);
}

function isXiaohongshuLoginWall(html, url) {
  if (url.includes('/login')) {
    return true;
  }

  const hasLoginSignal = XIAOHONGSHU_LOGIN_PHRASES.some((phrase) => html.includes(phrase));
  if (!hasLoginSignal) {
    return false;
  }

  const document = new JSDOM(html).window.document;
  const bodyText = (document.body?.textContent ?? '').trim();
  return bodyText.length < 80;
}

function isMediumMemberWall(html) {
  const hasSignal = MEDIUM_WALL_MARKERS.some((marker) => html.includes(marker));
  if (!hasSignal) {
    return false;
  }

  // Member-only markers also appear when the full story is visible (logged-in
  // member), so only treat short, truncated article bodies as blocked.
  const document = new JSDOM(html).window.document;
  const articleText = (document.querySelector('article')?.textContent ?? '').trim();
  return articleText.length < 800;
}

function isSubstackPaywall(html) {
  const hasSignal = SUBSTACK_PAYWALL_PHRASES.some((phrase) => html.includes(phrase));
  if (!hasSignal) {
    return false;
  }

  const document = new JSDOM(html).window.document;
  const bodyText = (
    document.querySelector('.available-content')?.textContent
      ?? document.querySelector('article')?.textContent
      ?? ''
  ).trim();
  return bodyText.length < 800;
}

export function detectLoginWall({ html, url, authProfile }) {
  if (authProfile === 'zhihu' && isZhihuLoginWall(html, url)) {
    return { blocked: true, reason: 'zhihu login required', hint: 'auth_login' };
  }

  if (authProfile === 'medium' && isMediumMemberWall(html)) {
    return { blocked: true, reason: 'medium login required', hint: 'auth_login' };
  }

  if (authProfile === 'substack' && isSubstackPaywall(html)) {
    return { blocked: true, reason: 'substack login required', hint: 'auth_login' };
  }

  if (authProfile === 'weixin' && isWeixinVerificationWall(html)) {
    return { blocked: true, reason: 'weixin verification required', hint: 'manual' };
  }

  if (authProfile === 'xiaohongshu' && isXiaohongshuVerificationWall(html)) {
    return { blocked: true, reason: 'xiaohongshu verification required', hint: 'manual' };
  }

  if (authProfile === 'xiaohongshu' && isXiaohongshuLoginWall(html, url)) {
    return { blocked: true, reason: 'xiaohongshu login required', hint: 'auth_login' };
  }

  return { blocked: false, reason: '', hint: null };
}

// Page titles used verbatim by challenge/block interstitials. These are
// conclusive on their own — no real article ships with these exact titles.
const BOT_CHALLENGE_TITLES_EXACT = [
  'just a moment...',
  'attention required! | cloudflare',
  'access denied | cloudflare'
];
// Looser signals that also appear in legitimate articles about these vendors,
// so they only count on pages with very little rendered text.
const BOT_CHALLENGE_TITLES_GATED = [
  'just a moment',
  'attention required',
  'access denied',
  'please verify you are a human',
  'verifying you are human'
];
const BOT_CHALLENGE_MARKERS = [
  'cf-browser-verification',
  'cdn-cgi/challenge-platform',
  '_cf_chl_opt'
];
const BOT_CHALLENGE_MAX_TEXT = 1200;

export function detectBotChallenge({ html }) {
  const document = new JSDOM(html).window.document;
  const title = (document.title ?? '').replace(/\s+/g, ' ').trim().toLowerCase();

  if (BOT_CHALLENGE_TITLES_EXACT.includes(title)) {
    return { challenged: true, reason: document.title.trim() };
  }

  const bodyText = (document.body?.textContent ?? '').replace(/\s+/g, ' ').trim();
  if (bodyText.length > BOT_CHALLENGE_MAX_TEXT) {
    return { challenged: false, reason: '' };
  }

  if (BOT_CHALLENGE_TITLES_GATED.some((phrase) => title.includes(phrase))) {
    return { challenged: true, reason: document.title.trim() };
  }

  if (BOT_CHALLENGE_MARKERS.some((marker) => html.includes(marker))) {
    return { challenged: true, reason: 'anti-bot challenge detected' };
  }

  return { challenged: false, reason: '' };
}

export function detectWeixinExpired({ html, url }) {
  const document = new JSDOM(html).window.document;
  if (document.querySelector('#js_content')) {
    return { expired: false, reason: '' };
  }

  const phrase = WEIXIN_EXPIRED_PHRASES.find((p) => html.includes(p));
  if (phrase) {
    return { expired: true, reason: phrase };
  }

  return { expired: false, reason: '' };
}
