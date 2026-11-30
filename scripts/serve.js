// Row F37: `npm start` for a host such as Render. Serves the one built page, `index.html`, and `/healthz`. Nothing else, no files by path, no storage,
// no outbound request, no dependency. Prototype. Synthetic data only. Not for clinical use. The page itself makes no network request (CSP connect-src 'none').
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE = fileURLToPath(new URL('../index.html', import.meta.url));
const HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-cache', 'x-frame-options': 'DENY' };

export function makeServer(html = readFileSync(PAGE)) {
  return createServer((req, res) => {
    const send = (status, type, body) => { res.writeHead(status, { ...HEADERS, 'content-type': type, 'content-length': Buffer.byteLength(body) }); res.end(req.method === 'HEAD' ? undefined : body); };
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'text/plain; charset=utf-8', 'Method not allowed');
    const path = (req.url || '/').split('?')[0];
    if (path === '/' || path === '/index.html') return send(200, 'text/html; charset=utf-8', html);
    if (path === '/healthz') return send(200, 'text/plain; charset=utf-8', 'ok');
    return send(404, 'text/plain; charset=utf-8', 'Not found');
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 3000;
  makeServer().listen(port, '0.0.0.0', () => console.log(`Clinical Intelligence Studio (prototype, synthetic data only) listening on port ${port}`));
}
