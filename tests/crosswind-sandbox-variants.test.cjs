'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {setup}=require('./ballistic.test.cjs');

test('Sandbox starts with the turret fit and fires from both outboard mounts',()=>{
 const q=setup({redGrinSim:true,sprite:true,fieldSeed:412,reducedMotion:true});
 q.click('hangar-scale-free-fly',{currentTarget:{closest:()=>true}});
 const s=q.inspect().scaleFlyShips,h=s.frigate;
 assert.equal(h.testOutboardTurrets,true);
 q.step();
 const approved=q.sprites.find(a=>a.src==='./crosswind-turrets-fitted-concept.webp');
 assert.ok(approved);approved.complete=true;approved.naturalWidth=887;
 q.spriteFrames.length=0;q.step();
 assert.equal(q.spriteFrames.filter(frame=>frame.asset===approved).length,1,'the original art renders on the launch pad');
 assert.ok(!q.spriteFrames.some(frame=>frame.asset?.src?.includes('outboard-turret.webp')),'no substitute turret sprite is painted');
 assert.equal(q.el['scale-crosswind-art'].hidden,true);
 q.click('scale-fly-overview');q.click('scale-helm-crosswind');q.step();
 assert.equal(q.el['scale-crosswind-art'].hidden,false);
 const f=s.factors[1],xFor=pixel=>h.x+((pixel-125)/658-.5)*f.frame[0]*f.x;
 q.click('scale-fire-port');
 const left=s.helmShots.at(-1);
 assert.ok(Math.abs(left.x-xFor(81))<.01);
 q.step(150);
 q.click('scale-fire-starboard');
 const right=s.helmShots.at(-1);
 assert.ok(Math.abs(right.x-xFor(805))<.01);
 const html=fs.readFileSync(new URL('../index.html','file:'+__filename),'utf8');
 assert.doesNotMatch(html,/id="scale-crosswind-hull"/);
});

test('Every module-catalogue ship has its own archive record and the concept stays accessible',()=>{
 const catalogue=require('../ship-module-catalogue.js').ShipModuleCatalogue.ships;
 const archive=fs.readFileSync(new URL('../ship-catalogue.html','file:'+__filename),'utf8');
 for(const id of Object.keys(catalogue))assert.ok(archive.includes('data-ship-id="'+id+'"'));
 for(const asset of ['crosswind-outboard-turret.webp','crosswind-turrets-fitted-concept.webp']){
  assert.ok(archive.includes(asset));
  assert.ok(fs.statSync(new URL('../'+asset,'file:'+__filename)).size>1000);
 }
});
