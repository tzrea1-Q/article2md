export function createProgressReporter(write = console.log) {
  return {
    step(current, total, label) {
      write(`[${current}/${total}] ${label}`);
    },
    warning(message) {
      write(`Warning: ${message}`);
    },
    done(result) {
      if (result.skipped) {
        write(`Skipped: ${result.articleDir}`);
      } else if (result.dryRun) {
        write(`Dry run: ${result.articleDir}`);
      } else {
        write(`Saved: ${result.articleDir}`);
      }

      if (result.manifest) {
        write(`Source: ${result.manifest.source.id}`);
        write(`Quality: ${result.manifest.quality}`);

        if (result.manifest.warnings.length) {
          write('Warnings:');
          for (const warning of result.manifest.warnings) {
            write(`- ${warning}`);
          }
        }
      }
    }
  };
}

export function formatCliError(error) {
  const message = error?.message ?? String(error);
  const hints = [];

  if (/Playwright Chromium/i.test(message)) {
    hints.push('Hint: run "npx playwright install chromium" from the article2md directory.');
  }

  if (/Article directory already exists/i.test(message)) {
    hints.push('Hint: Use --force to overwrite or --skip-existing to keep it.');
  }

  return [message, ...hints].join('\n');
}
