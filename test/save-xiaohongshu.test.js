import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { saveArticle } from '../src/archive/save.js';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'xiaohongshu');

test('fails clearly on Xiaohongshu video notes', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-xhs-'));
  const videoNoteHtml = await readFile(path.join(dir, 'video-note.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://www.xiaohongshu.com/explore/v1',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://www.xiaohongshu.com/explore/v1',
          title: 'Video',
          html: videoNoteHtml,
          authProfile: 'xiaohongshu',
          usedSession: true
        })
      }),
      /video notes are not supported/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('login wall without session asks for auth login xiaohongshu', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-xhs-'));
  const loginWallHtml = await readFile(path.join(dir, 'login-wall.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://xhslink.com/m/abc',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://www.xiaohongshu.com/login',
          title: '登录',
          html: loginWallHtml,
          authProfile: 'xiaohongshu',
          usedSession: false
        })
      }),
      /auth login xiaohongshu/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('verification wall asks for manual completion then auth login xiaohongshu', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-xhs-'));
  const verifyHtml = await readFile(path.join(dir, 'verify.html'), 'utf8');

  try {
    await assert.rejects(
      () => saveArticle({
        url: 'https://www.xiaohongshu.com/explore/1',
        outDir: tmp,
        renderPage: async () => ({
          finalUrl: 'https://www.xiaohongshu.com/explore/1',
          title: '验证',
          html: verifyHtml,
          authProfile: 'xiaohongshu',
          usedSession: true
        })
      }),
      /Xiaohongshu verification required.*auth login xiaohongshu/i
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('forwards Xiaohongshu Referer to image fetch', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'article2md-save-xhs-'));
  const imageNoteHtml = await readFile(path.join(dir, 'image-note-ok.html'), 'utf8');
  let capturedHeaders;

  try {
    await saveArticle({
      url: 'https://www.xiaohongshu.com/explore/note1',
      outDir: tmp,
      renderPage: async () => ({
        finalUrl: 'https://www.xiaohongshu.com/explore/note1',
        title: '图文笔记标题',
        html: imageNoteHtml,
        authProfile: 'xiaohongshu',
        usedSession: false
      }),
      fetchBinary: async (url, headers) => {
        capturedHeaders = headers;
        return { bytes: Buffer.from('image-bytes'), contentType: 'image/jpeg' };
      }
    });

    assert.equal(capturedHeaders.Referer, 'https://www.xiaohongshu.com/');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});
