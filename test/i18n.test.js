import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chooseInitialLanguage,
  getMessage,
  normalizeLanguage
} from '../src/ui/public/i18n.js';

test('normalizes supported UI languages', () => {
  assert.equal(normalizeLanguage('zh-CN'), 'zh-CN');
  assert.equal(normalizeLanguage('zh-Hans'), 'zh-CN');
  assert.equal(normalizeLanguage('en-US'), 'en');
  assert.equal(normalizeLanguage('fr-FR'), 'en');
});

test('chooses stored language before browser language', () => {
  assert.equal(chooseInitialLanguage({
    storedLanguage: 'zh-CN',
    navigatorLanguages: ['en-US']
  }), 'zh-CN');
});

test('chooses Chinese for Chinese browser language', () => {
  assert.equal(chooseInitialLanguage({
    storedLanguage: null,
    navigatorLanguages: ['zh-CN', 'en-US']
  }), 'zh-CN');
});

test('returns localized messages with English fallback', () => {
  assert.equal(getMessage('zh-CN', 'archive.submit'), '开始归档');
  assert.equal(getMessage('en', 'archive.submit'), 'Archive');
  assert.equal(getMessage('zh-CN', 'missing.key'), 'missing.key');
});
