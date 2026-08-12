export const LANGUAGE_STORAGE_KEY = 'article2md.language';
export const DEFAULT_LANGUAGE = 'en';

export const messages = {
  en: {
    'app.eyebrow': 'Local console',
    'app.loading': 'Loading',
    'app.local': 'Local',
    'app.configError': 'Config error',
    'language.label': 'Language',
    'archive.title': 'Archive',
    'archive.modeLabel': 'Archive mode',
    'archive.single': 'Single',
    'archive.batch': 'Batch',
    'archive.url': 'URL',
    'archive.urls': 'URLs',
    'archive.output': 'Output',
    'archive.outputHint': 'Output directory',
    'archive.skipExisting': 'Skip existing',
    'archive.dryRun': 'Dry run',
    'archive.force': 'Force overwrite',
    'archive.imageRetries': 'Image retries',
    'archive.imageTimeout': 'Image timeout ms',
    'archive.submit': 'Archive',
    'archive.reset': 'Reset',
    'archive.running': 'Running',
    'archive.inProgress': 'Archive in progress',
    'archive.requestFailed': 'Request failed',
    'archive.failed': 'Failed',
    'archive.done': 'Done',
    'archive.review': 'Review',
    'archive.resultFallback': 'Archive result',
    'archive.errorDefault': 'Archive failed.',
    'config.failed': 'Config failed.',
    'status.result': 'Result',
    'status.ready': 'Ready',
    'status.idle': 'Idle',
    'empty.title': 'No run yet',
    'empty.body': 'Results will appear here.',
    'result.quality': 'Quality',
    'result.source': 'Source',
    'result.markdown': 'Markdown',
    'result.manifest': 'Manifest',
    'result.total': 'Total',
    'result.saved': 'Saved',
    'result.skipped': 'Skipped',
    'result.dryRun': 'Dry run',
    'result.failed': 'Failed',
    'result.report': 'Report',
    'result.error': 'Error',
    'result.status.success': 'Success',
    'result.status.skipped': 'Skipped',
    'result.status.dry-run': 'Dry run',
    'result.status.failed': 'Failed',
    'auth.title': 'Sessions',
    'auth.subtitle': 'Manage Zhihu, Weixin, and Xiaohongshu login sessions for archive.',
    'auth.zhihu': 'Zhihu',
    'auth.weixin': 'Weixin',
    'auth.xiaohongshu': 'Xiaohongshu',
    'auth.present': 'Logged in',
    'auth.absent': 'Not logged in',
    'auth.savedAt': 'Saved at',
    'auth.loginZhihu': 'Login Zhihu',
    'auth.loginWeixin': 'Login Weixin',
    'auth.loginXiaohongshu': 'Login Xiaohongshu',
    'auth.loginConfirm': "I've logged in",
    'auth.confirmFailed': 'Could not confirm login.',
    'auth.logoutZhihu': 'Logout Zhihu',
    'auth.logoutWeixin': 'Logout Weixin',
    'auth.logoutXiaohongshu': 'Logout Xiaohongshu',
    'auth.logoutAll': 'Logout all',
    'auth.loggingIn': 'Opening browser for login…',
    'auth.loggingOut': 'Logging out…',
    'auth.loginFailed': 'Login failed.',
    'auth.logoutFailed': 'Logout failed.',
    'auth.hint': 'Use the session controls above to log in, then retry archive.'
  },
  'zh-CN': {
    'app.eyebrow': '本地控制台',
    'app.loading': '加载中',
    'app.local': '本地',
    'app.configError': '配置错误',
    'language.label': '语言',
    'archive.title': '归档',
    'archive.modeLabel': '归档模式',
    'archive.single': '单篇',
    'archive.batch': '批量',
    'archive.url': 'URL',
    'archive.urls': 'URL 列表',
    'archive.output': '输出目录',
    'archive.outputHint': '输出目录',
    'archive.skipExisting': '跳过已存在',
    'archive.dryRun': '试运行',
    'archive.force': '强制覆盖',
    'archive.imageRetries': '图片重试次数',
    'archive.imageTimeout': '图片超时毫秒',
    'archive.submit': '开始归档',
    'archive.reset': '重置',
    'archive.running': '运行中',
    'archive.inProgress': '正在归档',
    'archive.requestFailed': '请求失败',
    'archive.failed': '失败',
    'archive.done': '完成',
    'archive.review': '需检查',
    'archive.resultFallback': '归档结果',
    'archive.errorDefault': '归档失败。',
    'config.failed': '配置加载失败。',
    'status.result': '结果',
    'status.ready': '就绪',
    'status.idle': '空闲',
    'empty.title': '尚未运行',
    'empty.body': '结果会显示在这里。',
    'result.quality': '质量',
    'result.source': '来源',
    'result.markdown': 'Markdown',
    'result.manifest': 'Manifest',
    'result.total': '总数',
    'result.saved': '已保存',
    'result.skipped': '已跳过',
    'result.dryRun': '试运行',
    'result.failed': '失败',
    'result.report': '报告',
    'result.error': '错误',
    'result.status.success': '成功',
    'result.status.skipped': '已跳过',
    'result.status.dry-run': '试运行',
    'result.status.failed': '失败',
    'auth.title': '登录会话',
    'auth.subtitle': '管理知乎、微信与小红书的归档登录会话。',
    'auth.zhihu': '知乎',
    'auth.weixin': '微信',
    'auth.xiaohongshu': '小红书',
    'auth.present': '已登录',
    'auth.absent': '未登录',
    'auth.savedAt': '保存于',
    'auth.loginZhihu': '登录知乎',
    'auth.loginWeixin': '登录微信',
    'auth.loginXiaohongshu': '登录小红书',
    'auth.loginConfirm': '我已登录',
    'auth.confirmFailed': '无法确认登录。',
    'auth.logoutZhihu': '退出知乎',
    'auth.logoutWeixin': '退出微信',
    'auth.logoutXiaohongshu': '退出小红书',
    'auth.logoutAll': '全部退出',
    'auth.loggingIn': '正在打开浏览器登录…',
    'auth.loggingOut': '正在退出…',
    'auth.loginFailed': '登录失败。',
    'auth.logoutFailed': '退出失败。',
    'auth.hint': '请使用上方会话控件登录后重试归档。'
  }
};

export function normalizeLanguage(language) {
  if (typeof language !== 'string') {
    return DEFAULT_LANGUAGE;
  }

  const normalized = language.trim().toLowerCase();
  if (normalized === 'zh' || normalized.startsWith('zh-')) {
    return 'zh-CN';
  }
  if (normalized === 'en' || normalized.startsWith('en-')) {
    return 'en';
  }
  return DEFAULT_LANGUAGE;
}

export function chooseInitialLanguage({
  storedLanguage,
  navigatorLanguages = []
} = {}) {
  if (isKnownLanguage(storedLanguage)) {
    return normalizeLanguage(storedLanguage);
  }

  for (const language of navigatorLanguages) {
    if (isKnownLanguage(language)) {
      return normalizeLanguage(language);
    }
  }

  return DEFAULT_LANGUAGE;
}

export function getMessage(language, key) {
  const normalized = normalizeLanguage(language);
  return messages[normalized]?.[key] ?? messages[DEFAULT_LANGUAGE][key] ?? key;
}

function isKnownLanguage(language) {
  if (typeof language !== 'string') {
    return false;
  }

  const normalized = language.trim().toLowerCase();
  return normalized === 'zh'
    || normalized.startsWith('zh-')
    || normalized === 'en'
    || normalized.startsWith('en-');
}
