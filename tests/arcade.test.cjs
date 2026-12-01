'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {setup,tick}=require('./ballistic.test.cjs');

function until(q,predicate,frames=480){
 for(let n=0;n<frames;n++){const state=q.inspect();if(predicate(state))return state;q.step();}
 assert.fail('Timed out: '+q.el['vandul-countdown'].textContent);
}
function shoot(q,target){
 // Place the combatants in a clear firing lane; damage and wave completion
 // still come from the normal fire button and swept projectile simulation.
 const s=q.inspect();
 for(const [i,v] of s.vanduls.entries())if(v!==target)
  Object.assign(v,{x:632,y:562+i*79,vx:0,vy:0,nextLaser:1e4,nextDriveBy:1e4});
 Object.assign(target,{x:480,y:820,vx:0,vy:0,hp:1,nextLaser:1e4,nextDriveBy:1e4});
 Object.assign(s.p,{x:480,y:900,aim:-Math.PI/2,vx:0,vy:0});
 const before=s.practiceShots;
 q.click('fire-button');
 until(q,x=>x.practiceShots>before&&target.hp===0,32);
 q.step(22);
}

test('existing main menu starts a supplied Rift Rider run without an account or saves',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(html,/<button[^>]+data-rift="arcade"[^>]*><span>Arcade Mode<\/span>/);
 assert.match(html,/id="main-menu-carrier"/);
 assert.match(html,/id="hangar-simulator"/);
 const q=setup({initialHe3:null});
 const saves=[...q.storage];q.menuAction('arcade');await tick();
 assert.equal(q.el['main-menu'].hidden,true);
 assert.equal(q.el['arena-screen'].hidden,false);
 const {p,asteroids,arcadeRun,flightMode}=q.inspect();
 assert.equal(flightMode.id,'arcade');
 assert.equal(flightMode.credits,false);
 assert.equal(flightMode.quest,null);
 assert.ok(flightMode.loaner);
 assert.ok(p.he3>0);
 assert.equal(q.inspect().fighterLoadout.shield,'aegis-s3');
 assert.match(q.el['vandul-countdown'].textContent,/Rift Rider · AUTOPILOT ENTRY/);
 assert.ok(p.y-p.r>q.inspect().camera.y+q.inspect().camera.h,'ship starts entirely below the viewport');
 const y=p.y,rockY=asteroids[0].y;
 q.key('keydown','KeyS');q.click('fire-button');q.step(40);q.key('keyup','KeyS');
 assert.equal(q.inspect().practiceShots,0);
 assert.ok(p.y<y,'autopilot flies north despite reverse input');
 assert.ok(asteroids[0].y>rockY&&arcadeRun.scroll>0,'world scroll moves the rocks south');
 const yPaused=p.y;
 q.key('keydown','KeyP');q.step(155);assert.equal(p.y,yPaused);
 q.choose('resume');q.hide(true);q.step(120);assert.equal(p.y,yPaused);
 q.hide(false);
 if(q.inspect().state==='pause')q.choose('resume');
 until(q,x=>x.arcadeRun.phase==='approach');
 assert.match(q.el['vandul-countdown'].textContent,/MANUAL FLIGHT.*Alien Swarm ahead/);
 assert.equal(q.inspect().vanduls.length,0);
 q.key('keydown','KeyD');q.step(35);q.key('keyup','KeyD');
 assert.ok(p.x>480,'manual trim is restored');
 q.key('keydown','KeyR');
 assert.ok(q.inspect().shieldHp>0,'shared fitted shield activates in combat');
 q.click('return-main-menu');assert.equal(q.inspect().state,'menu');
 assert.equal(q.inspect().arcadeRun,null);
 assert.deepEqual([...q.storage],saves);
 q.choose('practice');q.step(50);
 assert.equal(q.inspect().flightMode.id,'practice');
 assert.equal(q.inspect().arcadeRun,null);
 assert.equal(q.inspect().cones.length,8);
});

test('four forward swarms keep one ship and level; control stays manual after entry; victory restarts clean',()=>{
 const q=setup({initialHe3:null,pilotCredits:{recordEnemyKill:()=>assert.fail('campaign kill credit'),awardVictory:()=>assert.fail('campaign reward')}});
 q.menuAction('arcade');
 const {p,asteroids,arcadeRun,arcadeWaves}=q.inspect();
 p.hp=p.maxHp-4;
 const all=new Set();
 for(const [i,wave] of arcadeWaves.entries()){
  const s=until(q,x=>x.duelWave===i+1&&x.arcadeRun.phase==='combat'&&x.vanduls.length===wave.size);
  assert.equal(s.p,p);
  assert.equal(s.asteroids,asteroids);
  assert.equal(s.arcadeRun,arcadeRun);
  assert.equal(p.hp,p.maxHp-4);
  assert.equal(s.waveAdmitted,wave.size);
  assert.equal(s.flightMode.resolutePlan,undefined);
  assert.ok(s.vanduls.every(foe=>foe.y<s.p.y),'all enemies arrive from ahead');
  for(const v of [...s.vanduls]){
   assert.ok(!all.has(v));all.add(v);
   if(v.hp>0)shoot(q,v);
  }
  if(i<arcadeWaves.length-1){
   assert.equal(q.inspect().arcadeRun.phase,'approach');
   assert.equal(q.inspect().state,'play');
   assert.match(q.el['vandul-countdown'].textContent,/MANUAL FLIGHT/);
   assert.equal(q.inspect().vanduls.length,0);
  }
 }
 assert.equal(all.size,10);
 assert.equal(q.inspect().state,'complete');
 assert.match(q.el.overlay.innerHTML,/Sector cleared.*Restart Arcade/);
 q.choose('reset');
 const n=q.inspect();
 assert.equal(n.state,'arrive');assert.equal(n.arcadeRun.nextWave,1);
 assert.equal(n.arcadeRun.scroll,0);assert.equal(n.p.hp,n.p.maxHp);
 assert.notEqual(n.p,p);assert.equal(n.flightMode.resolutePlan,undefined);
 assert.equal(n.duelKills,0);assert.equal(n.vanduls.length,0);
});

test('flying north accelerates the scroll at the lead edge without hitting a wall',()=>{
 const q=setup();q.menuAction('arcade');
 const s=until(q,x=>x.arcadeRun.phase==='approach');
 Object.assign(s.p,{x:480,y:s.arena.top+254+s.p.r+4,vx:0,vy:-115,aim:-Math.PI/2});
 const hp=s.p.hp,distance=s.arcadeRun.scroll;
 q.key('keydown','KeyW');q.step(55);q.key('keyup','KeyW');
 assert.equal(s.p.hp,hp);
 assert.ok(s.p.vy<-30);
 assert.ok(s.arcadeRun.scroll-distance>59*.016*55+60);
 const wave=until(q,x=>x.vandul);
 assert.ok(wave.vandul.y<wave.p.y);
});

test('shared damage causes Arcade defeat and replay without Career repair or navigation',()=>{
 const destinations=[];
 const q=setup({address:{search:'',replace:x=>destinations.push(x)}});
 q.menuAction('arcade');
 const {p,vandul}=until(q,x=>x.vandul);
 p.hp=1;
 q.inspect().vandulLasers.push({x:p.x,y:p.y-29,vx:0,vy:1500,a:Math.PI/2,life:1,damage:8,owner:vandul});
 until(q,x=>x.state==='disabled',20);
 assert.match(q.el.overlay.innerHTML,/Rift Rider down.*Restart Arcade/);
 assert.deepEqual(destinations,[]);
 q.choose('reset');assert.equal(q.inspect().arcadeRun.nextWave,1);
 assert.equal(q.inspect().p.hp,q.inspect().p.maxHp);
});

test('Arcade uses trusted launch, existing music and weapon audio, and stops audio at menu',async()=>{
 const data=fs.readFileSync(path.join(__dirname,'../normal-flight-theme.m4a'));
 const q=setup({initialHe3:null,musicAsset:data,musicDuration:130,musicRoute:'./normal-flight-theme.m4a',musicFetch:async()=>({ok:true,arrayBuffer:async()=>Uint8Array.from(data).buffer})});
 assert.equal(q.graphs.length,0);
 q.menuAction('arcade');await tick();
 assert.equal(q.musicVoices.length,1);
 const music=q.musicVoices[0];
 until(q,x=>x.vandul);
 q.click('fire-button');
 assert.equal(q.inspect().practiceShots,1);
 assert.ok(q.played.some(c=>/^(blaster|ballistic):\d+$/.test(c)),'recorded weapon sound joins the running mix');
 assert.equal(q.musicVoices.length,1,'the music is continuous through handoff');
 q.click('return-main-menu');assert.equal(music.disconnected,true);
});
