const VERIFICATION_PHRASES = ['环境异常', '完成验证后即可继续访问'];
const GONE_PHRASES = ['已被发布者删除', '链接已过期', '内容不存在', '此内容因违规无法查看'];

export function isWeixinVerificationText(text) {
  return VERIFICATION_PHRASES.some((phrase) => text.includes(phrase));
}

// The phrase that says a post is deleted, expired or taken down, if any.
export function weixinGonePhrase(text) {
  return GONE_PHRASES.find((phrase) => text.includes(phrase));
}
