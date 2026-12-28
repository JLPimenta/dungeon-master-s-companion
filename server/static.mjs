/*
 * Servidor de produção do site (dist/). Sem dependências.
 *
 * Substitui `serve --single`, que comparava cada URL com uma regex de custo
 * exponencial: uma única requisição travava o site inteiro.
 *
 * Os arquivos são carregados na memória ao iniciar, e a rota é uma busca
 * exata nesse mapa. O caminho pedido nunca vira regex nem caminho de disco.
 * As URLs não vão para o log: o link de redefinir senha leva o token na query.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.txt', '.xml', '.svg']);

/** O restante da CSP continua na <meta> do index.html; frame-ancestors só vale como cabeçalho. */
const SECURITY_HEADERS = {
  'Content-Security-Policy': "frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

function loadFiles(root) {
  const files = new Map();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath ?? entry.path, entry.name);
    const url = '/' + relative(root, path).split(sep).join('/');
    const ext = extname(entry.name).toLowerCase();
    const body = readFileSync(path);
    const compress = COMPRESSIBLE.has(ext) && body.length > 1024;
    files.set(url, {
      type: TYPES[ext] ?? 'application/octet-stream',
      etag: createHash('sha256').update(body).digest('base64url').slice(0, 27),
      // O Vite põe o hash do conteúdo no nome de tudo em /assets.
      cache: url.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      varies: compress,
      bodies: {
        identity: body,
        ...(compress && {
          br: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
          gzip: gzipSync(body),
        }),
      },
    });
  }
  return files;
}

function pickEncoding(bodies, header = '') {
  const accepted = new Set(
    header.toLowerCase().split(',')
      .map(part => part.split(';').map(s => s.trim()))
      .filter(([, q]) => !q || !/^q=0(\.0*)?$/.test(q))
      .map(([name]) => name),
  );
  return ['br', 'gzip'].find(name => bodies[name] && accepted.has(name)) ?? 'identity';
}

export function createStaticServer(root) {
  const files = loadFiles(root);
  const index = files.get('/index.html');
  if (!index) throw new Error(`index.html não encontrado em ${root}. Rode "npm run build" antes.`);

  const fail = (res, status, headers = {}) => {
    res.writeHead(status, { ...SECURITY_HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
    res.end(res.req.method === 'HEAD' ? undefined : String(status));
  };

  return createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, { Allow: 'GET, HEAD' });

    let path;
    try {
      path = decodeURIComponent(req.url.split('?', 1)[0]);
    } catch {
      return fail(res, 400);
    }

    let file = files.get(path);
    if (!file) {
      // Um bundle antigo que sumiu precisa dar 404: devolver HTML no lugar de JS só esconde o erro.
      if (path.startsWith('/assets/')) return fail(res, 404);
      file = index; // rota do React Router
    }

    const encoding = pickEncoding(file.bodies, req.headers['accept-encoding']);
    const etag = `"${file.etag}-${encoding}"`;
    const headers = {
      ...SECURITY_HEADERS,
      'Cache-Control': file.cache,
      ETag: etag,
      ...(file.varies && { Vary: 'Accept-Encoding' }),
    };

    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, headers);
      return res.end();
    }

    const body = file.bodies[encoding];
    res.writeHead(200, {
      ...headers,
      'Content-Type': file.type,
      'Content-Length': body.length,
      ...(encoding !== 'identity' && { 'Content-Encoding': encoding }),
    });
    res.end(req.method === 'HEAD' ? undefined : body);
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../dist', import.meta.url));
  const port = Number(process.env.PORT) || 3000;
  const server = createStaticServer(root);
  // Maior que o tempo ocioso de proxies comuns, para não fechar uma conexão em uso.
  server.keepAliveTimeout = 65_000;
  server.listen(port, () => console.log(`Site no ar na porta ${port}`));

  process.on('SIGTERM', () => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}
