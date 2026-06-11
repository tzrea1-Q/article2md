import test from 'node:test';
import assert from 'node:assert/strict';
import { identifySource, SOURCES } from '../src/sources/registry.js';

test('contains the fixed AI source list', () => {
  assert.deepEqual(
    SOURCES.map((source) => source.id),
    [
      'anthropic',
      'openai',
      'google_deepmind',
      'google_research',
      'huggingface',
      'microsoft_research',
      'bair',
      'lilian_weng',
      'chip_huyen',
      'simon_willison',
      'jiqizhixin',
      'qbitai'
    ]
  );
});

test('identifies fixed sources by canonical URL patterns', () => {
  const cases = [
    ['https://www.anthropic.com/research/building-effective-agents', 'anthropic'],
    ['https://openai.com/research/example', 'openai'],
    ['https://deepmind.google/discover/blog/example', 'google_deepmind'],
    ['https://research.google/blog/example/', 'google_research'],
    ['https://huggingface.co/blog/agents', 'huggingface'],
    ['https://www.microsoft.com/en-us/research/blog/example/', 'microsoft_research'],
    ['https://bair.berkeley.edu/blog/2024/01/01/example/', 'bair'],
    ['https://lilianweng.github.io/posts/2023-06-23-agent/', 'lilian_weng'],
    ['https://huyenchip.com/2024/01/01/example.html', 'chip_huyen'],
    ['https://simonwillison.net/2025/Jan/1/example/', 'simon_willison'],
    ['https://www.jiqizhixin.com/articles/2025-01-01', 'jiqizhixin'],
    ['https://www.qbitai.com/2025/01/123.html', 'qbitai']
  ];

  for (const [url, expected] of cases) {
    assert.equal(identifySource(url).id, expected, url);
  }
});

test('falls back to generic for unknown public article hosts', () => {
  const source = identifySource('https://example.com/posts/an-interesting-article');

  assert.equal(source.id, 'generic');
  assert.equal(source.qualityWhenMatched, 'good');
});

test('uses stable ASCII names for Chinese sources in manifests', () => {
  assert.equal(identifySource('https://www.jiqizhixin.com/articles/2025-01-01').name, 'Jiqizhixin');
  assert.equal(identifySource('https://www.qbitai.com/2025/01/123.html').name, 'QbitAI');
});

test('rejects invalid URLs with a clear error', () => {
  assert.throws(
    () => identifySource('not a url'),
    /Invalid URL/
  );
});
