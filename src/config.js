import path from 'node:path';
import { readFile } from 'node:fs/promises';

export const DEFAULT_CONFIG = {
  out: 'articles',
  force: false,
  skipExisting: false,
  dryRun: false,
  frontMatter: true,
  imageRetries: 1,
  imageTimeoutMs: 15000
};

export async function loadConfig(cwd = process.cwd()) {
  const configPath = path.join(cwd, 'article2md.config.json');

  try {
    const parsed = JSON.parse(await readFile(configPath, 'utf8'));
    return normalizeConfig(parsed);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return { ...DEFAULT_CONFIG };
    }

    throw new Error(`Could not load article2md.config.json: ${error.message}`);
  }
}

export function normalizeConfig(config = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...pickKnownConfig(config)
  };
}

function pickKnownConfig(config) {
  const known = {};

  for (const key of Object.keys(DEFAULT_CONFIG)) {
    if (Object.hasOwn(config, key)) {
      known[key] = config[key];
    }
  }

  return known;
}
