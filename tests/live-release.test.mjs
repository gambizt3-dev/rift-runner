import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('server/live-release-manifest.json', root), 'utf8'));
const digest = data => createHash('sha256').update(data).digest('hex');

test('Worker rebuild serves every bundled route and preserves the redirect table', async () => {
  const build = spawnSync(process.execPath, ['tools/build-worker.mjs'], {cwd:root, encoding:'utf8'});
  assert.equal(build.status, 0, build.stderr);
  const {default: worker} = await import(new URL('build/worker.mjs', root));
  const request = (path, init) => worker.fetch(new Request('https://game.test' + path, init), {}, {});
  const home = await request('/');
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('cache-control'), 'no-store');
  assert.equal(digest(Buffer.from(await home.arrayBuffer())), digest(readFileSync(new URL('index.html', root))));
  for (const [route, info] of Object.entries(manifest.files)) {
    if (Object.hasOwn(manifest.redirects, route)) continue; // The deployed router checks redirects first.
    const result = await request(route);
    assert.equal(result.status, 200, route);
    assert.equal(result.headers.get('content-type'), info.type, route);
    assert.equal(digest(Buffer.from(await result.arrayBuffer())), digest(readFileSync(new URL(route.slice(1), root))), route);
  }
  for (const [route, url] of Object.entries(manifest.redirects)) {
    const result = await request(route);
    assert.equal(result.status, 302, route);
    assert.equal(result.headers.get('location'), url, route);
  }
  const audio = await request('/mission-first-vandul.mp3', {headers:{range:'bytes=0-7'}});
  assert.equal(audio.status, 206);
  assert.equal((await audio.arrayBuffer()).byteLength, 8);
  assert.equal((await request('/missing-file')).status, 404);
});
