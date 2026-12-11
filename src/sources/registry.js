export const SOURCES = [
  {
    id: 'anthropic',
    name: 'Anthropic',
    domains: ['anthropic.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'openai',
    name: 'OpenAI',
    domains: ['openai.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'google_deepmind',
    name: 'Google DeepMind',
    domains: ['deepmind.google'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'google_research',
    name: 'Google Research',
    domains: ['research.google'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'huggingface',
    name: 'Hugging Face',
    domains: ['huggingface.co'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'microsoft_research',
    name: 'Microsoft Research',
    domains: ['microsoft.com'],
    pathPrefixes: ['/en-us/research'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'bair',
    name: 'Berkeley AI Research',
    domains: ['bair.berkeley.edu'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'lilian_weng',
    name: "Lilian Weng's Lil'Log",
    domains: ['lilianweng.github.io'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'chip_huyen',
    name: 'Chip Huyen',
    domains: ['huyenchip.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'simon_willison',
    name: "Simon Willison's Weblog",
    domains: ['simonwillison.net'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'jiqizhixin',
    name: 'Jiqizhixin',
    domains: ['jiqizhixin.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'qbitai',
    name: 'QbitAI',
    domains: ['qbitai.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'zhihu',
    name: 'Zhihu',
    domains: ['zhihu.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'weixin',
    name: 'Weixin',
    domains: ['mp.weixin.qq.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'xiaohongshu',
    name: 'Xiaohongshu',
    domains: ['xiaohongshu.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'medium',
    name: 'Medium',
    domains: ['medium.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'substack',
    name: 'Substack',
    domains: ['substack.com'],
    qualityWhenMatched: 'exact-ish'
  },
  {
    id: 'lol',
    name: 'League of Legends China',
    domains: ['lol.qq.com'],
    pathPrefixes: ['/news/'],
    qualityWhenMatched: 'exact-ish'
  }
];

export const GENERIC_SOURCE = {
  id: 'generic',
  name: 'Generic public article',
  domains: [],
  qualityWhenMatched: 'good'
};

export function identifySource(inputUrl) {
  let parsed;

  try {
    parsed = new URL(inputUrl);
  } catch {
    throw new Error(`Invalid URL: ${inputUrl}`);
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathname = parsed.pathname.toLowerCase();

  return SOURCES.find((source) => {
    const domainMatched = source.domains.some((domain) => domainMatches(host, domain));
    if (!domainMatched) {
      return false;
    }

    if (!source.pathPrefixes?.length) {
      return true;
    }

    return source.pathPrefixes.some((prefix) => pathname.startsWith(prefix));
  }) ?? GENERIC_SOURCE;
}

function domainMatches(host, domain) {
  const normalizedDomain = domain.toLowerCase().replace(/^www\./, '');
  return host === normalizedDomain || host.endsWith(`.${normalizedDomain}`);
}
