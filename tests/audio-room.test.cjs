const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),root=__dirname+'/../';
test('the walkable archive contains distinct playable source files, not draft speech',()=>{
 const ctx={window:{}};vm.runInNewContext(fs.readFileSync(root+'audio-room-catalog.js','utf8'),ctx);
 const assets=ctx.window.RiftAudioArchive;
 assert.equal(new Set(assets.map(a=>a.file)).size,assets.length);
 assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
 for(const a of assets)assert.match(a.id,/^AUD-[0-9]{3,}$/);
 assert.equal(assets.find(a=>a.file==='carrier-engine-loop.mp3').id,'AUD-001');
 const room=fs.readFileSync(root+'audio-room.js','utf8');
 assert.match(room,/\[c.id,c.title,c.file,c.note\]/);
 assert.match(room,/li.dataset.assetId=clip.id/);
 for(const a of assets){assert.doesNotMatch(a.file,/Draft|\/|\\/i);assert.ok(fs.statSync(root+a.file).size>0);}
 assert.deepEqual([...new Set(assets.map(a=>a.category))].sort(),['ambience','effects','music','voices']);
 assert.ok(assets.some(a=>a.file==='serein-bay-worker-taunt.mp3'));
 assert.match(fs.readFileSync(root+'index.html','utf8'),/href=".\/audio-room.html">Audio Room/);
 const manifest=JSON.parse(fs.readFileSync(root+'server/live-release-manifest.json'));
 for(const f of ['audio-room.html','audio-room.css','audio-room.js','audio-room-catalog.js'])assert.ok(manifest.files['/'+f]);
});
