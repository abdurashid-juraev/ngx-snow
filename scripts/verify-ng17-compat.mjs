import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve(process.cwd(), 'dist/ngx-snow');
const pkgJson = JSON.parse(readFileSync(resolve(distDir, 'package.json'), 'utf8'));
const mjs = readFileSync(resolve(distDir, 'fesm2022/ngx-snow.mjs'), 'utf8');
const dts = readFileSync(resolve(distDir, 'types/ngx-snow.d.ts'), 'utf8');

const errors = [];

// 1. Verify peerDependencies support >=17.0.0
for (const dep of ['@angular/core', '@angular/common']) {
  if (pkgJson.peerDependencies?.[dep] !== '>=17.0.0') {
    errors.push(`Expected peerDependencies["${dep}"] to be ">=17.0.0", got "${pkgJson.peerDependencies?.[dep]}"`);
  }
}

// 2. Verify compiled Partial Ivy bundle contains no post-17.0.0 template blocks or signal-input metadata
for (const forbidden of ['@let ', '@defer', 'isSignal: true', 'isSignal:true']) {
  if (mjs.includes(forbidden)) {
    errors.push(`dist/ngx-snow/fesm2022/ngx-snow.mjs contains post-17.0.0 token: "${forbidden}"`);
  }
}

// 3. Verify @angular/core imports only use symbols available in Angular 17.0.0
const post17_0Symbols = new Set([
  'input',
  'model',
  'output',
  'viewChild',
  'viewChildren',
  'contentChild',
  'contentChildren',
  'linkedSignal',
  'resource',
  'rxResource',
  'afterRenderEffect',
]);

const importRegex = /import\s*\{([^}]+)\}\s*from\s*["']@angular\/core["']/g;
for (const match of mjs.matchAll(importRegex)) {
  const imported = match[1]
    .split(',')
    .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
    .filter(Boolean);
  for (const sym of imported) {
    if (post17_0Symbols.has(sym)) {
      errors.push(`@angular/core import "${sym}" is not available in Angular 17.0.0`);
    }
  }
}

// 4. Verify all Partial Ivy minVersion declarations are <= 17.0.0
const minVersionRegex = /minVersion:\s*["'](\d+)\.(\d+)\.(\d+)["']/g;
const seenMinVersions = [];
for (const match of mjs.matchAll(minVersionRegex)) {
  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  const full = `${major}.${minor}.${patch}`;
  seenMinVersions.push(full);
  if (major > 17 || (major === 17 && (minor > 0 || patch > 0))) {
    errors.push(`Partial Ivy declaration requires minVersion "${full}" (> 17.0.0)`);
  }
}
if (seenMinVersions.length === 0) {
  errors.push('No Partial Ivy minVersion declarations found in ngx-snow.mjs');
}

// 5. Verify .d.ts types contain no post-17.0.0 signal input/output types
for (const forbiddenType of ['InputSignal', 'ModelSignal', 'OutputEmitterRef', '"isSignal": true']) {
  if (dts.includes(forbiddenType)) {
    errors.push(`dist/ngx-snow/types/ngx-snow.d.ts contains post-17.0.0 type: "${forbiddenType}"`);
  }
}

if (errors.length > 0) {
  console.error('Angular 17.0.0–22.x compatibility check FAILED:');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(
  `Angular 17.0.0–22.x Partial Ivy & .d.ts compatibility verified (minVersions: ${[...new Set(seenMinVersions)].join(', ')}).`
);
