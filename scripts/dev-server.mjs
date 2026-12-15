// Zero-dependency local dev server mirroring Vercel static hosting + /api/analyze
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import analyzeHandler from '../api/analyze.js';

const __dirname = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT || 3000);

// Load .env.local or .env into process.env if present
for (const envFile of ['.env.local', '.env']) {
  const fullPath = path.join(__dirname, envFile);
  if (fs.existsSync(fullPath)) {
    const lines = fs.readFileSync(fullPath, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq > 0) {
        const key = trimmed.slice(0, eq).trim();
        const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) process.env[key] = val;
      }
    }
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/analyze') {
    let raw = '';
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 12 * 1024 * 1024) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Image payload too large (max 12MB).' }));
        return;
      }
    }
    req.body = raw;
    const compatRes = {
      status(code) {
        res.statusCode = code;
        return this;
      },
      json(obj) {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(obj));
      },
    };
    await analyzeHandler(req, compatRes);
    return;
  }

  const safeRel = path.normalize(
    urlPath === '/'
      ? 'index.html'
      : urlPath === '/favicon.ico'
      ? 'assets/favicon.svg'
      : urlPath.replace(/^\/+/, '')
  );
  if (safeRel.startsWith('..')) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const filePath = path.join(__dirname, safeRel);
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  console.log(`BinLens running at http://localhost:${PORT} (Live Gemini Vision: ${hasKey ? 'ENABLED' : 'DEMO FALLBACK — add GEMINI_API_KEY to .env.local'})`);
});
