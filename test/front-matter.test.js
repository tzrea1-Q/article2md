import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFrontMatter } from '../src/archive/front-matter.js';

test('builds a YAML block with all provided fields', () => {
  const block = buildFrontMatter({
    title: 'Building Effective Agents',
    url: 'https://www.anthropic.com/research/building-effective-agents',
    siteName: 'Anthropic',
    author: 'Anthropic Research',
    savedAt: '2026-06-10T08:00:00.000Z',
    quality: 'exact-ish'
  });

  assert.equal(block, [
    '---',
    'title: "Building Effective Agents"',
    'source: "https://www.anthropic.com/research/building-effective-agents"',
    'site: "Anthropic"',
    'author: "Anthropic Research"',
    'saved: "2026-06-10T08:00:00.000Z"',
    'quality: "exact-ish"',
    '---',
    '',
    ''
  ].join('\n'));
});

test('omits missing or empty fields', () => {
  const block = buildFrontMatter({
    title: 'Untitled Deep Dive',
    url: 'https://example.com/post',
    siteName: null,
    author: '   ',
    savedAt: '2026-06-10T08:00:00.000Z'
  });

  assert.match(block, /^title: "Untitled Deep Dive"$/m);
  assert.match(block, /^source: "https:\/\/example\.com\/post"$/m);
  assert.doesNotMatch(block, /^site:/m);
  assert.doesNotMatch(block, /^author:/m);
  assert.doesNotMatch(block, /^quality:/m);
});

test('escapes quotes, colons, and newlines so YAML stays parseable', () => {
  const block = buildFrontMatter({
    title: 'He said: "AI: 从概念到实践"\nSecond line',
    url: 'https://example.com/post'
  });

  assert.match(block, /^title: "He said: \\"AI: 从概念到实践\\"\\nSecond line"$/m);
});

test('returns an empty string when no fields are present', () => {
  assert.equal(buildFrontMatter({}), '');
});
