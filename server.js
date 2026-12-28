import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApi, HttpError } from './src/api.js';
import { hashPassword } from './src/auth.js';
import { openStore } from './src/db.js';
import { cleanPhone } from './public/shop.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

async function readJson(req) {
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 100_000) throw new HttpError(413, 'Request too large');
    parts.push(part);
  }
  if (!size) return {};
  let body;
  try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { body = null; }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Bad request');
  return body;
}

// Stops other websites from sending requests with a visitor's cookie.
function checkOrigin(req) {
  const origin = req.headers.origin;
  if (req.method === 'GET' || !origin) return;
  let host;
  try { host = new URL(origin).host; } catch { host = ''; }
  if (host !== req.headers.host) throw new HttpError(403, 'Request blocked');
}

async function serveFile(path, res) {
  let file;
  try { file = normalize(join(PUBLIC, decodeURIComponent(path === '/' ? '/index.html' : path))); } catch { throw new HttpError(400, 'Bad address'); }
  if (!file.startsWith(PUBLIC + sep)) throw new HttpError(404, 'Not found');
  let data;
  try { data = await readFile(file); } catch { throw new HttpError(404, 'Page not found'); }
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': /\.(woff2|svg)$/.test(file) ? 'public, max-age=86400' : 'no-cache' });
  res.end(data);
}

export function createApp(store) {
  const api = createApi(store);
  return createServer(async (req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    try {
      if (!path.startsWith('/api/')) return await serveFile(path, res);
      checkOrigin(req);
      const out = await api({
        method: req.method, path, body: await readJson(req), ip: req.socket.remoteAddress,
        token: /(?:^|;\s*)session=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1],
        setSession: (token, age) => res.setHeader('Set-Cookie', `session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}${req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''}`),
      });
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(out));
    } catch (e) {
      if (!e.status) console.error(e);
      res.writeHead(e.status ?? 500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: e.status ? e.message : 'Something went wrong on our side. Please try again.', fields: e.fields }));
    }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
  mkdirSync(join(ROOT, 'data'), { recursive: true, mode: 0o700 });
  const store = openStore(process.env.DB_FILE || join(ROOT, 'data', 'restaurant.db'));
  if (!store.hasAdmin()) {
    const phone = cleanPhone(process.env.ADMIN_PHONE || '9000000000');
    const password = process.env.ADMIN_PASSWORD || randomBytes(6).toString('hex');
    store.addUser('Kitchen', phone, await hashPassword(password), 'admin');
    console.log(`\nKitchen login created. Save it, it is shown only once:\n  Mobile number: ${phone}\n  Password:      ${process.env.ADMIN_PASSWORD ? '(the ADMIN_PASSWORD you set)' : password}\n`);
  }
  const port = process.env.PORT || 3000;
  createApp(store).listen(port, () => console.log(`Open http://localhost:${port}`));
}
