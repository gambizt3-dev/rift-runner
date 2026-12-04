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
  const arcadeRoutes = [
    "/arcade-art/varuk-stargate.webp",
    "/arcade-art/varuk-shared-dock.webp",
    "/arcade-art/varuk-dockyard-spar.webp",
    "/arcade-art/bishop-anime.webp",
    "/arcade-art/pilot-cockpit-confused.webp",
    "/arcade-art/pilot-cockpit-focused.webp",
    "/arcade-art/pilot-cockpit-grin.webp",
    "/arcade-art/pilot-cockpit-laugh.webp",
    "/arcade-art/pilot-cockpit-relaxed.webp",
    "/arcade-art/pilot-cockpit-serious.webp",
    "/arcade-art/pilot-cockpit-smile.webp",
    "/arcade-art/pilot-cockpit-surprised.webp",
    "/arcade-art/pilot-angles.webp",
    "/arcade-art/pilot-confused.webp",
    "/arcade-art/pilot-focused.webp",
    "/arcade-art/pilot-grin.webp",
    "/arcade-art/pilot-hero.webp",
    "/arcade-art/pilot-laugh.webp",
    "/arcade-art/pilot-profiles.webp",
    "/arcade-art/pilot-relaxed.webp",
    "/arcade-art/pilot-serious.webp",
    "/arcade-art/pilot-smile.webp",
    "/arcade-art/pilot-surprised.webp",
    "/arcade-art/pilot-variant.webp",
    "/arcade-art/varuk-blueprint.webp",
    "/arcade-art/varuk-comms.webp",
    "/arcade-art/varuk-corvette-damaged.webp",
    "/arcade-art/varuk-corvette-wreck.webp",
    "/arcade-art/varuk-corvette.webp",
    "/arcade-art/rift-rider-realistic-portrait.webp",
    "/arcade-art/rift-rider-realistic-turnaround.webp",
    "/arcade-art/silver-hair-mechanic.webp",
    "/arcade-art/silver-hair-mercenary-straight.webp",
    "/arcade-art/silver-hair-mechanic-baggy.webp",
    "/npc-storage-room.html",
    "/free-people-character-archive.html",
    "/free-people-pilot-a.webp",
    "/free-people-pilot-b.webp",
    "/free-people-pilot-c.webp",
    "/free-people-pilot-d.webp",
    "/free-people-rift-rider-turnaround.webp",
    "/free-people-rift-rider-intercom.webp",
    "/free-people-rift-rider-hud.webp",
    "/free-people-rift-rider-front.webp",
    "/arcade-art/rift-rider-open-comms.webp",
    "/arcade-art/rift-rider-centered-comms.webp",
    "/arcade-art/rift-rider-helmet-off.webp",
    "/arcade-art/pegasus-fighter-one.webp",
    "/arcade-art/pegasus-fighter-two.webp",
    "/arcade-art/pegasus-navy-one.webp",
    "/arcade-art/pegasus-navy-two.webp",
    "/arcade-art/pegasus-steel-one.webp",
    "/arcade-art/pegasus-steel-two.webp",
    "/arcade-art/resolute-mechanic-comms.webp",
    "/arcade-art/resolute-bay-cutaway.webp",
    "/arcade-art/resolute-bay-close.webp",
    "/arcade-art/resolute-turret-entry.webp",
    "/arcade-storage.html",
    "/arcade-story.js"
  ];
  for (const route of arcadeRoutes) {
    assert.ok(manifest.files[route], 'Missing Arcade release route: ' + route);
    assert.ok(!Object.hasOwn(manifest.redirects, route), 'Arcade assets must be served by the bundle: ' + route);
    assert.equal(digest(readFileSync(new URL(route.slice(1), root))), manifest.files[route].sha256, route);
  }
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

test('main game NPC Storage links to four Free People portraits and the chosen Rift Rider', () => {
  const read = name => readFileSync(new URL(name, root), 'utf8');
  assert.ok(read('npc-storage-room.html').includes('./free-people-character-archive.html'));
  const gallery = read('free-people-character-archive.html');
  assert.ok(gallery.split('id="rift-rider-intercom"')[1]?.includes('src="./arcade-art/rift-rider-centered-comms.webp"'));
  for (const id of ['npc25', 'npc26', 'npc27', 'npc28']) assert.ok(gallery.includes('id="' + id + '"'), id);
  assert.ok(gallery.includes('NPC26 · Rift Rider · B'));
  assert.ok(gallery.includes('./free-people-rift-rider-turnaround.webp'));
});
