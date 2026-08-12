import { DEFAULT_CONFIG, normalizeConfig } from '../config.js';
import { AUTH_PROFILE_IDS } from '../browser/session.js';

const AUTH_PROFILES_USAGE = AUTH_PROFILE_IDS.join('|');
const AUTH_PROFILES_LIST = AUTH_PROFILE_IDS.join(', ');

export function parseCliArgs(argv, defaults = DEFAULT_CONFIG) {
  const [command, target, ...rest] = argv;

  if (!command || command === '--help' || command === '-h') {
    return { command: 'help' };
  }

  if (command === 'ui') {
    return parseUiCommand([target, ...rest].filter((arg) => arg !== undefined));
  }

  if (command === 'auth') {
    return parseAuthCommand([target, ...rest].filter((arg) => arg !== undefined));
  }

  if (command !== 'save' && command !== 'batch') {
    throw new Error(`Unknown command: ${command}`);
  }

  if (!target) {
    throw new Error(command === 'save'
      ? 'Usage: article2md save <url> --out <directory>'
      : 'Usage: article2md batch <url-file> --out <directory>');
  }

  const options = parseSharedOptions(rest, defaults);

  return {
    command,
    ...(command === 'save' ? { url: target } : { file: target }),
    out: options.out,
    force: options.force,
    skipExisting: options.skipExisting,
    dryRun: options.dryRun,
    imageRetries: options.imageRetries,
    imageTimeoutMs: options.imageTimeoutMs
  };
}

function parseAuthCommand(args) {
  const [action, profile] = args;

  if (!action) {
    throw new Error('Usage: article2md auth <login|status|logout> ...');
  }

  if (action === 'status') {
    return { command: 'auth', action: 'status' };
  }

  if (action === 'login') {
    if (!profile) {
      throw new Error(`Usage: article2md auth login <${AUTH_PROFILES_USAGE}>`);
    }

    if (!AUTH_PROFILE_IDS.includes(profile)) {
      throw new Error(`Unknown auth profile: ${profile}. Use ${AUTH_PROFILES_LIST}.`);
    }

    return { command: 'auth', action: 'login', profile };
  }

  if (action === 'logout') {
    if (!profile) {
      throw new Error(`Usage: article2md auth logout <${AUTH_PROFILES_USAGE}|all>`);
    }

    if (!AUTH_PROFILE_IDS.includes(profile) && profile !== 'all') {
      throw new Error(`Unknown auth profile: ${profile}. Use ${AUTH_PROFILES_LIST}, or all.`);
    }

    return { command: 'auth', action: 'logout', profile };
  }

  throw new Error(`Unknown auth action: ${action}`);
}

function parseUiCommand(args) {
  const options = {
    command: 'ui',
    port: 4312
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === '--port') {
      options.port = parsePositiveInteger(requireValue(args, index, arg), arg);
      index += 1;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  return options;
}

function parseSharedOptions(args, defaults) {
  const options = normalizeConfig(defaults);
  let sawForce = false;
  let sawSkipExisting = false;

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === '--out' || arg === '-o') {
      options.out = requireValue(args, index, arg);
      index += 1;
      continue;
    }

    if (arg === '--force') {
      sawForce = true;
      options.force = true;
      options.skipExisting = false;
      continue;
    }

    if (arg === '--skip-existing') {
      sawSkipExisting = true;
      options.skipExisting = true;
      options.force = false;
      continue;
    }

    if (arg === '--dry-run') {
      options.dryRun = true;
      continue;
    }

    if (arg === '--image-retries') {
      options.imageRetries = parseNonNegativeInteger(requireValue(args, index, arg), arg);
      index += 1;
      continue;
    }

    if (arg === '--image-timeout-ms') {
      options.imageTimeoutMs = parsePositiveInteger(requireValue(args, index, arg), arg);
      index += 1;
      continue;
    }

    throw new Error(`Unknown option: ${arg}`);
  }

  if (sawForce && sawSkipExisting) {
    throw new Error('Cannot use --force and --skip-existing together.');
  }

  return options;
}

function requireValue(args, index, optionName) {
  const value = args[index + 1];

  if (!value || value.startsWith('--')) {
    throw new Error(`Missing value for ${optionName}`);
  }

  return value;
}

function parseNonNegativeInteger(value, optionName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${optionName} must be a non-negative integer.`);
  }

  return parsed;
}

function parsePositiveInteger(value, optionName) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${optionName} must be a positive integer.`);
  }

  return parsed;
}
