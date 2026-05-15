import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const root = process.cwd();
const distDir = path.resolve(root, 'dist/om-insights-ui/browser');
const port = Number(process.env.SPA_SERVER_PORT ?? process.argv[2] ?? 4211);
const host = process.env.SPA_SERVER_HOST ?? '127.0.0.1';

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  throw new Error('Production browser dist not found. Run ng build --configuration=production first.');
}

const contentTypes = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.ico', 'image/x-icon'],
  ['.woff', 'font/woff'],
  ['.woff2', 'font/woff2'],
]);

function resolveRequest(url = '/') {
  const parsed = new URL(url, `http://${host}:${port}`);
  const pathname = decodeURIComponent(parsed.pathname);
  const requested = path.normalize(path.join(distDir, pathname));

  if (!requested.startsWith(distDir)) {
    return path.join(distDir, 'index.html');
  }

  if (fs.existsSync(requested) && fs.statSync(requested).isFile()) {
    return requested;
  }

  return path.join(distDir, 'index.html');
}

const server = http.createServer((req, res) => {
  const filePath = resolveRequest(req.url);
  const ext = path.extname(filePath);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', contentTypes.get(ext) ?? 'application/octet-stream');
  fs.createReadStream(filePath).pipe(res);
});

server.listen(port, host, () => {
  console.log(`Serving ${distDir} at http://${host}:${port}`);
});
