import { JSDOM } from 'jsdom';

const NOTE_TEXT_SELECTORS = ['.note-content', '.note-text', '#detail-desc', '.desc'];

function getNoteTextLength(document) {
  let maxLen = 0;
  for (const selector of NOTE_TEXT_SELECTORS) {
    const el = document.querySelector(selector);
    if (el) {
      maxLen = Math.max(maxLen, (el.textContent ?? '').trim().length);
    }
  }
  return maxLen;
}

export function detectXiaohongshuVideoNote({ html, url }) {
  const document = new JSDOM(html).window.document;

  const metaNoteType = document.querySelector('meta[name="note-type"], meta[name="og:video"]');
  if (metaNoteType?.content?.toLowerCase().includes('video')) {
    return { isVideo: true, reason: 'meta marks video note' };
  }

  if (document.querySelector('#video-player')) {
    return { isVideo: true, reason: '#video-player present' };
  }

  if (document.querySelector('.player-container video')) {
    return { isVideo: true, reason: '.player-container video present' };
  }

  const video = document.querySelector('video');
  if (video && getNoteTextLength(document) < 80) {
    return { isVideo: true, reason: 'video without substantial note text' };
  }

  return { isVideo: false, reason: '' };
}
