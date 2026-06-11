import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('README files provide English and Simplified Chinese usage entry points', async () => {
  const english = await readFile('README.md', 'utf8');
  const chinese = await readFile('README.zh-CN.md', 'utf8');

  assert.match(english, /\[简体中文\]\(README\.zh-CN\.md\)/);
  assert.match(chinese, /\[English\]\(README\.md\)/);
  assert.match(chinese, /## 安装/);
  assert.match(chinese, /## 使用/);
  assert.match(chinese, /npm start/);
  assert.match(chinese, /node \.\\src\\index\.js save/);
  assert.match(chinese, /node \.\\src\\index\.js batch/);
});
