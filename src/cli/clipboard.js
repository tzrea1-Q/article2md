import { spawn } from 'node:child_process';

const CLIPBOARD_COMMANDS = {
  darwin: [['pbpaste']],
  win32: [['powershell', '-NoProfile', '-Command', 'Get-Clipboard']],
  linux: [
    ['wl-paste', '--no-newline'],
    ['xclip', '-selection', 'clipboard', '-o'],
    ['xsel', '--clipboard', '--output']
  ]
};

export function clipboardCommandsFor(platform) {
  return CLIPBOARD_COMMANDS[platform] ?? CLIPBOARD_COMMANDS.linux;
}

export async function readClipboardText({
  platform = process.platform,
  runCommand = defaultRunCommand
} = {}) {
  const commands = clipboardCommandsFor(platform);

  for (const [command, ...args] of commands) {
    try {
      return await runCommand(command, args);
    } catch {
      // Fall through to the next clipboard tool for this platform.
    }
  }

  const tools = commands.map(([command]) => command).join(', ');
  throw new Error(`Could not read the clipboard (tried: ${tools}).`);
}

function defaultRunCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) {
        resolve(stdout);
      } else {
        reject(new Error(stderr.trim() || `${command} exited with code ${code}`));
      }
    });
  });
}
