// Keeps the version number honest about the native side of the app.
//
//   node scripts/native-line.mjs           check (CI runs this)
//   node scripts/native-line.mjs --write   record the fingerprint after a native change
//
// The rules are in src/release/native-line.ts (tested by jest). This file only
// gathers the facts: the fingerprint, what the file says, and the branch the
// change is going into. It is run with node directly, not through an npm
// script: package.json's scripts are part of the fingerprint.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { FINGERPRINT_FILE, problems } from '../src/release/native-line.ts';

const run = (command, args) =>
  execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });

function fingerprint() {
  const out = run('npx', ['expo-updates', 'fingerprint:generate', '--platform', 'ios']);
  return JSON.parse(out.slice(out.indexOf('{'))).hash;
}

function readBase(branch) {
  try {
    const show = (path) => run('git', ['show', `origin/${branch}:${path}`]);
    const version = JSON.parse(show('app.json')).expo.version;
    // A store build is tagged v<version>-build<n> (docs/release.md). Asked of
    // the remote, since CI's checkout has no tags.
    const tags = run('git', ['ls-remote', '--tags', 'origin', `refs/tags/v${version}-build*`]);
    return { branch, recorded: show(FINGERPRINT_FILE).trim(), version, built: tags.trim() !== '' };
  } catch {
    return null; // The base has no fingerprint file yet, or was not fetched.
  }
}

function main() {
  const actual = fingerprint();
  if (process.argv.includes('--write')) {
    writeFileSync(FINGERPRINT_FILE, `${actual}\n`);
    console.log(`${FINGERPRINT_FILE}: ${actual}`);
    return;
  }
  const branch = process.env.GITHUB_BASE_REF || null;
  const found = problems({
    actual,
    recorded: readFileSync(FINGERPRINT_FILE, 'utf8').trim(),
    version: JSON.parse(readFileSync('app.json', 'utf8')).expo.version,
    base: branch === null ? null : readBase(branch),
  });
  if (found.length === 0) {
    console.log(`Native side unchanged or correctly versioned (${actual}).`);
    return;
  }
  found.forEach((problem) => console.error(problem));
  process.exit(1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
