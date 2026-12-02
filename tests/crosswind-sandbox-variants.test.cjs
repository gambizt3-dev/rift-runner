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
 assert.equal(q.el['scale-crosswind-refit'].hidden,true);
 const y=h.y;
 q.key('keydown','ShiftLeft');q.step(48);q.key('keyup','ShiftLeft');
 assert.ok(h.y<y-3,'the new Crosswind moves from the actual helm');
 const f=s.factors[1],xFor=pixel=>h.x+((pixel-125)/658-.5)*f.frame[0]*f.x;
 q.click('scale-fire-port');
 const left=s.helmShots.at(-1);
 assert.ok(Math.abs(left.x-xFor(81))<.01);
 const port=new Set([left.cannon]);
 for(let i=0;i<45;i++){q.step();for(const shot of s.helmShots)if(shot.side===-1)port.add(shot.cannon);}
 assert.deepEqual([...port].sort(),[0,1,2]);
 q.step(120);
 q.click('scale-fire-starboard');
 const right=s.helmShots.at(-1);
 assert.ok(Math.abs(right.x-xFor(805))<.01);
 const starboard=new Set([right.cannon]);
 for(let i=0;i<45;i++){q.step();for(const shot of s.helmShots)if(shot.side===1)starboard.add(shot.cannon);}
 assert.deepEqual([...starboard].sort(),[0,1,2]);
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


test('original hull is archive-only and listed separately as the civilian model',()=>{
 const html=fs.readFileSync(new URL('../index.html','file:'+__filename),'utf8');
 const archive=fs.readFileSync(new URL('../ship-catalogue.html','file:'+__filename),'utf8');
 assert.doesNotMatch(html,/id="hangar-scale-fly-civilian"/);
 assert.match(archive,/data-ship-id="crosswind-civilian"[^>]*>.*crosswind-garage-hull/);
});

test('refit restores the disabled Sandbox Crosswind controls without resetting other hulls or saves',()=>{
 const q=setup({redGrinSim:true,sprite:true,fieldSeed:412,reducedMotion:true});
 const before=[...q.storage];
 q.click('hangar-scale-free-fly',{currentTarget:{closest:()=>true}});
 q.click('scale-fly-overview');q.click('scale-helm-crosswind');
 const s=q.inspect().scaleFlyShips,h=s.frigate,c=s.corvette;
 const position=[h.x,h.y];
 Object.assign(h,{hp:0,shield:0,invMass:0,impactInvI:0});
 h.helmBroadside.readyAt=1e6;
 c.hp=17;
 q.step();
 assert.equal(q.el['scale-crosswind-refit'].hidden,false);
 assert.equal(q.el['scale-fire-port'].disabled,true);
 q.click('scale-crosswind-refit',{isTrusted:false});assert.equal(h.hp,0);
 q.click('scale-crosswind-refit');
 assert.equal(h.hp,h.maxHp);assert.equal(h.shield,h.shieldMax);
 assert.ok(h.invMass>0&&h.impactInvI>0);assert.deepEqual([h.x,h.y],position);
 assert.equal(c.hp,17);
 assert.equal(q.el['scale-crosswind-refit'].hidden,true);
 q.click('scale-fire-port');assert.equal(s.helmShots.at(-1).side,-1);
 const y=h.y;q.key('keydown','ShiftLeft');q.step(48);q.key('keyup','ShiftLeft');
 assert.ok(h.y<y-3);assert.deepEqual([...q.storage],before);
});
