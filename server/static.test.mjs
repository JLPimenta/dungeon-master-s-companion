import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createStaticServer } from './static.mjs';

const HTML = `<!doctype html><title>Grimório</title>${' '.repeat(2000)}`;
const JS = `console.log("app");${' '.repeat(2000)}`;

let base;
let server;

beforeAll(async () => {
  base = mkdtempSync(join(tmpdir(), 'grimorio-static-'));
  mkdirSync(join(base, 'dist', 'assets'), { recursive: true });
  writeFileSync(join(base, 'segredo.txt'), 'SEGREDO');
  writeFileSync(join(base, 'dist', 'index.html'), HTML);
  writeFileSync(join(base, 'dist', 'site.webmanifest'), '{}');
  writeFileSync(join(base, 'dist', 'assets', 'index-abc.js'), JS);
  server = createStaticServer(join(base, 'dist'));
  await new Promise(done => server.listen(0, '127.0.0.1', done));
});

afterAll(async () => {
  await new Promise(done => server.close(done));
  rmSync(base, { recursive: true, force: true });
});

/** http.request, e não fetch: o fetch normalizaria "..", escondendo o caso testado. */
function get(path, { method = 'GET', headers = {} } = {}) {
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port: server.address().port, path, method, headers, agent: false }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => done({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', fail);
    req.end();
  });
}

describe('servidor estático', () => {
  it.each(['%0A', '%0D', '%E2%80%A8', '%E2%80%A9'])('não trava com muitos segmentos e %s no fim', async end => {
    const start = Date.now();
    const res = await get('/a'.repeat(2000) + end);
    expect(res.status).toBe(200);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it.each(['/', '/login', '/character/shared/123', '/reset-password?token=abc', '/index.html'])('entrega o app em %s', async path => {
    const res = await get(path);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.headers['cache-control']).toBe('no-cache');
    expect(res.body.toString()).toBe(HTML);
  });

  it('entrega assets com o tipo certo e cache longo', async () => {
    const res = await get('/assets/index-abc.js');
    expect(res.headers['content-type']).toContain('text/javascript');
    expect(res.headers['cache-control']).toContain('immutable');
    expect(res.body.toString()).toBe(JS);
    expect((await get('/site.webmanifest')).headers['content-type']).toContain('application/manifest+json');
  });

  it('dá 404 para asset inexistente', async () => {
    expect((await get('/assets/index-velho.js')).status).toBe(404);
  });

  it.each(['/../segredo.txt', '/%2e%2e/segredo.txt', '/..%2fsegredo.txt', '/..%5csegredo.txt', '/assets/../../segredo.txt'])(
    'não sai de dist com %s', async path => {
      expect((await get(path)).body.toString()).not.toContain('SEGREDO');
    });

  it('recusa URL malformada e outros métodos', async () => {
    expect((await get('/%zz')).status).toBe(400);
    expect((await get('/', { method: 'POST' })).status).toBe(405);
  });

  it('comprime quando o navegador aceita', async () => {
    const res = await get('/', { headers: { 'accept-encoding': 'gzip, br;q=0' } });
    expect(res.headers['content-encoding']).toBe('gzip');
    expect(res.headers.vary).toBe('Accept-Encoding');
    expect(gunzipSync(res.body).toString()).toBe(HTML);
  });

  it('responde 304 quando nada mudou, e HEAD sem corpo', async () => {
    const { headers } = await get('/');
    expect((await get('/', { headers: { 'if-none-match': headers.etag } })).status).toBe(304);
    const head = await get('/', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.body.length).toBe(0);
  });

  it('proíbe que outro site abra o app em iframe', async () => {
    for (const path of ['/', '/assets/index-abc.js', '/assets/nada.js']) {
      const { headers } = await get(path);
      expect(headers['content-security-policy']).toBe("frame-ancestors 'none'");
      expect(headers['x-frame-options']).toBe('DENY');
    }
  });
});
