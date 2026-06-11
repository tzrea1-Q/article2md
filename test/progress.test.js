import test from 'node:test';
import assert from 'node:assert/strict';
import { createProgressReporter, formatCliError } from '../src/cli/progress.js';

test('formats progress messages consistently', () => {
  const lines = [];
  const reporter = createProgressReporter((line) => lines.push(line));

  reporter.step(1, 4, 'Rendering page');
  reporter.step(2, 4, 'Extracting article');
  reporter.step(3, 4, 'Downloading images');
  reporter.step(4, 4, 'Writing archive');

  assert.deepEqual(lines, [
    '[1/4] Rendering page',
    '[2/4] Extracting article',
    '[3/4] Downloading images',
    '[4/4] Writing archive'
  ]);
});

test('formats warnings and completion messages', () => {
  const lines = [];
  const reporter = createProgressReporter((line) => lines.push(line));

  reporter.warning('Image failed');
  reporter.done({
    articleDir: 'E:\\LLMwiki\\articles\\demo',
    manifest: {
      source: { id: 'anthropic' },
      quality: 'needs-review',
      warnings: ['Image failed']
    }
  });

  assert.deepEqual(lines, [
    'Warning: Image failed',
    'Saved: E:\\LLMwiki\\articles\\demo',
    'Source: anthropic',
    'Quality: needs-review',
    'Warnings:',
    '- Image failed'
  ]);
});

test('adds next-action hints for common errors', () => {
  assert.match(
    formatCliError(new Error('Could not start Playwright Chromium.')),
    /npx playwright install chromium/
  );
  assert.match(
    formatCliError(new Error('Article directory already exists: demo')),
    /Use --force to overwrite or --skip-existing to keep it/
  );
});
