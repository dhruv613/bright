#!/usr/bin/env node
// Builds the Customer, Admin and Worker apps and assembles one static site:
//   frontend/dist/         Customer website (/, /book, /track)
//   frontend/dist/admin/   Admin panel (/admin/*)
//   frontend/dist/worker/  Worker panel (/worker/*)
// Works on Windows, macOS, Linux and Vercel build containers.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apps = [
  ['frontend', {}],
  ['Admin', { VITE_BASE_PATH: '/admin/' }],
  ['Worker', { VITE_BASE_PATH: '/worker/' }],
];

function run(app, command, extraEnv = {}) {
  console.log(`\n=== ${app}: ${command} ===`);
  execSync(command, {
    cwd: join(root, app),
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
}

for (const [app, extraEnv] of apps) {
  // A fresh clone or CI container has no dependencies yet.
  if (!existsSync(join(root, app, 'node_modules', 'vite'))) {
    run(app, 'npm ci --include=dev --no-audit --no-fund');
  }
  run(app, 'npm run build', extraEnv);
}

for (const [app, folder] of [['Admin', 'admin'], ['Worker', 'worker']]) {
  const target = join(root, 'frontend', 'dist', folder);
  rmSync(target, { recursive: true, force: true });
  cpSync(join(root, app, 'dist'), target, { recursive: true });
}

for (const page of ['index.html', 'admin/index.html', 'worker/index.html']) {
  if (!existsSync(join(root, 'frontend', 'dist', page))) {
    throw new Error(`Unified build is missing frontend/dist/${page}`);
  }
}
console.log('\nUnified build complete: frontend/dist (/, /admin/, /worker/)');
