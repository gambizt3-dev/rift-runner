'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {setup}=require('./ballistic.test.cjs');

test('Sandbox alone can compare the original and the outboard turret fit with working broadsides',()=>{
 const arcade=setup({redGrinSim:true});
 arcade.menuAction('arcade');
 assert.equal(arcade.el['scale-crosswind-hull'].hidden,true);
 const q=setup({redGrinSim:true,sprite:true,fieldSeed:412,reducedMotion:true});
 const button=q.el['scale-crosswind-hull'];
 q.click('hangar-scale-free-fly',{currentTarget:{closest:()=>true}});
 const s=q.inspect().scaleFlyShips,h=s.frigate;
 q.click('scale-fly-overview');q.click('scale-helm-crosswind');q.step();
 assert.equal(button.textContent,'Crosswind: Original');assert.equal(button.hidden,false);
 const hull=q.sprites.find(a=>a.src==='./crosswind-garage-hull.webp');
 assert.ok(hull);hull.complete=true;hull.naturalWidth=345;q.step();
 assert.ok(q.spriteFrames.some(frame=>frame.asset===hull));
 const before=[h.hp,h.shield,s.widths[1],s.lengths[1],s.pads.length];
 function fire(id){
  q.click(id);assert.equal(button.disabled,true);
  const shot=s.helmShots.at(-1);
  assert.ok(shot);return shot;
 }
 const original=fire('scale-fire-port').x;
 assert.ok(original<h.x);
 q.step(150);
 q.click('scale-crosswind-hull');q.step();
 const turret=q.sprites.find(a=>a.src==='./crosswind-outboard-turret.webp');
 assert.ok(turret);turret.complete=true;turret.naturalWidth=1312;
 q.spriteFrames.length=0;q.step();
 assert.equal(q.spriteFrames.filter(frame=>frame.asset===turret).length,6);
 assert.equal(button.textContent,'Crosswind: Turrets');
 assert.equal(button.getAttribute('aria-pressed'),'true');
 assert.equal(q.el['scale-crosswind-art'].hidden,false);
 const fitted=fire('scale-fire-port');
 assert.ok(fitted.x<original,'port shot leaves the visible outboard muzzle');
 q.step(150);
 const right=fire('scale-fire-starboard');
 assert.ok(right.x>h.x+(h.x-original),'starboard shot also leaves an outboard muzzle');
 q.step(150);
 q.click('scale-crosswind-hull');q.spriteFrames.length=0;q.step();
 assert.equal(button.textContent,'Crosswind: Original');
 assert.equal(q.spriteFrames.filter(frame=>frame.asset===turret).length,0);
 assert.deepEqual([h.hp,h.shield,s.widths[1],s.lengths[1],s.pads.length],before,'comparison does not refit or resize the ship');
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
