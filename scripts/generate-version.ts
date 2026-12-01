import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

function readGit(args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

function sanitizeCommitHash(value: string): string {
  return /^[0-9a-f]{7,40}$/i.test(value) ? value : 'unknown';
}

try {
  let commitHash = 'unknown';
  let commitMessage = 'unknown';
  const { CF_PAGES_COMMIT_SHA, CF_PAGES_COMMIT_MESSAGE, GITHUB_SHA, CLOUDFLARE_BUILD_COMMIT } =
    process.env;

  try {
    commitHash = readGit(['rev-parse', '--short', 'HEAD']);
    commitMessage = readGit(['log', '-1', '--pretty=%B']);
  } catch (error) {
    if (CF_PAGES_COMMIT_SHA) {
      commitHash = CF_PAGES_COMMIT_SHA.slice(0, 7);
      commitMessage = CF_PAGES_COMMIT_MESSAGE || 'Deployed via Cloudflare Pages';
    } else if (GITHUB_SHA) {
      commitHash = GITHUB_SHA.slice(0, 7);
      commitMessage = 'Deployed via GitHub Actions';
    } else if (CLOUDFLARE_BUILD_COMMIT) {
      commitHash = CLOUDFLARE_BUILD_COMMIT.slice(0, 7);
      commitMessage = 'Deployed via Cloudflare Workers';
    } else {
      console.warn('Failed to get git info:', error instanceof Error ? error.message : error);
    }
  }

  commitHash = sanitizeCommitHash(commitHash);
  const version = JSON.stringify({ commit: commitHash, message: commitMessage });
  writeFileSync(
    resolve(root, 'public/js/version-data.js'),
    `// Auto-generated – do not edit\nwindow.__HAPARA_VERSION = ${version};\n`
  );
  console.log(`Generated version-data.js: ${commitHash}`);
} catch (error) {
  console.error('Error generating version data:', error);
  process.exitCode = 1;
}
