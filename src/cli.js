import path from 'node:path';
import {
  saveArticle as defaultSaveArticle,
  captureArticleMarkdown as defaultCaptureArticleMarkdown
} from './archive/save.js';
import { runBatch as defaultRunBatch } from './batch.js';
import { startUiServer as defaultStartUiServer } from './ui/server.js';
import { loadConfig } from './config.js';
import {
  runAuthLogin as defaultRunAuthLogin,
  runAuthStatus as defaultRunAuthStatus,
  runAuthLogout as defaultRunAuthLogout
} from './browser/auth.js';
import { parseCliArgs } from './cli/args.js';
import { readClipboardText as defaultReadClipboard } from './cli/clipboard.js';
import { startMcpServer as defaultStartMcpServer } from './mcp/server.js';
import { createProgressReporter, formatCliError } from './cli/progress.js';

export async function runCli(argv = process.argv.slice(2), {
  cwd = process.cwd(),
  write = console.log,
  writeError = console.error,
  saveArticle = defaultSaveArticle,
  captureArticleMarkdown = defaultCaptureArticleMarkdown,
  runBatch = defaultRunBatch,
  startUiServer = defaultStartUiServer,
  startMcpServer = defaultStartMcpServer,
  runAuthLogin = defaultRunAuthLogin,
  runAuthStatus = defaultRunAuthStatus,
  runAuthLogout = defaultRunAuthLogout,
  readClipboard = defaultReadClipboard
} = {}) {
  const firstArg = argv[0];

  if (!firstArg || firstArg === '--help' || firstArg === '-h') {
    printHelp(write);
    return 0;
  }

  try {
    const config = await loadConfig(cwd);
    const command = parseCliArgs(argv, config);

    if (command.command === 'help') {
      printHelp(write);
      return 0;
    }

    const reporter = createProgressReporter(write);

    if (command.command === 'ui') {
      const result = await startUiServer({
        cwd,
        port: command.port
      });

      write(`article2md UI: ${result.url}`);
      write('Press Ctrl+C to stop.');

      if (startUiServer === defaultStartUiServer) {
        await waitForShutdown(result.server);
      }

      return 0;
    }

    if (command.command === 'mcp') {
      const { server } = await startMcpServer({
        cwd,
        out: command.out
      });

      if (startMcpServer === defaultStartMcpServer) {
        await waitForMcpShutdown(server);
      }

      return 0;
    }

    if (command.command === 'auth') {
      if (command.action === 'login') {
        await runAuthLogin(command.profile, { write });
        return 0;
      }

      if (command.action === 'status') {
        await runAuthStatus({ write });
        return 0;
      }

      if (command.action === 'logout') {
        await runAuthLogout(command.profile);
        write(`Logged out ${command.profile}.`);
        return 0;
      }
    }

    const outDir = path.resolve(cwd, command.out);

    if (command.command === 'batch') {
      const result = await runBatch({
        listPath: path.resolve(cwd, command.file),
        outDir,
        force: command.force,
        skipExisting: command.skipExisting,
        dryRun: command.dryRun,
        frontMatter: command.frontMatter,
        imageRetries: command.imageRetries,
        imageTimeoutMs: command.imageTimeoutMs,
        onProgress: (event) => reportBatchProgress(event, write)
      });

      write(formatBatchSummary(result));
      write(`Report: ${result.reportPath}`);
      return 0;
    }

    const url = await resolveSaveUrl({
      url: command.url,
      readClipboard,
      // In stdout mode, keep stdout clean for the Markdown payload.
      notify: command.stdout ? writeError : write
    });

    if (command.stdout) {
      const result = await captureArticleMarkdown({
        url,
        frontMatter: command.frontMatter
      });

      write(result.markdown.trimEnd());
      return 0;
    }

    const result = await saveArticle({
      url,
      outDir,
      force: command.force,
      skipExisting: command.skipExisting,
      dryRun: command.dryRun,
      frontMatter: command.frontMatter,
      imageRetries: command.imageRetries,
      imageTimeoutMs: command.imageTimeoutMs,
      onProgress: (current, total, label) => reporter.step(current, total, label)
    });

    reporter.done(result);

    return 0;
  } catch (error) {
    throw new Error(formatCliError(error));
  }
}

async function resolveSaveUrl({ url, readClipboard, notify }) {
  if (url) {
    return url;
  }

  let clipboardText = '';
  try {
    clipboardText = (await readClipboard()).trim();
  } catch (error) {
    throw new Error(`No URL was given and the clipboard could not be read. ${error.message}`);
  }

  if (!/^https?:\/\/\S+$/i.test(clipboardText)) {
    throw new Error(
      'No URL was given and the clipboard does not contain an http(s) URL. Copy an article link first, or run: article2md save <url>'
    );
  }

  notify(`Using URL from clipboard: ${clipboardText}`);
  return clipboardText;
}

function waitForShutdown(server) {
  return new Promise((resolve) => {
    const shutdown = () => {
      server.close(() => resolve());
    };

    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  });
}

function waitForMcpShutdown(server) {
  return new Promise((resolve) => {
    const shutdown = () => {
      Promise.resolve(server.close())
        .catch(() => {})
        .finally(resolve);
    };

    // The MCP client owns the process: it closes stdin (or sends a signal) to stop the server.
    process.stdin.once('end', shutdown);
    process.once('SIGINT', shutdown);
    process.once('SIGTERM', shutdown);
  });
}

function reportBatchProgress(event, write) {
  if (event.type === 'item-start') {
    write(`[${event.index}/${event.total}] ${event.url}`);
    return;
  }

  if (event.type === 'item-done') {
    write(`${event.item.status}: ${event.item.url}`);

    if (event.item.status === 'failed') {
      write(`  ${event.item.error}`);
    }
  }
}

function formatBatchSummary(result) {
  const { summary } = result;
  return [
    `Batch complete: ${summary.total} total`,
    `${summary.success} saved`,
    `${summary.skipped} skipped`,
    `${summary.dryRun} dry-run`,
    `${summary.failed} failed`
  ].join(', ');
}

function printHelp(write) {
  write(`article2md — archive web articles as clean Markdown with local images.

Usage:
  article2md save [url] [options]     Save one article. Without a URL, reads your clipboard.
  article2md batch <url-file> [options]
  article2md ui [--port <port>]
  article2md mcp [--out <directory>]  Run an MCP server (stdio) for AI agents like Cursor and Claude.
  article2md auth login <zhihu|weixin|xiaohongshu>
  article2md auth status
  article2md auth logout <zhihu|weixin|xiaohongshu|all>

Options:
  -o, --out <directory>          Output directory. Defaults to "articles".
  --stdout                      Print Markdown to stdout instead of writing files (save only).
  --no-front-matter             Skip the YAML front matter block in the Markdown output.
  --force                       Overwrite an existing article directory.
  --skip-existing               Skip when the article directory already exists.
  --dry-run                     Show the planned output path without writing files.
  --image-retries <count>       Retry failed image downloads. Defaults to 1.
  --image-timeout-ms <ms>       Image download timeout. Defaults to 15000.
  --port <port>                 UI server port. Defaults to 4312.

Examples:
  article2md save "https://www.anthropic.com/research/building-effective-agents"
  article2md save                                  # uses the URL on your clipboard
  article2md save "https://mp.weixin.qq.com/s/..." --out ~/notes/articles
  article2md save "https://example.com/post" --stdout
  article2md batch urls.txt --skip-existing
  article2md ui
  article2md auth login zhihu
`);
}
