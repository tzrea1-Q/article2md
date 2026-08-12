import test from 'node:test';
import assert from 'node:assert/strict';
import { clipboardCommandsFor, readClipboardText } from '../src/cli/clipboard.js';

test('maps platforms to clipboard tools', () => {
  assert.deepEqual(clipboardCommandsFor('darwin'), [['pbpaste']]);
  assert.equal(clipboardCommandsFor('win32')[0][0], 'powershell');
  assert.deepEqual(
    clipboardCommandsFor('linux').map(([command]) => command),
    ['wl-paste', 'xclip', 'xsel']
  );
  assert.deepEqual(
    clipboardCommandsFor('freebsd').map(([command]) => command),
    ['wl-paste', 'xclip', 'xsel']
  );
});

test('returns output from the first working tool', async () => {
  const attempts = [];
  const text = await readClipboardText({
    platform: 'linux',
    runCommand: async (command) => {
      attempts.push(command);
      if (command === 'wl-paste') {
        throw new Error('not found');
      }
      return 'https://example.com/article\n';
    }
  });

  assert.equal(text, 'https://example.com/article\n');
  assert.deepEqual(attempts, ['wl-paste', 'xclip']);
});

test('throws a friendly error when every tool fails', async () => {
  await assert.rejects(
    () => readClipboardText({
      platform: 'linux',
      runCommand: async () => {
        throw new Error('not found');
      }
    }),
    /Could not read the clipboard \(tried: wl-paste, xclip, xsel\)/
  );
});
