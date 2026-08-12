import { JSDOM } from 'jsdom';

const ZHIHU_ARTICLE_SELECTORS = ['.Post-RichText', '.RichText', 'article'];
const ZHIHU_LOGIN_PHRASES = ['登录后查看完整内容', '登录查看完整内容', '请登录后查看'];
const WEIXIN_EXPIRED_PHRASES = ['已被发布者删除', '链接已过期', '内容不存在'];
const XIAOHONGSHU_LOGIN_PHRASES = ['登录后查看', '请登录', '立即登录', '登录查看'];
const XIAOHONGSHU_VERIFY_PHRASES = ['安全检查', '完成验证后即可继续访问', '请完成验证后继续访问'];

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

export function detectLoginWall({ html, url, authProfile }) {
  if (authProfile === 'zhihu' && isZhihuLoginWall(html, url)) {
    return { blocked: true, reason: 'zhihu login required', hint: 'auth_login' };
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
