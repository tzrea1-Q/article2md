#!/usr/bin/env node
import { runCli } from './cli.js';

try {
  const exitCode = await runCli();
  process.exitCode = exitCode;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
