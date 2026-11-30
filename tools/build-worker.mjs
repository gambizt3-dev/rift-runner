import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
const root = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(readFileSync(resolve(root, 'server/live-release-manifest.json'), 'utf8'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
const verifyBaseline = process.argv.includes('--verify-baseline');
const out = resolve(root, 'build/worker.mjs');
const assets = {};
for (const [route, {type, encoding, sha256: expected}] of Object.entries(manifest.files)) {
  if (!/^\/[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*$/i.test(route) ||
      route.split('/').some(p => p === '.' || p === '..' || p.startsWith('.'))) throw new Error('Unsafe asset route: ' + route);
  if (encoding !== 'raw' && encoding !== 'gzip') throw new Error('Invalid encoding for ' + route);
  const bytes = readFileSync(resolve(root, route.slice(1)));
  if (verifyBaseline && sha256(bytes) !== expected) throw new Error('Imported bytes differ: ' + route);
  assets[route] = [type, (encoding === 'gzip' ? gzipSync(bytes) : bytes).toString('base64'), encoding];
}
const body = readFileSync(resolve(root, 'server/live-worker-body.mjs'), 'utf8');
if (verifyBaseline && sha256(body) !== manifest.workerBodySha256) throw new Error('Imported Worker body differs');
mkdirSync(dirname(out), {recursive:true});
writeFileSync(out, 'const assets=' + JSON.stringify(assets) +
  ', redirects=' + JSON.stringify(manifest.redirects) + ';\n' + body);
console.log('Built ' + out + ' (' + Object.keys(assets).length + ' bundled routes)');
