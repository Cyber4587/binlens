// Zero-dependency static build script for Vercel (copies web assets into dist/ in <100ms)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

// Copy root HTML and asset directories
fs.copyFileSync(path.join(root, 'index.html'), path.join(dist, 'index.html'));
fs.cpSync(path.join(root, 'web'), path.join(dist, 'web'), { recursive: true });
fs.cpSync(path.join(root, 'styles'), path.join(dist, 'styles'), { recursive: true });
fs.cpSync(path.join(root, 'assets'), path.join(dist, 'assets'), { recursive: true });

// Copy verified ML benchmark results for Under the Hood Inspector
fs.mkdirSync(path.join(dist, 'eval'), { recursive: true });
const evalResults = path.join(root, 'eval', 'results.json');
if (fs.existsSync(evalResults)) {
  fs.copyFileSync(evalResults, path.join(dist, 'eval', 'results.json'));
}

// Provide /favicon.ico fallback
fs.copyFileSync(path.join(root, 'assets', 'favicon.svg'), path.join(dist, 'favicon.svg'));

console.log('Built BinLens static bundle into dist/ successfully.');
