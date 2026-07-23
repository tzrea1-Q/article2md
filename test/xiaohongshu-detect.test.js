import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { detectLoginWall } from '../src/browser/login-wall.js';
import { detectXiaohongshuVideoNote } from '../src/browser/xiaohongshu-note.js';

const dir = path.join(import.meta.dirname, 'fixtures', 'xiaohongshu');
const fixture = (name) => path.join(dir, name);

test('detects Xiaohongshu login wall', async () => {
  const html = await readFile(fixture('login-wall.html'), 'utf8');
  const r = detectLoginWall({
    html,
    url: 'https://www.xiaohongshu.com/login',
    authProfile: 'xiaohongshu'
  });
  assert.equal(r.blocked, true);
  assert.equal(r.hint, 'auth_login');
});

test('detects Xiaohongshu verification wall', async () => {
  const html = await readFile(fixture('verify.html'), 'utf8');
  const r = detectLoginWall({
    html,
    url: 'https://www.xiaohongshu.com/explore/1',
    authProfile: 'xiaohongshu'
  });
  assert.equal(r.blocked, true);
  assert.equal(r.hint, 'manual');
});

test('detects video note for hard fail', async () => {
  const html = await readFile(fixture('video-note.html'), 'utf8');
  const r = detectXiaohongshuVideoNote({
    html,
    url: 'https://www.xiaohongshu.com/explore/vid1'
  });
  assert.equal(r.isVideo, true);
});

test('does not mark readable image note as video', async () => {
  const html = await readFile(fixture('image-note-ok.html'), 'utf8');
  const r = detectXiaohongshuVideoNote({
    html,
    url: 'https://www.xiaohongshu.com/explore/note1'
  });
  assert.equal(r.isVideo, false);
});
