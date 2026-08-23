import { access, readFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const required = [
  'applications/electron/lib/backend/electron-main.js',
  'applications/electron/lib/frontend/index.html',
  'packages/academy-extension/lib/browser/academy-frontend-module.js',
  'packages/academy-extension/lib/node/academy-backend-module.js'
];

for (const relativePath of required) {
  await access(resolve(root, relativePath), constants.R_OK);
}

const packageJson = JSON.parse(await readFile(resolve(root, 'applications/electron/package.json'), 'utf8'));
if (packageJson.theia?.target !== 'electron' || packageJson.main !== 'lib/backend/electron-main.js') {
  throw new Error('Desktop application metadata is not configured for Electron.');
}

console.log(`Desktop smoke verification passed (${required.length} generated artifacts checked).`);
