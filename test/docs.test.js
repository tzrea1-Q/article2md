import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('README files provide English and Simplified Chinese usage entry points', async () => {
  const english = await readFile('README.md', 'utf8');
  const chinese = await readFile('README.zh-CN.md', 'utf8');

  assert.match(english, /\[简体中文\]\(README\.zh-CN\.md\)/);
  assert.match(chinese, /\[English\]\(README\.md\)/);
  assert.match(chinese, /## 快速开始/);
  assert.match(chinese, /## 使用/);
  assert.match(chinese, /npm install -g article2md/);
  assert.match(chinese, /article2md save/);
  assert.match(chinese, /article2md batch/);
});

test('READMEs document the current CLI features', async () => {
  const english = await readFile('README.md', 'utf8');
  const chinese = await readFile('README.zh-CN.md', 'utf8');

  for (const readme of [english, chinese]) {
    assert.match(readme, /--stdout/);
    assert.match(readme, /--no-front-matter/);
    assert.match(readme, /frontMatter/);
    assert.match(readme, /xiaohongshu/i);
    assert.match(readme, /ROADMAP\.md/);
    assert.match(readme, /"mcpServers"/);
    assert.match(readme, /save_article/);
    assert.match(readme, /read_article/);
  }
});
