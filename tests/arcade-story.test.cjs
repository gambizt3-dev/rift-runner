'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const file=f=>readFileSync(join(__dirname,'..',f),'utf8');
const context=vm.createContext({window:{}});
context.globalThis=context.window;
for(const f of ['arcade-story.js','director-scenes.js'])vm.runInContext(file(f),context);
const S=context.window.RiftArcadeStory,D=context.window.RiftDirector;
test('Arcade storage and Director share eight authentic expression slots and the Varuk art',()=>{
 const scene=S.preview();
 D.validate(scene);
 const all=[...Object.values(S.faces),...Object.values(S.art)];
 assert.equal(all.length,17);assert.equal(new Set(all.map(a=>a.id)).size,17);
 assert.equal(new Set(all.map(a=>a.file)).size,17);
 for(const a of all){
  const asset=readFileSync(join(__dirname,'..',a.file));
  assert.equal(asset.toString('ascii',0,4),'RIFF',a.id);
  assert.equal(asset.toString('ascii',8,12),'WEBP',a.id);
  assert.ok(asset.length>10000,a.id);
 }
 assert.deepEqual([...scene.events].slice(0,8).map(e=>e.expression),Object.keys(S.faces));
 for(const e of scene.events.slice(0,8))assert.equal(scene.cast.contractor.expressions[e.expression],S.faces[e.expression].file);
 assert.equal(scene.cast.varuk.art,S.art.varuk.file);
 assert.match(file('index.html'),/arcade-storage\.html/);
 assert.match(file('director-mode.html'),/id="arcade-comms"/);
 assert.match(file('director-studio.js'),/arcadePreviewPortrait\(scene,e.speaker,e.expression\)/);
 assert.match(file('arcade-storage.html'),/Object\.values\(library\.faces\)/);
});
test('Rift Rider is earned at the fleet rally, with no other Story pilots or synthetic dialogue',()=>{
 const c=S.scenes;
 for(const key of ['opening','scout','mayday','boarding','wrecks']){
  assert.ok(c[key].every(l=>!['leena','tomas'].includes(l.speaker)&&!/Rift Rider|TAL|Alpha/i.test(l.text)));
 userVoiceFree(c[key]);
 }
 assert.match(c.rally.find(l=>l.speaker==='bishop').text,/From here on, you’re Rift Rider/);
 assert.match(c.home[0].text,/turning back/);
 function userVoiceFree(lines){for(const l of lines)assert.equal(l.recording,undefined);}
});
