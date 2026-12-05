'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {setup,tick}=require('./ballistic.test.cjs');

function until(q,predicate,frames=3600){
 for(let n=0;n<frames;n++){const state=q.inspect();if(predicate(state))return state;q.step();}
 assert.fail('Timed out: '+q.el['vandul-countdown'].textContent+' '+JSON.stringify([q.inspect().state,q.inspect().p.x,q.inspect().p.y,q.inspect().p.hp,q.inspect().arcadeRun?.gap?.y]));
}
function assertStageFlight(q,destination){
 const from=until(q,x=>x.arcadeRun.phase===destination+'-transit');
 const {x,y}=from.camera,launchY=from.p.y,scroll=from.arcadeRun.scroll;
 const leaving=until(q,v=>v.arcadeRun.phase===destination+'-transit'&&v.p.y<v.camera.y);
 assert.equal(leaving.camera.x,x);assert.equal(leaving.camera.y,y);
 assert.ok(leaving.p.y<launchY&&leaving.p.mainThrustActive);
 assert.ok(leaving.arcadeRun.scroll>scroll,'the stars keep moving during departure');
 const arrived=until(q,v=>v.arcadeRun.phase==='edge-arrival');
 const entryY=arrived.p.y,entryCamera=arrived.camera;
 assert.equal(arrived.arcadeRun.edgeFlight.next,destination);
 assert.ok(entryY>entryCamera.y+entryCamera.h+arrived.p.r,'fighter starts fully below the viewport');
 const crossing=until(q,v=>v.arcadeRun.phase==='edge-arrival'&&v.p.y<v.camera.y+v.camera.h-v.p.r);
 assert.equal(crossing.camera.y,entryCamera.y);
 assert.ok(crossing.p.y<entryY&&crossing.p.mainThrustActive,'fighter visibly flies north through the bottom edge');
 assert.equal(crossing.vanduls.length,0,'no enemy enters during the handoff');
}
function shoot(q,target){
 // Place the combatants in a clear firing lane; damage and wave completion
 // still come from the normal fire button and swept projectile simulation.
 const s=q.inspect();
 for(const [i,v] of s.vanduls.entries())if(v!==target)
  Object.assign(v,{x:632,y:562+i*79,vx:0,vy:0,nextLaser:1e4,nextDriveBy:1e4});
 const testLane=['gaps','stargate'].includes(s.arcadeRun.phase)?
  [900,1080,680,1200,550].flatMap(y=>[480,320,620,185,760].map(x=>({x,y}))).find(({x,y})=>
   [...s.asteroids,...s.activeWrecks.flatMap(w=>w.bodies),...s.formationEscorts].every(a=>Math.hypot(a.x-x,a.y-Math.max(y-115,Math.min(y+42,a.y)))>(a.r??28)+49)):
  {x:480,y:900};
 assert.ok(testLane,'fixture has a clear firing lane');
 const {x,y}=testLane;
 Object.assign(target,{x,y:y-80,vx:0,vy:0,hp:1,nextLaser:1e4,nextDriveBy:1e4});
 // This fixture relocates a live target out of its authored spawn animation.
 delete target.gateLaunch;
 Object.assign(s.p,{x,y,aim:-Math.PI/2,vx:0,vy:0});
 const before=s.practiceShots;
 q.click('fire-button');
 until(q,x=>x.practiceShots>before&&target.hp===0,32);
 q.step(22);
}

test('Arcade opening plays all four supplied takes with their captions before the title',async()=>{
 const voiceAssets=[[1,5.565],[2,1.646],[3,5.068],[4,3.317]].map(([n,duration])=>{
  const id='ARC-VO-0'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({voiceAssets,canvasBox:{width:390,height:720}});
 q.menuAction('arcade');await tick();await tick();
 until(q,()=>q.recordedVoices.length===1);
 assert.match(q.el['wing-radio-caption'].textContent,/northbound patrol went silent/);
 assert.equal(q.recordedVoices[0].source.buffer.name,'ARC-VO-01');
 assert.equal(q.el['wing-radio'].dataset.recorded,'true','visible UI contracts only for a real playback');
 assert.ok(q.recordedVoices[0].duration>5.35);
 until(q,()=>q.recordedVoices.length===2);
 assert.match(q.el['wing-radio-caption'].textContent,/What’s the job/);
 assert.equal(q.recordedVoices[1].source.buffer.name,'ARC-VO-02');
 assert.equal(q.recordedVoices[1].offset,.125);
 until(q,()=>q.recordedVoices.length===3);
 assert.match(q.el['wing-radio-caption'].textContent,/patrol’s last beacon/);
 assert.equal(q.recordedVoices[2].source.buffer.name,'ARC-VO-03');
 assert.ok(q.recordedVoices[2].duration>4.80);
 until(q,()=>q.recordedVoices.length===4);
 assert.match(q.el['wing-radio-caption'].textContent,/get it over and done with/);
 assert.equal(q.recordedVoices[3].source.buffer.name,'ARC-VO-04');
 assert.equal(q.recordedVoices[3].offset,.17);
 assert.ok(q.recordedVoices[3].duration>2.90);
 assert.equal(q.el['arcade-opening-logo'].hidden,true);
 until(q,()=>!q.el['arcade-opening-logo'].hidden);
 assert.equal(q.recordedVoices.length,4);
 assert.equal(q.el['wing-radio'].dataset.recorded,undefined);
 assert.ok(q.recordedVoices.every(v=>v.source.disconnected));
});

test('Scout regroup plays both supplied takes and uses the large comms portrait',async()=>{
 const voiceAssets=[[5,1.725],[6,2.926]].map(([n,duration])=>{
  const id='ARC-VO-0'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({voiceAssets});
 q.menuAction('arcade');await tick();await tick();
 for(const wave of [1,2]){
  const s=until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===wave&&x.vanduls.length===wave);
  for(const v of [...s.vanduls])shoot(q,v);
 }
 until(q,()=>q.recordedVoices.length===1);
 assert.match(q.el['wing-radio-caption'].textContent,/A piece of cake/);
 assert.equal(q.el['wing-radio'].dataset.recorded,'true');
 assert.equal(q.recordedVoices[0].source.buffer.name,'ARC-VO-05');
 until(q,()=>q.recordedVoices.length===2);
 assert.match(q.el['wing-radio-caption'].textContent,/More contacts dead ahead/);
 assert.equal(q.el['wing-radio'].dataset.recorded,'true');
 assert.equal(q.recordedVoices[1].source.buffer.name,'ARC-VO-06');
});

test('Recorded Resolute distress calls are decoded before Wave 1 on a cold launch and play in the Mayday scene',async()=>{
 const voiceAssets=[[7, 4.2067], [8, 1.1504], [9, 4.285]].map(([n,duration])=>{
  const id='ARC-VO-0'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({voiceAssets});
 q.menuAction('arcade');await tick();await tick();
 assert.ok(voiceAssets.every(x=>q.decodes.some(d=>d.name===x.id)),'Mayday takes decode during opening');
 for(const wave of [1,2,3]){
  const s=until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===wave&&x.vanduls.length===wave);
  for(const v of [...s.vanduls])shoot(q,v);
 }
 for(const [i,clip] of voiceAssets.entries()){
  const take=until(q,()=>q.recordedVoices.length===i+1);
  assert.equal(take.arcadeRun.phase,'rescue-rest');
  assert.equal(q.recordedVoices[i].source.buffer.name,clip.id);
  assert.equal(q.el['wing-radio'].dataset.recorded,'true');
 }
 const first=q.recordedVoices[0].source;
 assert.equal(first.buffer.name,'ARC-VO-07');
 assert.ok(q.recordedVoices[2].duration>3.90,'Bishop’s complete rescue order plays');
 assert.ok(q.recordedVoices[0].duration>=4,'Naomi’s whole call fits');
 until(q,x=>x.arcadeRun.phase==='rescue-transit');
 assert.ok(q.recordedVoices.every(x=>x.source.disconnected));
});

test('Resolute reveal and contact voices preload during distress and play with large portraits',async()=>{
 const voiceAssets=[[53, 3.553], [54, 4.5201], [55, 1.9601]].map(([n,duration])=>{
  const id='ARC-VO-'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({voiceAssets});
 q.menuAction('arcade');await tick();
 for(const wave of [1,2,3]){
  const s=until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===wave&&x.vanduls.length===wave);
  for(const v of [...s.vanduls])shoot(q,v);
 }
 until(q,()=>q.inspect().arcadeRun.phase==='rescue-rest');
 await tick();await tick();
 assert.ok(voiceAssets.every(x=>q.decodes.some(d=>d.name===x.id)));
 for(const [i,clip] of voiceAssets.entries()){
  const x=until(q,()=>q.recordedVoices.length===i+1);
  assert.equal(x.arcadeRun.phase,clip.id==='ARC-VO-53'?'rescue-reveal':'combat');
  assert.equal(q.recordedVoices[i].source.buffer.name,clip.id);
  assert.equal(q.el['wing-radio'].dataset.recorded,'true');
  assert.ok(q.recordedVoices[i].duration>clip.duration-.65,'recording plays through with edge silence trimmed');
 }
});

test('Recorded docking, hangar and repair calls preload before Wave 4 and play aboard Resolute',async()=>{
 const voiceAssets=[[10, 3.5536], [11, 2.1952], [12, 1.9601], [13, 2.352], [14, 4.5985], [15, 3.9716], [16, 3.632], [17, 4.5985], [18, 2.352]].map(([n,duration])=>{
  const id='ARC-VO-'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({voiceAssets,fieldSeed:2713});
 q.menuAction('arcade');await tick();
 for(const wave of [1,2,3,4]){
  const s=until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===wave&&x.vanduls.length===(wave===4?3:wave));
  for(const v of [...s.vanduls])shoot(q,v);
  if(wave===3){await tick();await tick();assert.ok(voiceAssets.every(x=>q.decodes.some(d=>d.name===x.id)));}
 }
 let docked=false;
 for(const [i,clip] of voiceAssets.filter(clip=>clip.id!=='ARC-VO-18').entries()){
  if(clip.id!=='ARC-VO-10'&&!docked){
   docked=true;
   until(q,x=>x.arcadeRun.phase==='dock-ready');q.click('arcade-dock-action');
  }
  const heard=until(q,()=>q.recordedVoices.filter(v=>v.source.buffer.name!=='ARC-VO-18').length===i+1);
  assert.equal(heard.arcadeRun.phase,clip.id==='ARC-VO-10'?'fifth-rest':Number(clip.id.slice(-2))<=13?'bay-cutaway':clip.id==='ARC-VO-17'?'turret-rest':'combat');
  if(['ARC-VO-13','ARC-VO-16'].includes(clip.id))assert.match(q.el['wing-radio-deck-chief'].getAttribute('src'),/sato-deck-control/);
  if(clip.id==='ARC-VO-17')assert.match(q.el['wing-radio-mechanic'].getAttribute('src'),/resolute-mechanic-comms/);
  const heardClip=q.recordedVoices.filter(v=>v.source.buffer.name!=='ARC-VO-18')[i];
  assert.equal(heardClip.source.buffer.name,clip.id);
  assert.equal(q.el['wing-radio'].dataset.recorded,'true');
  assert.ok(heardClip.duration>clip.duration-.7);
  assert.equal(q.el['arcade-dock-action'].hidden,true);
 }
 until(q,x=>x.arcadeRun.onTurret&&q.recordedVoices.every(v=>v.source.disconnected));
 const order=q.recordedVoices.map(v=>v.source.buffer.name);
 assert.equal(order.filter(id=>id==='ARC-VO-18').length,1,'radar call plays once');
 assert.ok(order.indexOf('ARC-VO-14')<order.indexOf('ARC-VO-18')&&order.indexOf('ARC-VO-18')<order.indexOf('ARC-VO-15'),'radar call uses an open beat between repair lines');
});

test('Arcade Pegasus has depth haze in the wide opening; foreground stays unfiltered',()=>{
 const q=setup({canvasBox:{width:390,height:720},flarePaint:[]});
 q.menuAction('arcade');q.step(12);
 const blueWash=()=>q.radialPaint.filter(paint=>paint.stops[0]==='#6cb1cd35');
 assert.equal(q.inspect().arcadeRun.phase,'ingress');
 assert.ok(q.inspect().camera.zoom<=.9);
 assert.ok(blueWash().length>0,'the carrier wash is drawn on a narrow screen');
 const source=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
 const draw=source.slice(source.indexOf('function draw(t){'));
 assert.ok(draw.indexOf('paintArcadePegasus(t,camera);')<draw.indexOf('paintAsteroid(asteroid)'),'foreground rocks draw after the wash');
 assert.doesNotMatch(source.slice(source.indexOf('function paintArcadePegasus('),source.indexOf('const arcadeRockPivots=')),/filter|blur/);
 until(q,x=>x.arcadeRun.phase==='approach'); const after=blueWash().length;
 q.step(10);assert.equal(blueWash().length,after,'wash ends when the carrier leaves the scene');
});
test('existing main menu starts a supplied Rift Rider run without an account or saves',async()=>{
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
 assert.match(html,/<button[^>]+data-rift="arcade"[^>]*><span>Arcade Mode<\/span>/);
 assert.match(html,/id="main-menu-carrier"/);
 assert.match(html,/id="hangar-simulator"/);
 const q=setup({initialHe3:null});
 const saves=[...q.storage];q.menuAction('arcade');await tick();
 assert.equal(q.el['main-menu'].hidden,true);
 assert.equal(q.el['arena-screen'].hidden,false);
 assert.equal(q.el['move-pad'].dataset.arcade,'true');
 assert.match(html,/#move-pad\[data-arcade\].*data-move="w".*data-move="e".*display:none/);
 const {p,asteroids,arcadeRun,flightMode}=q.inspect();
 assert.equal(flightMode.id,'arcade');
 assert.equal(flightMode.credits,false);
 assert.equal(flightMode.quest,null);
 assert.ok(flightMode.loaner);
 assert.ok(p.he3>0);
 assert.equal(p.maxHp,30);assert.equal(p.hp,30);
 assert.equal(q.inspect().arena.right-q.inspect().arena.left,848);
 assert.ok(q.inspect().camera.zoom<=.9,'opening camera frames the carrier');
 const source=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
 const carrierOpen=source.slice(source.indexOf('function paintArcadePegasus('),source.indexOf('const arcadeRockPivots='));
 assert.doesNotMatch(carrierOpen,/fillRect|strokeRect/,'no drawn box overlays the Pegasus deck');
 const painter=source.slice(source.indexOf('function paintHover('),source.indexOf('function paintFieldDebris('));
 assert.doesNotMatch(painter,/arcade.*(?:Size|Zoom)/i,'the player art has no Arcade-only size');

 assert.deepEqual(Array.from(['drive','generator','storage','shield'],slot=>p.flightModules[slot].id),
  ['rifter-engine','rifter-regenerator','rifter-cell','rifter-shield']);
 assert.deepEqual(Array.from(['drive','generator','storage','shield'],slot=>p.flightModules[slot].name),
  ['Rifter Engine','Rifter Regenerator','Rifter Cell','Rifter Shield']);
 assert.deepEqual(Array.from(['primary','secondary'],slot=>p.flightModules[slot].id),['blaster','ballistic']);
 assert.equal(p.flightModules.storage.spec.capacityHe3,1000);
 assert.equal(p.flightModules.generator.spec.he3PerSecond,2);
 assert.match(q.el['vandul-countdown'].textContent,/RIFT-3 · AUTOPILOT ENTRY/);
 assert.equal(p.arcadeDockScale,.33,'Rider starts on a Pegasus pad');
 const pad=arcadeRun.pegasusLaunch;
 assert.equal(p.x,pad.carrierX+pad.pad[0]*pad.hullScale);
 assert.equal(p.y,pad.carrierY+pad.pad[1]*pad.hullScale);
 assert.equal(q.el['arcade-opening-logo'].hidden,true);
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
 // After 40 active frames, advance to just before the five-second carrier lead-in ends.
 q.step(250);
 const approachPad=arcadeRun.pegasusLaunch;
 assert.equal(arcadeRun.phase,'ingress');
 assert.equal(p.arcadeDockScale,.33);
 assert.equal(p.x,approachPad.carrierX+approachPad.pad[0]*approachPad.hullScale,'Rider stays on the pad through the lead-in');
 assert.ok(approachPad.carrierY<pad.carrierY,'Pegasus keeps moving during its lead-in');
 q.step(102);
 const liftPose=arcadeRun.pegasusLaunch;
 assert.equal(arcadeRun.phase,'ingress','liftoff is a separate visible beat');
 assert.ok(p.x<liftPose.carrierX+liftPose.pad[0]*liftPose.hullScale,'the fighter glides off the port pad');
 assert.ok(p.arcadeDockScale<1,'Rider is not full-size mid-liftoff');
 assert.equal(q.el['wing-radio'].hidden,false,'the briefing starts aboard Pegasus');
 assert.equal(q.el['wing-radio'].dataset.speaker,'bishop');
 assert.match(q.el['wing-radio-caption'].textContent,/unknown ship entered New Sol.*northbound patrol/);
 assert.equal(q.el['wing-radio'].dataset.recorded,undefined,'unavailable take keeps the caption box');
 assert.match(q.el['wing-radio-bishop'].getAttribute('src'),/bishop-anime\.webp/);
 until(q,()=>!q.el['wing-radio'].hidden&&/What’s the job/.test(q.el['wing-radio-caption'].textContent));
 assert.match(q.el['wing-radio-contractor'].getAttribute('src'),/rift-rider-centered-comms/);
 until(q,x=>x.arcadeRun.phase==='warmup');
 assert.match(q.el['vandul-countdown'].textContent,/AUTOPILOT.*Stage 1 in/);
 assert.equal(p.arcadeDockScale,1);
 assert.equal(q.inspect().camera.zoom,1.23,'the fighter returns to normal Arcade framing');
 const warmY=p.y,warmX=p.x;
 assert.equal(q.el['flight-deck'].inert,false,'Fire is reachable by touch');
 assert.equal(q.rack.inert,false,'the weapon tiles are reachable by touch');
 assert.equal(q.el['move-pad'].inert,true,'autopilot keeps thrust and strafe');
 assert.equal(q.el['aim-pad'].inert,true,'autopilot keeps heading');
 q.key('keydown','KeyD');q.step(45);q.key('keyup','KeyD');
 assert.ok(p.y<warmY,'ship flies on its own during the briefing');
 assert.equal(p.x,warmX,'autopilot ignores strafe input');
 q.click('fire-button');
 assert.ok(q.inspect().practiceShots>0,'Fire launches a normal shot during the briefing');
 const openingShot=q.inspect().shots.at(-1),shotY=openingShot.y;
 q.step(4);
 assert.ok(openingShot.y<shotY,'opening projectiles advance during autopilot');
 assert.equal(q.inspect().vanduls.length,0);
 assert.equal(q.el['arcade-opening-logo'].hidden,true,'title waits while autopilot begins');
 until(q,()=>!q.el['wing-radio'].hidden&&/patrol’s last beacon/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(q.el['wing-radio'].dataset.speaker,'bishop');
 assert.equal(q.inspect().vanduls.length,0);
 const beforeTap=q.inspect().practiceShots;
 q.click('gun-blaster',{detail:1,pointerType:'touch'});
 q.click('gun-blaster',{detail:1,pointerType:'touch'});
 assert.equal(q.inspect().burstModes.blaster,true,'double-tap readies burst during Bishop’s radio');
 assert.equal(q.inspect().practiceShots,beforeTap,'arming does not fire');
 until(q,()=>!q.el['wing-radio'].hidden&&/Let’s get it over and done with/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(q.el['wing-radio'].dataset.speaker,'contractor');
 assert.equal(q.el['arcade-opening-logo'].hidden,true);
 until(q,()=>!q.el['arcade-opening-logo'].hidden);
 assert.equal(q.el['wing-radio'].hidden,true,'Rift Rider finishes before the title');
 assert.equal(q.inspect().vanduls.length,0);
 until(q,x=>x.arcadeRun.until<.12);
 q.click('fire-button');
 assert.ok(q.inspect().fireBurst,'a burst can start before the handoff');
 until(q,x=>x.arcadeRun.phase==='approach');
 assert.equal(q.inspect().burstModes.blaster,true,'burst selection survives handoff');
 assert.ok(q.inspect().fireBurst,'an in-progress burst survives handoff');
 assert.equal(q.el['aim-pad'].inert,false,'manual heading unlocked in approach');
 assert.equal(q.el['arcade-opening-logo'].hidden,true);
 assert.equal(q.el['wing-radio'].hidden,true);
 assert.match(q.el['vandul-countdown'].textContent,/TEST FLIGHT.*First enemy in 8s/);
 assert.equal(q.el['arcade-wave-banner'].hidden,false);
 assert.equal(q.el['arcade-wave-banner'].textContent,'Wave 1 · First contact');
 const centerX=p.x;
 p.x=q.inspect().arena.left+30;const leftView=q.inspect().camera.x;
 p.x=q.inspect().arena.right-30;const rightView=q.inspect().camera.x;
 p.x=centerX;
 assert.ok(rightView-leftView>400,'Close camera follows the fighter across the wide field');
 assert.equal(q.inspect().vanduls.length,0);
 q.key('keydown','KeyD');q.step(35);q.key('keyup','KeyD');
 assert.ok(p.x>480,'manual trim is restored');
 const testSeconds=q.inspect().arcadeRun.until;
 assert.ok(testSeconds>7);
 const nearContact=until(q,x=>x.arcadeRun.until<.08);
 assert.equal(nearContact.arcadeRun.phase,'approach');
 assert.equal(nearContact.vanduls.length,0,'no hostiles enter during the eight-second test flight');
 const firstContact=until(q,x=>x.vanduls.length>0);
 assert.equal(firstContact.duelWave,1);
 q.key('keydown','KeyR');
 assert.ok(q.inspect().shieldHp>0,'shared fitted shield activates in combat');
 q.click('return-main-menu');assert.equal(q.inspect().state,'menu');
 assert.equal(q.inspect().arcadeRun,null);
 assert.deepEqual([...q.storage],saves);
 q.choose('practice');q.step(50);
 assert.equal(q.inspect().flightMode.id,'practice');
 assert.equal(q.inspect().arcadeRun,null);
 assert.equal(q.inspect().cones.length,8);
 assert.equal(q.el['move-pad'].dataset.arcade,undefined);
 assert.equal(q.inspect().p.maxHp,20,"the HP boost is scoped to Arcade");
});

test('all three Arcade stages share the same fitted ship across sectors; victory restarts clean',async()=>{
 const aimPaint=[],pegasusDoorPaint=[];
 const radarDurations={19:1.882,20:2.847313,21:3.317500};
 const radarIds=[19, 20, 21];
 const repairTakes=[[56, 4.5201], [57, 1.8034], [58, 4.6769]];
 const bisonTakes=[[22, 3.0051], [23, 3.4752], [24, 4.1283]];
 const launchTakes=[[25, 3.632], [26, 3.7887]];
 const wreckTakes=[[27, 1.4116], [28, 2.5088], [29, 3.0834], [30, 4.3634], [62, 4.3634], [31, 2.5871]];
 const caveTakes=[[32, 4.5201], [33, 1.4899], [34, 1.5683]];
 const cacheTakes=[[35, 4.6769], [36, 3.3969]];
 const rallyTakes=[[37, 3.7104], [38, 3.3969], [39, 4.3634], [40, 1.5683]];
 const corvetteTakes=[[63, 2.1952], [41, 3.0051]];
 const wingTakes=[[59, 2.6916], [60, 2.9267], [61, 2.352]];
 const gateTakes=[[42, 4.5201], [43, 4.6769], [44, 2.2736], [45, 2.5871], [46, 3.4752], [47, 3.0051]];
 const homeTakes=[[48, 4.9904], [49, 6.3487], [50, 1.4899], [51, 3.4752], [52, 2.4304]];
 const voiceAssets=[...radarIds.map(n=>[n,radarDurations[n]]),...repairTakes,...bisonTakes,...launchTakes,...wreckTakes,...caveTakes,...cacheTakes,...rallyTakes,...corvetteTakes,...wingTakes,...gateTakes,...homeTakes].map(([n,duration])=>{
  const id='ARC-VO-'+n,file='arcade-audio/'+id+'.mp3';
  return {id,route:'./'+file,duration,data:fs.readFileSync(path.join(__dirname,'..',file))};
 });
 const q=setup({initialHe3:null,fieldSeed:2713,loadFighters:true,aimPaint,voiceAssets,pegasusDoorPaint,sprite:true,echoAsset:Buffer.from("fixture echo"),pilotCredits:{recordEnemyKill:()=>assert.fail('campaign kill credit'),awardVictory:()=>assert.fail('campaign reward')}});
 q.menuAction('arcade');await tick();
 const {p,asteroids,arcadeRun,arcadeWaves}=q.inspect();
 p.hp=p.maxHp-4;arcadeRun.repairWait=1e6;
 assert.deepEqual(Array.from(arcadeWaves,w=>[w.stage,w.wave,w.size]),[[1,1,1],[1,2,2],[2,1,3],[2,2,3],[2,3,4],[2,4,4],[2,5,6],[2,6,7]]);
 assert.ok(arcadeWaves[1].hp<arcadeWaves[2].hp);
 assert.ok(arcadeWaves[1].grace>arcadeWaves[2].grace);
 const all=new Set();let boardedCraft,repairAt=0,repairLine=false,rookLine=false;
 for(const [i,wave] of arcadeWaves.entries()){
  const incoming=new Set();
  const readyAt=i?arcadeRun.waveReadyAt:0;
  if(i)assert.ok(readyAt>0,'the next wave has a regroup deadline');
  const previousY=new Map();let lastEntryAt=-Infinity,heardLore=false;
  const s=until(q,x=>{
   if(x.duelWave!==i+1||x.arcadeRun.phase!=='combat')return false;
   if(!q.el['wing-radio'].hidden&&((i===3&&/I asked for the Bison fighters|Mine still flies/.test(q.el['wing-radio-caption'].textContent))||
      (i===5&&/built to explore New Sol|Can you keep her flying|Parts are cheap/.test(q.el['wing-radio-caption'].textContent)))){
    heardLore=true;
    assert.ok(x.vanduls.some(ship=>ship.hp>0&&!ship.arcadeEntry));
    assert.equal(q.el['fire-button'].disabled,false);
   }
   if(i>=4){
    if(x.elapsed-repairAt<1.30)assert.equal(p.hp,18,'repair cannot tick instantly');
    if(!q.el['wing-radio'].hidden){
     rookLine ||= /ambush/.test(q.el['wing-radio-caption'].textContent);
     repairLine ||= /hurry up with my ship/.test(q.el['wing-radio-caption'].textContent);
    }
   }
   for(const foe of x.vanduls)if(!incoming.has(foe)){
    assert.ok(x.elapsed>=readyAt-1e-8,'no fighter spawns before its regroup deadline '+JSON.stringify([i,x.elapsed,readyAt]));
    assert.ok(foe.y+foe.r*2<x.camera.y,'every fighter first appears wholly above the camera');
    assert.ok(x.p.y-foe.y>=419,'enemies and Rider start well apart');
    if(i>=3){
     assert.ok(foe.y+foe.r*2<x.arcadeRun.rescue.craft.y-x.resoluteFlightLength*.5-240,'nothing spawns alongside Resolute');
     assert.ok(foe.arcadeEntrySpeed>=78&&foe.arcadeEntrySpeed<98,'measured entry speed');
     assert.ok(i===7?foe.arcadeAttackGrace>=2.7&&foe.arcadeAttackGrace<3.4:foe.arcadeAttackGrace>=3.8&&foe.arcadeAttackGrace<5.4,'post-entry fire warning');
     assert.ok(x.elapsed-lastEntryAt>=(i===7?1.54:i===5?1.94:2.44),'entrances are individually spaced');
     lastEntryAt=x.elapsed;
    }
    assert.ok(!all.has(foe));all.add(foe);incoming.add(foe);
   }
   for(const foe of x.vanduls)if(foe.arcadeEntry){
    assert.ok(foe.y>=(previousY.get(foe)??-Infinity),'each entrance moves down continuously');
    previousY.set(foe,foe.y);
   }
   return incoming.size===wave.size&&x.vanduls.every(foe=>!foe.arcadeEntry);
  });
  if(i===3){await tick();await tick();}
  assert.ok(q.el['vandul-countdown'].textContent.includes(i>=4?'Wave '+(i+1)+' · Resolute defence':i===3?'Wave 4 · Resolute rescue':['Wave 1 · First contact','Wave 2 · Flanking pair','Wave 3 · Belt scouts'][i]));
  if(i===4){assert.ok(rookLine,'the expedition story is told on the turret');assert.ok(p.hp>18);assert.ok(arcadeRun.resoluteWing.some(w=>w.repair>.46));}
  assert.equal(s.p,p);
  if(i<3)assert.equal(s.asteroids,asteroids);
  else{assert.equal(s.arcadeRun.sector,'resolute');assert.notEqual(s.asteroids,asteroids);if(i<7)assert.equal(s.asteroids.length,0);}
  assert.equal(s.arcadeRun,arcadeRun);
  if(i<4)assert.ok(p.hp>0&&p.hp<=p.maxHp-4);else assert.ok(p.hp>=19&&p.hp<=p.maxHp);
  assert.equal(s.waveAdmitted,wave.size);
  assert.equal(s.flightMode.resolutePlan,undefined);
  if(i===3){
   assert.ok(arcadeRun.rescue.craft.resoluteCombat);
   const shelf=q.sprites.find(image=>image.src?.endsWith('fleet-backdrop-ice-shelf.webp'));
   assert.ok(shelf);Object.assign(shelf,{complete:true,naturalWidth:1220,naturalHeight:813});
   q.spriteFrames.length=0;q.step(2);
   assert.ok(q.spriteFrames.some(frame=>frame.asset===shelf),'the cold shelf is part of actual Resolute rendering');
   assert.ok(arcadeRun.rescue.craft.hp<arcadeRun.rescue.craft.maxHp);
   assert.equal(s.formationEscorts.length,0,'Rider alone responds');
   assert.ok(s.vanduls.every(foe=>foe.arcadeRescue));
   assert.match(q.el['vandul-countdown'].textContent,/Help the Resolute.*Varuk/);
   const line=heardLore?s:until(q,()=>!q.el['wing-radio'].hidden&&/I asked for the Bison fighters|Mine still flies/.test(q.el['wing-radio-caption'].textContent));
   assert.equal(line.arcadeRun.phase,'combat');
   assert.ok(line.vanduls.some(ship=>ship.hp>0&&!ship.arcadeEntry));
   assert.equal(q.el['fire-button'].disabled,false);
  }
  if(i>=4){
   const craft=arcadeRun.rescue.craft;
   if(i===4)boardedCraft=craft;else assert.equal(craft,boardedCraft);
   assert.equal(arcadeRun.onTurret,true);
   if(radarIds.includes(i+14)){
    const id='ARC-VO-'+(i+14);
    assert.ok(q.decodes.some(d=>d.name===id),'radar call was decoded before the wave');
    assert.ok(q.recordedVoices.some(v=>v.source.buffer.name===id),id+' played during its own wave');
   }
   if(i===5){
    const talk=heardLore?s:until(q,()=>!q.el['wing-radio'].hidden&&/built to explore New Sol|Can you keep her flying|Parts are cheap/.test(q.el['wing-radio-caption'].textContent));
    for(const [n] of repairTakes){
     const id='ARC-VO-'+n;
     assert.ok(q.decodes.some(d=>d.name===id),'repair dialogue preloaded');
     until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name===id));
     assert.equal(q.inspect().duelWave,6);
    }
    assert.equal(talk.arcadeRun.phase,'combat');
    assert.ok(talk.vanduls.some(ship=>ship.hp>0&&!ship.arcadeEntry));
    assert.equal(q.el['fire-button'].disabled,false);
   }
   assert.equal(s.formationEscorts.length,i===7?1:0);
   if(i===7){
    assert.ok(s.formationEscorts[0].arcadeTurretCover,'one repaired Bison joins the final defence wave');
    assert.ok(arcadeRun.bisonCoverShots>0,'Bison One fires real support shots');
    assert.equal([...incoming].filter(foe=>foe.arcadeAmbusher).length,3,'the ambush has three designated pursuers');
    assert.equal([...incoming].filter(foe=>foe.arcadeRockAmbusher).length,1,'only one pursuer can duck behind a rock');
    assert.equal([...incoming].filter(foe=>!foe.arcadeAmbusher).length,4,'four more fighters pressure the Resolute');
    assert.ok(arcadeRun.bisonFightingCall,'the pursuit triggers a real combat radio call');
    for(const [n] of bisonTakes){
     const id='ARC-VO-'+n;
     assert.ok(q.decodes.some(d=>d.name===id),'Bison One calls preloaded');
     until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name===id));
     assert.equal(q.inspect().duelWave,8);
    }
    const bisonCalls=q.recordedVoices.filter(v=>bisonTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
    assert.deepEqual(bisonCalls.map(v=>v.source.buffer.name),bisonTakes.map(([n])=>'ARC-VO-'+n));
   }
   assert.equal(q.el['fire-button'].textContent,'FIRE CANNON');
   assert.equal(q.el['fire-button'].disabled,false);
   assert.equal(q.el['arena-screen'].dataset.arcadeTurret,'true');
   assert.ok(Math.abs(s.camera.zoom-1.24)<1e-8,'compact turret view brings the corvette slightly closer');
   assert.equal(s.arcadeTurretFighterScale(),.89);
   assert.ok(s.camera.zoom*s.arcadeTurretFighterScale()<1.18,'fighters still read slightly smaller on screen');
   const side=i>=5?1:-1;
   if(i===5){
    const ready=arcadeRun.turretReadyAt;
    assert.match(q.el['arcade-turret-switch'].textContent,/right turret/);
    q.click('arcade-turret-switch');
    assert.equal(arcadeRun.turretReadyAt,ready,'switching does not bypass the cooldown');
    assert.match(q.el['arcade-turret-switch'].textContent,/left turret/);
    q.step(30);
   }
   const view=q.inspect().camera,hullFraction=(craft.x-view.x)/view.w;
   assert.ok(side===-1?hullFraction>.68&&hullFraction<.9:hullFraction>.10&&hullFraction<.32,
    'hull fraction '+JSON.stringify([i,side,hullFraction,view,craft.x,craft.heading]));
   const pivot=q.inspect().arcadeCannonPivot();
   assert.ok(pivot.y>view.y+view.h*.48&&pivot.y<view.y+view.h*.78,'camera keeps the selected gun visible even at lower bearings');
   assert.equal(q.el['move-pad'].inert,true);
   q.key('keydown','KeyE'); q.key('keyup','KeyE');
   assert.equal(q.el['fire-button'].textContent,'FIRE CANNON');
   const defenceEnemies=[...s.vanduls];
   const y=craft.y,x=craft.x;
   aimPaint.length=0;q.step(14);
   assert.ok(Math.hypot(craft.x-x,craft.y-y)>.01&&Math.hypot(craft.x-x,craft.y-y)<17,'the corvette stays in motion through turret waves');
   assert.ok(Math.abs(craft.y-y)<12,'Resolute travels continuously on its own wider course');
   assert.equal(p.x,craft.x);
   assert.equal(p.y,craft.y);
   let turretHits=0;
   for(const foe of defenceEnemies){
    if(foe.hp<=0)continue;
    for(const [j,v] of q.inspect().vanduls.entries()){
     Object.assign(v,{hp:1,nextLaser:1e4,nextDriveBy:1e4,vx:0,vy:0});
     if(v!==foe)Object.assign(v,{x:craft.x-side*(165+j*16),y:craft.y+155+j*18});
    }
    if(i===7)for(const rock of q.inspect().asteroids)rock.x=side===1?q.inspect().arena.left+rock.r:q.inspect().arena.right-rock.r;
    until(q,x=>x.elapsed>=arcadeRun.turretReadyAt||x.arcadeRun.phase!=='combat',180);
    if(foe.hp<=0||arcadeRun.phase!=='combat')continue;
    p.aim=craft.heading+(i===6?side*170:-side*45)*Math.PI/180-Math.PI/2;
    aimPaint.length=0;q.step();
    const notesBefore=q.fallbackNotes.length;
    q.click('fire-button');
    const cannonBolts=q.inspect().shots.filter(b=>b.arcadeTurretShot).slice(-2);
    const bolt=cannonBolts.at(-1);
    assert.ok(bolt&&bolt.owner===craft,'player uses a real Resolute shell '+JSON.stringify([arcadeRun.phase,craft.hp,arcadeRun.onTurret,q.inspect().elapsed,arcadeRun.turretReadyAt,q.inspect().vanduls.length]));
    assert.equal(cannonBolts.length,2);
    const expectedYaw=(i===6?145:12)*side;
    const boundary=craft.heading+(expectedYaw-90)*Math.PI/180;
    assert.ok(cannonBolts.every(b=>b.resoluteMount===(side===1?'starboard-forward':'port-forward')));
    assert.ok(cannonBolts.every(b=>Math.abs(Math.atan2(Math.sin(b.a-boundary),Math.cos(b.a-boundary)))<.10),'both rounds stay on the selected outer side when commanded toward the hull or past the limit');
    if(i===4&&!turretHits)assert.ok(q.fallbackNotes.slice(notesBefore).some(n=>n.type==='sine'&&n.frequency.sets[0]?.[0]===148),'the manual cannon adds bass on firing');
    if(!turretHits){
     const ring=aimPaint.findLast(a=>a.color==='#ffe0aa'&&a.r===6);
     const centerX=(cannonBolts[0].x+bolt.x)*.5,centerY=(cannonBolts[0].y+bolt.y)*.5;
     assert.ok(ring&&Math.abs(Math.hypot(centerX-ring.x,centerY-ring.y)-43)<.9&&Math.abs(Math.atan2(ring.y-centerY,ring.x-centerX)-Math.atan2(Math.sin(boundary),Math.cos(boundary)))<.08,
      'the actual rendered aimer follows the live barrel tips, not the hull center');
    }
    const [cw,ch]=q.inspect().shipDefinitions.get('resolute').frame;
    const rx=cw*.5+foe.r+43,ry=ch*.5+foe.r+51;
    let flight=.071;
    while(flight<.50&&Math.hypot((bolt.x+bolt.vx*flight-craft.x)/rx,(bolt.y+bolt.vy*flight-craft.y)/ry)<1.20)flight+=.01;
    Object.assign(foe,{x:bolt.x+bolt.vx*flight,y:bolt.y+bolt.vy*flight,vx:0,vy:0});
    until(q,()=>foe.hp===0,32);turretHits++;
   }
   assert.ok(turretHits>0);
   if(i<arcadeWaves.length-1){
    const rest=until(q,x=>x.arcadeRun.phase==='turret-rest');
    assert.equal(rest.arcadeRun.nextWave,i+2);
    assert.equal(rest.arcadeRun.rescue.craft,craft);
    assert.equal(rest.arcadeRun.onTurret,true);
    assert.ok(Math.abs(rest.camera.zoom-1.24)<1e-8);
    assert.equal(rest.vanduls.length,0);
    assert.ok(Math.abs(rest.arcadeRun.until-[5,6,7][i-4])<.10);
    assert.equal(q.el['fire-button'].disabled,false);
    assert.equal(q.el['arcade-dock-action'].hidden,true);
    const hp=craft.hp,shotCount=rest.practiceShots;
    until(q,x=>x.elapsed>=x.arcadeRun.turretReadyAt);
    q.click('fire-button');assert.equal(q.inspect().practiceShots,shotCount+2);
    q.click('fire-button');assert.equal(q.inspect().practiceShots,shotCount+2,'rest does not bypass cooldown');
    assert.equal(q.inspect().vanduls.length,0);
    until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===i+2);
    assert.equal(craft.hp,hp,'new waves do not refill the corvette');
   }else{
    until(q,()=>!q.el['wing-radio'].hidden&&/All three fighters are green/.test(q.el['wing-radio-caption'].textContent));
    assert.equal(q.inspect().arcadeRun.phase,'turret-rest');
    assert.equal(p.hp,p.maxHp);
    assert.ok(arcadeRun.resoluteWing.every(w=>w.status==='ready'||w.status==='airborne'),'both Bison-2s are repaired before launch clearance');
    for(const [n] of launchTakes){
     const id='ARC-VO-'+n;
     assert.ok(q.decodes.some(d=>d.name===id),'launch clearance was decoded early');
     until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name===id));
     assert.equal(q.inspect().arcadeRun.phase,'turret-rest');
     assert.ok(q.inspect().arcadeRun.repairReported);
    }
    until(q,x=>x.arcadeRun.phase==='launch-out');
    const launchCalls=q.recordedVoices.filter(v=>launchTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
    assert.deepEqual(launchCalls.map(v=>v.source.buffer.name),launchTakes.map(([n])=>'ARC-VO-'+n));
    assert.ok(launchCalls.every(v=>v.source.disconnected),'the platform launch follows the full exchange');
    assert.equal(q.el['arena-screen'].dataset.arcadeTurret,undefined);
    assert.equal(q.inspect().arcadeTurretFighterScale(),1,'normal fighter rendering resumes after the turret phase');
    assert.equal(q.el['arcade-bay-monitor'].hidden,true);
    assert.equal(p.hp,p.maxHp,'repair continued between and through turret waves');
    const out=until(q,x=>x.arcadeRun.phase==='launch-out'&&x.arcadeBayPose().open>.99);
    assert.equal(out.p.arcadeDockScale,.33,'platform comes out before fighter grows');
    until(q,x=>x.arcadeRun.phase==='launch-out'&&x.p.arcadeDockScale>.7&&x.p.mainThrustActive);
    assertStageFlight(q,'belt');
    until(q,x=>x.arcadeRun.phase==='rest');
    assert.equal(p.arcadeDockScale,1);
    assert.equal(q.inspect().camera.zoom,1.23,'fighter returns to normal Arcade framing');
   }
  }else for(const v of [...s.vanduls]){
   if(v.hp>0)shoot(q,v);
  }
  if(i===3){
   assert.equal(arcadeRun.phase,'fifth-rest');
   assert.equal(q.el['arcade-dock-action'].hidden,true,'dock does not crowd the radio');
   until(q,()=>!q.el['arcade-dock-action'].hidden);
   assert.equal(q.el['wing-radio'].hidden,true);
   p.hp=18;
   q.click('arcade-dock-action');
   assert.equal(arcadeRun.phase,'dock-in');
   assert.equal(p.arcadeDockScale,1);
   const onPad=until(q,x=>x.arcadeRun.phase==='dock-in'&&x.arcadeBayPose().scale<.331&&x.arcadeBayPose().open>.99&&x.arcadeBayPose().mix>.999);
   assert.equal(onPad.p.hp,18,'no instant heal on approach');
   const pose=onPad.arcadeBayPose(),carrier=arcadeRun.rescue.craft;
   const cs=Math.cos(carrier.heading),sn=Math.sin(carrier.heading);
   assert.ok(Math.hypot(p.x-(carrier.x+pose.x*cs-pose.y*sn),p.y-(carrier.y+pose.x*sn+pose.y*cs))<1.5,'fighter settles on the pad as the carrier turns');
   const inside=until(q,x=>x.arcadeRun.phase==='dock-in'&&x.arcadeBayPose().under&&x.camera.zoom>onPad.camera.zoom+.08);
   assert.ok(inside.camera.zoom<onPad.camera.zoom+.13,'gentle push-in follows the pad, not the initial approach');
   assert.ok(Math.abs(inside.arcadeBayPose().scale-.33)<1e-8,'camera does not change the scripted dock scale');
   const cut=until(q,x=>x.arcadeRun.phase==='bay-cutaway');
   assert.ok(!cut.arcadeRun.onTurret);
   const bayArt=q.sprites.find(image=>image.src?.endsWith('resolute-bay-cutaway.webp'));
   const repairArt=q.sprites.find(image=>image.src?.endsWith('resolute-bay-close.webp'));
   const turretArt=q.sprites.find(image=>image.src?.endsWith('resolute-turret-entry.webp'));
   for(const asset of [bayArt,repairArt,turretArt]){
    assert.ok(asset);Object.assign(asset,{complete:true,naturalWidth:820,naturalHeight:1024});
   }
   const cutAt=cut.elapsed;
   until(q,()=>!q.el['wing-radio'].hidden&&/hurry up with my ship/.test(q.el['wing-radio-caption'].textContent));
   q.spriteFrames.length=0;q.step(20);
   assert.ok(q.spriteFrames.some(frame=>frame.asset===bayArt),'bay art renders before the turret handover');
   repairLine=true;
   const renders=(art)=>{q.spriteFrames.length=0;q.step();return q.spriteFrames.some(frame=>frame.asset===art);};
   until(q,()=>renders(repairArt));
   until(q,()=>renders(turretArt));
   const exterior=until(q,x=>x.arcadeRun.phase==='bay-cutaway'&&x.arcadeRun.until<1.8);
   assert.ok(!exterior.arcadeRun.onTurret,'the exterior reveal precedes live turret control');
   const aboard=until(q,x=>x.arcadeRun.onTurret);
   assert.ok(aboard.elapsed-cutAt>=13.5,'the multi-shot scene holds before combat');
   assert.ok(aboard.camera.zoom>1.34,'turret starts close before it eases out');
   assert.equal(aboard.p.arcadeDockScale,.33);
   assert.equal(aboard.arcadeRun.onTurret,true);
   assert.match(q.el['arcade-bay-value'].textContent,/Rift-3 · 60% hull/);
   assert.equal(q.el['arcade-bay-monitor'].hidden,false);
   assert.equal(arcadeRun.resoluteWing.length,2);
   assert.ok(arcadeRun.resoluteWing.every(b=>b.status==='approach'));
   assert.match(q.el['arcade-wing-repair'].textContent,/Bison-2.*Inbound/);
   repairAt=aboard.elapsed;
   assert.equal(q.el['fire-button'].disabled,false,'story does not lock the turret');

  }
  if(i===1||i===arcadeWaves.length-1){
   assert.equal(arcadeRun.phase,'rest');
   assert.ok(arcadeRun.until>6,'each stage has a quiet manual break');
   assert.equal(q.inspect().vanduls.length,0);
   const scroll=arcadeRun.scroll;
   const text=i===1?/dead ahead/:/Take the gaps/;
   if(i!==1)assert.equal(q.inspect().arcadeRun.humanWrecks.length,3);
   const heard=new Set();
   until(q,()=>{
    if(q.el['wing-radio'].hidden)return false;
    heard.add(q.el['wing-radio'].dataset.speaker);
    return text.test(q.el['wing-radio-caption'].textContent);
   });
   if(i!==1){
    assert.ok(heard.has('resolute-one')&&heard.has('resolute-two'),'both repaired wing pilots call in while airborne');
    assert.ok(wreckTakes.every(([n])=>q.decodes.some(d=>d.name==='ARC-VO-'+n)),'wreck recordings are decoded before the fly-through');
    assert.match(q.el['wing-radio-resolute-one'].getAttribute('src'),/pegasus-steel-one/);
    assert.match(q.el['wing-radio-resolute-two'].getAttribute('src'),/pegasus-steel-two/);
    assert.deepEqual(q.inspect().formationEscorts.filter(ship=>ship.arcadeWing).map(x=>x.displayName).join(','),'Pegasus Fighter 1,Pegasus Fighter 2');
    assert.equal(q.el['wingman-formation'].getAttribute('aria-pressed'),'false','Arcade allies default to independent flight');
    const before=q.inspect().formationEscorts.filter(ship=>ship.arcadeWing).map(m=>m.x-p.x);
    q.step(36);
    assert.ok(q.inspect().formationEscorts.filter(ship=>ship.arcadeWing).some((m,i)=>Math.abs(m.x-p.x-before[i])>12),'allies do not stick to two fixed offsets');
   }
   assert.ok(arcadeRun.scroll>scroll,'ship cruises while the fleet talks');
   assert.equal(q.inspect().vanduls.length,0);
   if(i===1)assertStageFlight(q,'stage');
   until(q,x=>i===1?x.arcadeRun.phase==='approach':x.arcadeRun.phase==='gaps');
   assert.equal(q.el['wing-radio'].hidden,true);
   if(i!==1){
    const clips=q.recordedVoices.filter(v=>wreckTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
    assert.deepEqual(clips.map(v=>v.source.buffer.name),wreckTakes.map(([n])=>'ARC-VO-'+n));
    assert.ok(clips.every(v=>v.source.disconnected),'no voice is left playing into the asteroid gates');
   }
  }
  if(i===2){
   assert.equal(arcadeRun.phase,'rescue-rest');
   assert.equal(q.inspect().vanduls.length,0);
   until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='rook');
   assert.equal(q.el['wing-radio-rook'].hidden,false);
   assert.match(q.el['wing-radio-caption'].textContent,/^Naomi: Mayday.*Three hostiles/);
   until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='bishop');
   assert.match(q.el['wing-radio-caption'].textContent,/only backup/);
   assert.equal(q.inspect().vanduls.length,0);
   const beforeTransfer=q.inspect();
   assert.equal(beforeTransfer.arena.top,12);
   assert.ok(beforeTransfer.asteroids.length>0);
   assertStageFlight(q,'rescue');
   const arrival=until(q,x=>x.arcadeRun.phase==='rescue-reveal');
   const hull=arrival.arcadeRun.rescue.craft,half=arrival.resoluteFlightLength*.5;
   assert.equal(arrival.arcadeRun.sector,'resolute');
   assert.notEqual(arrival.arena.top,12,'rescue is in a distinct playfield');
   assert.equal(arrival.wreckage,null);
   assert.equal(arrival.activeWrecks.length+arrival.archivedWrecks.length,0);
   assert.ok(arrival.asteroids.every(a=>a.arcadeRescueDebris),'old belt rocks do not transfer into the rescue');
   assert.ok(hull.y-half>arrival.camera.y&&hull.y+half<arrival.camera.y+arrival.camera.h,'Resolute begins wholly inside the view');
   assert.ok(hull.y-half>arrival.arena.top+400,'Resolute begins well inside the playfield');
   assert.ok(arrival.p.y>hull.y);
   assert.equal(arrival.vanduls.length,0);
   const passing=arrival.asteroids.find(a=>a.arcadeRescueDebris);
   assert.ok(passing,'a rock is present for the Resolute arrival');
   until(q,()=>passing.arcadeClear>0);
   assert.ok(Math.abs(passing.vx)>60,'the capital hull sweeps it clear');
   assert.ok(arrival.arcadeRun.until>5,'time to see the corvette before enemies enter');
   assert.equal(q.el['wing-radio'].hidden,true,'no radio until the arrival is visible');
   const contact=until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='rook');
   assert.equal(q.el['wing-radio-caption'].textContent,'Naomi: Wait. One Rift-3? You’re the reinforcements?');
   assert.equal(contact.arcadeRun.phase,'rescue-reveal');
   assert.equal(contact.vanduls.length,0);
   assert.match(q.el['vandul-countdown'].textContent,/MANUAL FLIGHT/);
  }
  if(i<2){
   assert.equal(q.inspect().arcadeRun.phase,'approach');
   assert.equal(q.inspect().state,'play');
   assert.match(q.el['vandul-countdown'].textContent,/MANUAL FLIGHT/);
   assert.equal(q.inspect().vanduls.length,0);
   if(i===1){
    const stage=q.inspect(),rock=stage.asteroids.find(a=>a.arcadeBig&&a.y<stage.arena.bottom-60);
    assert.ok(rock?.arcadeDown>=34&&rock.arcadeDown<=41);
    const outer=stage.asteroids.filter(a=>a.arcadeFlank);
    assert.deepEqual(Array.from(outer,a=>Math.sign(a.x-480)),[-1,1]);
    assert.ok(outer.every(a=>a.r>=52&&Math.abs(a.x-480)>330));
    assert.ok(outer.every(a=>a.y+a.profile.drawSize*.71<stage.camera.y),'large outer rocks enter from offscreen');
    assert.ok(Math.abs(outer[0].y-outer[1].y)>350,'outer rocks are about four times farther apart');

    const startX=rock.x,startY=rock.y,elapsed=stage.elapsed;
    Object.assign(rock,{vx:80,vy:90,spin:1});
    q.step(10);
    assert.ok(rock.mass>40&&rock.inertia>rock.mass*500,'grown rocks gain weight and rotational inertia');
    assert.ok(rock.x>startX&&rock.x<startX+8,'impact drift layers onto the southbound path');
    assert.ok(rock.y-startY>(q.inspect().elapsed-elapsed)*rock.arcadeDown);
   }
  }
 }
 assert.equal(all.size,arcadeWaves.reduce((sum,wave)=>sum+wave.size,0));
 assert.equal(arcadeRun.rescue,null);
 assert.ok(repairLine,'Rift Rider asks the mechanic to hurry without pausing flight');
 assert.equal(q.inspect().formationEscorts.length,2);
 assert.ok(q.inspect().formationEscorts.every(s=>s.arcadeWing&&s.fit.hull==='stocky-light-fighter'&&s.hp>0&&s.hp<=s.maxHp),JSON.stringify(q.inspect().formationEscorts.map(s=>[s.arcadeWing,s.fit.hull,s.hp,s.maxHp])));
 const gauntlet=q.inspect().arcadeRun;
 for(const ally of q.inspect().formationEscorts)ally.fireWait=1e6;
 assert.equal(gauntlet.phase,'gaps');assert.equal(gauntlet.sector,'belt');
 assert.equal(q.inspect().arena.top,12);assert.equal(q.inspect().activeWrecks.length+q.inspect().archivedWrecks.length,0);
 const rowRocks=q.inspect().asteroids.filter(rock=>rock.arcadeGateRow===gauntlet.gap);
 assert.ok(rowRocks.length>=2&&rowRocks.every(rock=>rock.r>40&&rock.y+rock.profile.drawSize*.71<q.inspect().camera.y));
 for(const [i,rock] of rowRocks.entries())for(const other of rowRocks.slice(i+1))
  assert.ok(Math.abs(rock.x-other.x)-rock.r-other.r>=56,'rock hulls have spaced clearance');
 assert.equal(gauntlet.gap.lane.right-gauntlet.gap.lane.left,150);
 assert.match(q.el['vandul-countdown'].textContent,/Stage 3.*1\/5.*GAP.*FLANK/);
 assert.equal(q.el['arcade-wave-banner'].textContent,'Cave 1/5 · Cave Mouth');
 const before=gauntlet.gap;
 assert.deepEqual(Array.from(gauntlet.gapPlan,g=>g.name),['Cave Mouth','Broken Shelf','Outer Chamber','Deep Channel','Inner Gate']);
 assert.deepEqual(Array.from(gauntlet.gapPlan.slice(0,3),g=>g.label).sort(),['CENTER','LEFT','RIGHT']);
 assert.deepEqual(Array.from(gauntlet.gapPlan,g=>g.encounter),['ambush',null,'intercept',null,null]);
 assert.ok(new Set(gauntlet.gapPlan.map(g=>g.down)).size>1);
 assert.ok(gauntlet.gapPlan.every(g=>g.down>=24&&g.down<29),'only Stage 3 drifts at the slower speed');
 // Meeting the face of a rock rather than the gap does not advance.
 const missX=rowRocks.find(rock=>Math.abs(rock.x-before.center)>130).x,missY=p.y;
 until(q,()=>{
  if(gauntlet.gap!==before)return true;
  Object.assign(p,{x:missX,y:missY,vx:0,vy:0});
  if(before.guard)before.guard.nextLaser=1e5;
  return false;
 },5500);
 assert.equal(gauntlet.gapIndex,0);
 for(let i=0;i<gauntlet.gapPlan.length;i++){
  const gap=gauntlet.gap,plan=gauntlet.gapPlan[i];
  const ribs=q.inspect().asteroids.filter(a=>a.arcadeCaveRib&&a.arcadeGateRow===gap);
  assert.ok(ribs.length>=2*plan.ribs);
  assert.ok(ribs.every(a=>Math.abs(a.x-gap.center)-a.r>gap.width/2));
  assert.ok(ribs.every(a=>a.y+a.profile.drawSize*.71<q.inspect().camera.y),'wall rocks enter offscreen');
  assert.ok(gap.width>p.r*4,'the tightest passage still fits the fighter');
  const lane=i===1?(gap.lane.left+gap.lane.right)/2:gap.center;
  Object.assign(p,{x:lane,vx:0,vy:0,aim:-Math.PI/2});
  if(i===1){
   const gate=q.inspect().asteroids.find(a=>a.arcadeGateRow===gap),y=gate.y,rowY=gap.y,x=gate.x,at=q.inspect().elapsed;
   q.key('keydown','ShiftLeft');q.step(15);
   assert.equal(gate.x,x);
   const base=(q.inspect().elapsed-at)*gap.down;
   assert.ok(gate.y-y>base+.25&&gate.y-y<base+48*(q.inspect().elapsed-at),
    'thrust speeds up the cave rock line without destroying its authored slow drift');
   assert.equal(gate.y,gap.y);
  }
  if(i===0){
   const g=until(q,x=>!!x.arcadeRun.gap.guard,2300),guard=g.arcadeRun.gap.guard;
   assert.ok(guard.arcadeCover?.arcadeGate);
   assert.equal(guard.sideCoast,p.sideCoast);
   guard.nextLaser=1e5;
   until(q,()=>guard.arcadeGuard.mode==='peek'||guard.arcadeGuard.mode==='return',1800);
   until(q,()=>guard.arcadeGuard.mode==='return'||guard.arcadeGuard.mode==='hide',280);
   assert.ok(q.el['arcade-wave-banner'].hidden,'wave announcement fades');
  }else{
   assert.equal(gap.guard,undefined,'the hiding fighter is unique to the Cave Mouth');
   assert.equal(q.inspect().vanduls.length,0,'nothing attacks during navigation');
  }
  q.key('keyup','ShiftLeft');
  // Put the fixture in the chosen opening at crossing time, rather than
  // inheriting drift from the much longer series of cannon waves.
  until(q,x=>gap.y>x.arena.top+300);
  Object.assign(p,{x:lane,y:gap.y-4,vx:0,vy:0});
  until(q,()=>gap.passed,15);
  until(q,()=>gap.awaitingGuard,850);
  if(i===0){
   assert.equal(gauntlet.gapIndex,i,'passing a lane never counts as a guard kill');
   assert.ok(gap.guard.hp>0);
   assert.match(q.el['vandul-countdown'].textContent,/DEFEAT THE GUARD/);
   until(q,()=>!gap.guard.arcadeEntry);
   shoot(q,gap.guard);
  }else if(i===2){
   assert.match(q.el['vandul-countdown'].textContent,/CLEAR THE INTERCEPTORS/);
   const entries=[];
   until(q,x=>{
    for(const ship of gap.interceptors)if(!entries.includes(ship)){
     assert.ok(ship.y+ship.r<x.camera.y,'interceptors enter from the north edge');
     assert.ok(p.y-ship.y>=419,'open-space pair begins far ahead');
     assert.equal(ship.arcadeCover,undefined);
     assert.equal(ship.arcadeRescue,false);
     entries.push(ship);
    }
    return entries.length===2;
   });
   assert.deepEqual(entries.map(ship=>ship.arcadePassSide),[-1,1]);
   until(q,()=>entries.every(ship=>!ship.arcadeEntry));
   for(const ship of entries)shoot(q,ship);
  }else{
   assert.equal(q.inspect().vanduls.length,0,'navigation-only sections require no kills');
  }
  if(i===4){
   const contact=until(q,x=>!!x.arcadeRun.corvetteScout),scout=contact.arcadeRun.corvetteScout;
   assert.ok(scout.y+89<contact.camera.y,'the first sighting starts offscreen north of the Inner Gate');
   assert.equal(scout.identity,'varuk-corvette');
   assert.equal(contact.arcadeRun.varuk,undefined,'the actual boss has not spawned');
   const seen=until(q,()=>scout.visible);
   assert.equal(gauntlet.gapIndex,4);
   assert.equal(seen.vanduls.length,0,'Gate 5 does not require another kill');
   assert.equal(q.el['fire-button'].disabled,false,'the player stays in control');
   const leaving=until(q,()=>scout.retreating);
   assert.match(q.el['vandul-countdown'].textContent,/VARUK CORVETTE RETREATING NORTH/);
   const y=scout.y;q.step(110);assert.ok(scout.y<y,'the contact visibly departs north');
   until(q,()=>gauntlet.corvetteScoutCleared);
   assert.equal(gauntlet.corvetteScout,undefined,'no corvette remains after Gate 5');
  }
  until(q,()=>gauntlet.gapIndex>i);
  if(i<gauntlet.gapPlan.length-1){
   assert.equal(gauntlet.phase,'belt-rest');
   const readyAt=gauntlet.waveReadyAt;
   assert.ok(readyAt-q.inspect().elapsed>gauntlet.gapPlan[i+1].lead-.4);
   let withdraw=false,pushOn=false;
   until(q,x=>{
    if(i===2&&!q.el['wing-radio'].hidden){
     withdraw ||= /Pegasus can’t fit/.test(q.el['wing-radio-caption'].textContent);
     pushOn ||= /I’m going in/.test(q.el['wing-radio-caption'].textContent);
    }
    if(x.arcadeRun.phase==='gaps')return true;
    assert.equal(x.vanduls.length,0);
    return false;
   });
   assert.ok(q.inspect().elapsed>=readyAt-1e-8,'belt rows respect their regroup deadlines');
   if(i===2)assert.ok(withdraw&&pushOn,'Bishop orders a withdrawal and Rider continues into the cave');
   if(i===2){
    const voices=q.recordedVoices.filter(v=>caveTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
    assert.deepEqual(voices.map(v=>v.source.buffer.name),caveTakes.map(([n])=>'ARC-VO-'+n));
    assert.ok(voices.every(v=>v.source.disconnected),'the cave exchange finishes before the next gap');
   }
  }
 }
 assert.equal(q.inspect().state,'play');
 assertStageFlight(q,'cache');
 const hangar=until(q,x=>x.arcadeRun.phase==='cave-cache');
 assert.ok(hangar.p.y>=hangar.arena.bottom-140,'the dockyard handoff starts near its south edge');
 const depot=hangar.arcadeRun.caveDepot;
 assert.ok(q.decodes.some(d=>d.name==='ARC-VO-35'),'dockyard call preloaded');
 until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name==='ARC-VO-35'));
 assert.equal(q.inspect().arcadeRun.phase,'cave-cache');
 assert.equal(q.el['wing-radio'].dataset.recorded,'true');
 assert.equal(depot.ships.length,40);
 assert.equal(new Set(depot.ships.map(s=>s.group)).size,8);
 assert.ok(depot.ships.every(s=>s.y+s.r<q.inspect().camera.y),'dormant fleet arrives ahead, not in the cockpit');
 const dockArt=q.sprites.find(a=>a.src?.endsWith('varuk-shared-dock.webp'));
 assert.ok(dockArt,'shared platform is preloaded with Arcade story art');
 const sparArt=q.sprites.find(a=>a.src?.endsWith('varuk-dockyard-spar.webp'));
 assert.ok(sparArt,'open-space docking spar is preloaded');
 assert.deepEqual([...depot.sparLots],[2,5]);
 assert.equal(depot.ships.filter(ship=>depot.sparLots.has(ship.group)).length,10);
 Object.assign(sparArt,{complete:true,naturalWidth:516,naturalHeight:176});
 Object.assign(dockArt,{complete:true,naturalWidth:620,naturalHeight:257});
 until(q,()=>depot.y>=depot.hold);
 q.step();
 const pads=q.spriteFrames.filter(f=>f.asset===dockArt);
 assert.ok(pads.some(f=>f.translation?.[0]<depot.center)&&pads.some(f=>f.translation?.[0]>depot.center),
  'both sides render the shared dock art in the cave cache');
 assert.ok(pads.every(f=>f.bounds[2]===326&&f.bounds[3]===166));
 assert.ok(depot.ships.some(ship=>ship.berthLight)&&depot.ships.some(ship=>!ship.berthLight),'only a subset of berths are lit');
 const parkedHull=q.sprites.find(a=>a.src?.endsWith('vandul-ship.webp'));
 Object.assign(parkedHull,{complete:true,naturalWidth:256,naturalHeight:256});
 const parkedFrames=()=>{
  q.spriteFrames.length=0;q.step();
  return q.spriteFrames.filter(frame=>frame.asset===parkedHull).map(frame=>frame.translation);
 };
 const firstParked=parkedFrames(),secondParked=parkedFrames();
 assert.ok(firstParked.length>=5,'retained Varuk hull art is visible on the deck');
 assert.deepEqual(secondParked,firstParked,'parked ships do not bob between frames');
 assert.ok(firstParked.every(([x,y])=>depot.ships.some(ship=>ship.x===x&&ship.y===y)),'rendered hulls are registered to their berth positions');
 for(const group of [0,1,2,3,4,5,6,7]){
  if(group===4)until(q,()=>depot.secondBank&&depot.y>=depot.hold);
  const targets=depot.ships.filter(s=>s.group===group);
  assert.ok(targets.every(s=>s.hp===2),'untouched racks stay ready');
  for(const target of targets.toReversed()){
   if(targets.every(s=>!s.hp))break;
   Object.assign(p,{x:target.x,y:target.y+52,vx:0,vy:0,aim:-Math.PI/2});
   q.click('fire-button');q.step(50);
  }
  assert.ok(targets.every(s=>!s.hp),'real blaster hits detonate rack '+group);
 }
 const spars=q.spriteFrames.filter(f=>f.asset===sparArt);
 assert.ok(spars.some(f=>f.translation?.[0]<depot.center)&&spars.some(f=>f.translation?.[0]>depot.center),
  'open-space clamps are rendered in both banks; the other lots retain their decks');
 assert.ok(spars.every(f=>f.bounds[2]===258&&f.bounds[3]===88));
 const rally=until(q,x=>x.arcadeRun.phase==='finale-rally');
 assert.equal(rally.arcadeRun.named,false);
 assert.equal(rally.vanduls.length,0);
 until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='varuk');
 assert.match(q.el['wing-radio-varuk'].getAttribute('src'),/varuk-comms\.webp/);
 until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='bishop'&&q.el['wing-radio-caption'].textContent.includes('form on the Rift-3'));
 until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='contractor');
 assert.match(q.el['wing-radio-contractor'].getAttribute('src'),/rift-rider-centered-comms\.webp/);
 const finale=until(q,x=>x.arcadeRun.phase==='hideout');
 assert.ok(rallyTakes.every(([n])=>q.decodes.some(d=>d.name==='ARC-VO-'+n)),'rendezvous takes preloaded');
 const rallyVoices=q.recordedVoices.filter(v=>rallyTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
 assert.deepEqual(rallyVoices.map(v=>v.source.buffer.name),rallyTakes.map(([n])=>'ARC-VO-'+n));
 assert.ok(rallyVoices.every(v=>v.source.disconnected),'the rendezvous finishes before the corvette arrives');
 assert.equal(finale.arcadeRun.named,false);
 assert.ok(finale.arcadeRun.varuk.arcadeVaruk);
 const boss=finale.arcadeRun.varuk;
 assert.ok(finale.arcadeRun.corvetteScoutCleared,'the earlier corvette has retreated by the final fight');
 assert.equal(boss.identity,'varuk-corvette','the same hull returns for the rematch');
 assert.ok(finale.formationEscorts.every(s=>s.fit.weapons.length>0),'repaired Bison-2 wingmen can support the final fight');
 for(const wing of finale.formationEscorts)wing.fireWait=1e6;
 assert.equal(boss.maxHp,160);
 assert.ok(finale.asteroids.filter(a=>a.arcadeGate&&!a.arcadeGateRow).length>=6,'corvette fight stays within a cave wall');
 assert.equal(boss.shield,20);
 assert.match(q.el['vandul-countdown'].textContent,/Shield 20\/20/);
 assert.ok(boss.y+100<finale.camera.y,'corvette enters from outside the view');
 assert.ok(finale.p.y-boss.y>=419);
 assert.equal(finale.arcadeRun.corvetteReported,undefined);
 const detection=until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name==='ARC-VO-63'));
 assert.ok(detection.arcadeRun.corvetteReported&&boss.arcadeEntry,'the hull is identified during visible ingress');
 assert.ok(boss.y+89>=detection.camera.y&&boss.y<detection.p.y,'the corvette is visible to map north');
 assert.equal(detection.arcadeRun.stargate.launches,0,'no gate fighters at corvette identification');
 until(q,()=>!boss.arcadeEntry);
 const canFire=until(q,x=>x.vandulLasers.some(b=>b.owner===boss),1400);
 const previewGate=finale.arcadeRun.stargate,previewHoldY=previewGate.holdY;
 assert.equal(previewGate.preview,true,'the gate is physically present behind the corvette');
 const staging=until(q,x=>x.vanduls.some(v=>v.arcadeCorvetteReinforcement));
 const arriving=staging.vanduls.find(v=>v.arcadeCorvetteReinforcement),cam=staging.camera;
 assert.ok(Math.abs(arriving.x-previewGate.x)<=15&&Math.abs(arriving.y-(previewGate.y-48))<2,'reinforcements originate at the aperture');
 assert.ok(arriving.x>cam.x&&arriving.x<cam.x+cam.w&&arriving.y>cam.y&&arriving.y<cam.y+cam.h,'the player sees the fighter materialize in the gate');
 assert.ok(boss.hp>0,'the corvette receives support before it falls');
 q.step(9);assert.ok(arriving.vy>0,'reinforcement flies out toward the battlefield');
 const report=until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name==='ARC-VO-41'));
 assert.ok(report.arcadeRun.stargate.launches>0,'the aperture has launched a fighter before the report');
 const banter=until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='bishop'&&/Cover his tail/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(banter.arcadeRun.phase,'hideout');
 assert.ok(banter.arcadeRun.varuk.hp>0,'Bishop talks during the corvette battle');
 const crew=until(q,()=>wingTakes.every(([n])=>q.recordedVoices.some(v=>v.source.buffer.name==='ARC-VO-'+n&&v.source.disconnected)));
 assert.equal(crew.arcadeRun.phase,'hideout');
 const ids=q.recordedVoices.map(v=>v.source.buffer.name);
 const gateCall=ids.indexOf('ARC-VO-41');
 assert.ok(gateCall>=0&&wingTakes.every(([n],i)=>ids[gateCall+1+i]==='ARC-VO-'+n),'the wing check-in follows the gate warning in order');
 assert.equal(q.el['fire-button'].disabled,false);
 const protectedGate=[];staging.queueArcadeStargate({b:{x:previewGate.x,y:previewGate.y+120},dx:0,dy:-90,end:1},previewGate,protectedGate);
 assert.equal(protectedGate.length,0,'corners cannot be cut by damaging the gate early');

 assert.ok(canFire.vandulLasers.filter(b=>b.owner===boss).every(b=>b.damage===2),'the corvette can deal hostile damage');
 assert.ok(Number.isFinite(finale.arcadeVarukHitTime({...boss,aim:-Math.PI/2},0,100,0,-100)));
 assert.equal(finale.arcadeVarukHitTime({...boss,aim:-Math.PI/2},95,100,0,-200),null,'shot outside the long hull misses');
 finale.arcadeRun.wingSupport=0;
 const fireAtBoss=()=>{
  // Keep the live gate reinforcements clear of this fixture’s boss firing lane.
  for(const [i,ship] of q.inspect().vanduls.entries())if(ship!==boss){
   Object.assign(ship,{x:i%2?118:842,y:880-i*34,vx:0,vy:0,nextLaser:1e9});
   delete ship.gateLaunch;
  }
  Object.assign(boss,{x:480,y:704,vx:0,vy:0,varukReady:1e9,aim:Math.PI/2});
  Object.assign(p,{x:480,y:900,vx:0,vy:0,aim:-Math.PI/2});
  q.click('fire-button');q.step(40);
 };
 const shieldBefore=boss.shield,hullBefore=boss.hp;
 assert.ok(shieldBefore>0);
 fireAtBoss();assert.ok(boss.shield<shieldBefore);assert.equal(boss.hp,hullBefore,'shield blocks hull damage');
 for(let j=0;j<120&&boss.hp>0;j++)fireAtBoss();
 assert.equal(boss.shield,0);assert.equal(boss.hp,0);
 const siege=until(q,x=>x.arcadeRun.phase==='stargate');
 assert.ok(siege.arcadeDarksidePlate(),'the red scene backdrop stays enabled during the Stargate fight');
 assert.ok(siege.arcadeDarksidePlate({sector:'belt',phase:'gaps',gap:{}}),'the red starts in the caves');
 assert.equal(siege.arcadeDarksidePlate({sector:'resolute',phase:'combat'}),false);
 const gate=siege.arcadeRun.stargate;
 assert.ok(gateTakes.every(([n])=>q.decodes.some(d=>d.name==='ARC-VO-'+n)),'Stargate takes decoded before the battle');
 assert.match(q.el['vandul-countdown'].textContent,/HOLD OFF FIGHTERS/);
 assert.equal(gate,previewGate,'the same gate remains on screen when the corvette falls');
 assert.equal(gate.preview,false);assert.equal(gate.shield,18);assert.equal(gate.hp,260);
 until(q,x=>!q.el['wing-radio'].hidden&&/crack the shield/.test(q.el['wing-radio-caption'].textContent));
 assert.ok(gate.shield>0,'Resolute has not fired during its call yet');
 until(q,()=>gate.shield===0);
 until(q,()=>!q.el['wing-radio'].hidden&&/Shield’s down\. Take your shot/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(q.el['wing-radio'].dataset.speaker,'rook');
 assert.equal(gate.shield,0,'Rook reports shield down only after the actual impact');
 assert.ok(gate.supportOn>0&&gate.hp===260,'Resolute strips the shield without destroying the gate for Rider');
 assert.ok(gate.launches>=2,'fighters launch from the aperture during the attack');
 assert.equal(q.inspect().camera.zoom,.82,'siege pulls back only after the gate reveal');
 q.inspect().p.hp=999;
 const wingStart=until(q,()=>gate.pegasusAt!==undefined);
 assert.equal(wingStart.formationEscorts.filter(ship=>ship.arcadeWing&&ship.role==='wingman').length,2);
 for(const wing of q.inspect().formationEscorts)wing.fireWait=0;
 const fullWing=until(q,x=>x.formationEscorts.filter(ship=>ship.allyShip&&ship.fit.weapons.length).length===3);
 assert.equal(fullWing.formationEscorts.filter(ship=>ship.role==='pegasus-wing').length,1);
 until(q,()=>!q.el['wing-radio'].hidden&&/Three in formation/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(gate.pegasusAdmitted,1,'wing count follows actual arrivals');
 assert.ok(gate.resolute?.allyShip,'Resolute is a real allied craft, not a backdrop');
 const screen=fullWing.formationEscorts.find(s=>s.arcadeWingSlot===0);
 const sweepers=fullWing.formationEscorts.filter(s=>s.arcadeWingSlot===1||s.arcadeWingSlot===2);
 const beyond=new Set();
 until(q,()=>{
  for(const wing of sweepers)if(wing.y<gate.y-70&&Math.abs(wing.x-gate.x)>92&&Math.hypot(wing.vx,wing.vy)>43)beyond.add(wing);
  return beyond.size===2&&Math.abs(screen.x-gate.resolute.x)<210&&screen.y>gate.resolute.y+25;
 },1800);
 assert.equal(screen.arcadeGateRole,'screen','one fighter protects Resolute instead of sniping the gate');
 assert.ok(sweepers.every(s=>s.arcadeGateRole==='sweep'),'the other two fly wide passes beyond the gate');
 assert.equal(gate.holdY,previewHoldY,'the gate does not move to a second location after the corvette');
 until(q,()=>gate.rearAdmitted>=1);
 assert.ok(q.inspect().vanduls.some(ship=>ship.arcadeGateRear),'additional enemies enter beyond the gate');
 const readyBefore=gate.resolute.resoluteGuns.map(gun=>gun.readyAt);
 const xBefore=gate.resolute.x;
 until(q,()=>gate.volley>=2);
 assert.ok(gate.resolute.resoluteGuns.some((gun,i)=>gun.readyAt>0||readyBefore[i]>0),'Resolute fires real cannon shots during the siege');
 assert.notEqual(gate.resolute.x,xBefore,'Resolute changes its support position');
 const allies=q.inspect().formationEscorts.filter(s=>s.hp>0);
 for(const [i,a] of allies.entries())for(const b of allies.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>62,'formation keeps fighters apart');

 until(q,()=>gate.hp<260);
 assert.ok(gate.hp>0,'fighters stand off and leave the finishing shot to Rider');
  const events=[],queue=q.inspect().queueArcadeStargate;
 queue({b:{x:gate.x,y:gate.y-125},dx:0,dy:100,end:1},gate,events);
 assert.equal(events.length,0,'shots can pass the unfinished upper arc into the empty center');
 queue({b:{x:gate.x,y:gate.y+125},dx:0,dy:-100,end:1},gate,events);
 assert.equal(events.length,1,'the built lower rim takes projectile hits');
 for(let i=0;i<140&&gate.hp;i++){
  Object.assign(p,{x:gate.x,y:gate.y+156,vx:0,vy:0,aim:-Math.PI/2});
  q.click('fire-button');q.step(42);
 }
 assert.equal(gate.hp,0,'player fire destroys the unshielded stargate');
 until(q,()=>q.recordedVoices.some(v=>v.source.buffer.name==='ARC-VO-47'));
 assert.ok(!gate.hp&&q.inspect().vanduls.some(v=>v.arcadeGateFighter&&v.hp>0),'the cleanup call occurs only when fighters are left');
 const launched=gate.launches;
 for(let i=0;i<18;i++){
  const remaining=q.inspect().vanduls.find(ship=>ship.arcadeGateFighter&&ship.hp>0);
  if(!remaining)break;
  assert.equal(q.inspect().arcadeRun.phase,'stargate','surviving fighters block victory');
  shoot(q,remaining);
 }
 assert.equal(gate.launches,launched,'a destroyed gate never launches again');
 until(q,x=>x.arcadeRun.phase==='victory-cruise');
 const gateCalls=q.recordedVoices.filter(v=>gateTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
 assert.deepEqual(gateCalls.map(v=>v.source.buffer.name),gateTakes.map(([n])=>'ARC-VO-'+n));
 assert.ok(gateCalls.every(v=>v.source.disconnected),'battle calls finish before the homecoming');
 until(q,()=>!q.el['wing-radio'].hidden&&/turning back/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(arcadeRun.phase,'victory-cruise');
 assert.equal(arcadeRun.named,true);
 until(q,()=>!q.el['wing-radio'].hidden&&/earned a name today. Rift Rider/.test(q.el['wing-radio-caption'].textContent));
 assert.match(q.el['vandul-countdown'].textContent,/SECTOR CLEAR/);
 assert.equal(q.el['arcade-turret-switch'].hidden,true,'turret switch stays hidden in ordinary flight');
 until(q,()=>!q.el['wing-radio'].hidden&&/On my way/.test(q.el['wing-radio-caption'].textContent));
 assert.match(q.el['wing-radio-contractor'].getAttribute('src'),/rift-rider-centered-comms/);
 const cruiseFrom=arcadeRun.scroll;
 const arrival=until(q,x=>x.arcadeRun.phase==='pegasus-home');
 assert.ok(arcadeRun.scroll>cruiseFrom,'Rider flies out of the battle before reaching Pegasus');
 assert.equal(arrival.state,'play');
 assert.equal(arrival.p.arcadeDockScale,1);
 assert.ok(arcadeRun.homeDock.startY<arrival.camera.y,'Pegasus approaches from offscreen');
 const poseAt=age=>arrival.arcadePegasusReturnPose(arcadeRun.homeDock,age);
 const upperSkin='#53656b',bayDepth='#2b3d47',liftDeck='#3c4c51';
 const sampleDoor=()=>{pegasusDoorPaint.length=0;q.step();return pegasusDoorPaint.slice();};
 let drawn=sampleDoor();
 assert.equal(poseAt(0).open,0);
 assert.deepEqual(drawn.filter(x=>x.color===upperSkin).map(x=>x.y),[-29,0],'closed armor covers both halves');
 assert.ok(!drawn.some(x=>x.color===bayDepth),'the hangar stays hidden while sealed');
 until(q,x=>x.elapsed-arcadeRun.homeDock.at>=2.8);
 drawn=sampleDoor();
 const panelY=drawn.filter(x=>x.color===upperSkin).map(x=>x.y);
 assert.ok(panelY[0]<-29&&panelY[1]>0,'the upper and lower doors slide apart');
 assert.ok(drawn.some(x=>x.color===bayDepth),'the open doors reveal the bay beneath');
 until(q,()=>!q.el['wing-radio'].hidden&&/Port lift is clear/.test(q.el['wing-radio-caption'].textContent));
 const landing=until(q,()=>arcadeRun.homeDock.landed);
 assert.ok(Math.abs(landing.p.arcadeDockScale-.33)<1e-8,'Rift-3 shrinks for the lift');
 assert.ok(!arcadeRun.homeDock.secured);
 assert.equal(poseAt(5.85).open,1,'hangar remains fully open for touchdown');
 drawn=sampleDoor();
 assert.ok(drawn.some(x=>x.color===liftDeck),'the lift is visible inside the open hangar');
 assert.equal(poseAt(6.95).stow,0,'the fighter settles on the lift for over a second');
 assert.equal(poseAt(8.5).open,1,'doors cannot close while the fighter is still being stowed');
 const padX=landing.p.x;
 const secured=until(q,()=>arcadeRun.homeDock.secured);
 assert.ok(secured.p.x>padX+40,'the lift moves the fighter into the ship');
 assert.equal(poseAt(8.8).hideFighter,true,'fighter is inside before the door closes');
 assert.equal(poseAt(9.76).open,0,'the hatch is fully sealed after stow');
 until(q,x=>x.elapsed-arcadeRun.homeDock.at>=9.76);
 drawn=sampleDoor();
 assert.deepEqual(drawn.filter(x=>x.color===upperSkin).map(x=>x.y),[-29,0]);
 assert.ok(!drawn.some(x=>x.color===bayDepth||x.color===liftDeck),'no dark square or lift remains after closure');
 const welcome=until(q,()=>!q.el['wing-radio'].hidden&&/Good to have you back/.test(q.el['wing-radio-caption'].textContent));
 assert.equal(poseAt(welcome.elapsed-arcadeRun.homeDock.at).open,0,'Bishop welcomes the pilot after the hangar seals');
 const lastTake=until(q,()=>q.recordedVoices.find(v=>v.source.buffer.name==='ARC-VO-52')?.source.disconnected);
 const results=until(q,x=>x.state==='complete');
 assert.ok(results.elapsed-lastTake.elapsed>1.7,'the camera holds after the welcome before opening results');
 assert.ok(homeTakes.every(([n])=>q.decodes.some(d=>d.name==='ARC-VO-'+n)),'the homecoming voices preload before they are needed');
 const homeCalls=q.recordedVoices.filter(v=>homeTakes.some(([n])=>v.source.buffer.name==='ARC-VO-'+n));
 assert.deepEqual(homeCalls.map(v=>v.source.buffer.name),homeTakes.map(([n])=>'ARC-VO-'+n));
 assert.ok(homeCalls.every(v=>v.source.disconnected),'the last line finishes before the results open');
 assert.match(q.el.overlay.innerHTML,/Safely aboard Pegasus.*Restart Arcade/);
 q.choose('reset');
 const n=q.inspect();
 assert.equal(n.state,'arrive');assert.equal(n.arcadeRun.nextWave,1);
 assert.equal(n.arcadeRun.scroll,0);assert.equal(n.p.hp,n.p.maxHp);
 assert.equal(n.p.flightModules.drive.id,"rifter-engine");
 assert.notEqual(n.p,p);assert.equal(n.flightMode.resolutePlan,undefined);
 assert.equal(n.duelKills,0);assert.equal(n.vanduls.length,0);
});

test('Stargate and finale extend north continuously without moving or bypassing the target',()=>{
 const q=setup({canvasBox:{width:390,height:720}});
 q.menuAction('arcade');
 const {arcadeRun:run,p,arena}=until(q,x=>x.arcadeRun.phase==='approach');
 const oldTop=arena.top, gateY=oldTop+200;
 Object.assign(p,{x:arena.left+135,y:oldTop+p.r+260,aim:-Math.PI/2,vx:0,vy:-156});
 const gate={x:arena.right-165,y:gateY,prevX:arena.right-165,prevY:gateY,holdY:gateY,r:70,hp:210,maxHp:210,shield:18,
  wideAt:0,nextLaunch:Infinity,supportAt:Infinity,reinforceAt:Infinity,launches:0};
 Object.assign(run,{phase:'stargate',sector:'dockyard',stargate:gate});
 const initialCamera=q.inspect().camera.y,initialY=p.y,initialScroll=run.scroll;
 q.key('keydown','ShiftLeft');q.step(360);q.key('keyup','ShiftLeft');
 assert.ok(p.y<oldTop-220&&p.y<initialY-500,'the fighter crosses the old edge into real space');
 assert.ok(arena.top<oldTop-480&&q.inspect().camera.y<initialCamera-420,'the playfield and camera keep moving north');
 assert.ok(p.vy<0&&run.scroll>initialScroll);
 assert.equal(gate.y,gateY,'the gate stays at its real map location');
 assert.equal(gate.hp,210);assert.equal(run.phase,'stargate','flying past the gate cannot win the encounter');
 assert.equal(q.inspect().arcadeLateObjective(run).body,gate,'the HUD can point you back to the live gate');
 assert.ok(gate.y>q.inspect().camera.y+q.inspect().camera.h,'the passed objective can be behind the viewport');
 Object.assign(run,{phase:'victory-cruise',retreatAt:q.inspect().elapsed,until:4});
 const departY=p.y;q.step(95);
 assert.ok(p.y<departY-95,'victory cruise keeps flying north instead of hanging at the old boundary');
 assert.equal(q.inspect().arcadeLateObjective(run),null);
});
test('flying north accelerates the scroll at the lead edge without hitting a wall',()=>{
 const q=setup();q.menuAction('arcade');
 const s=until(q,x=>x.arcadeRun.phase==='approach');
 Object.assign(s.p,{x:480,y:s.arena.top+254+s.p.r+4,vx:0,vy:-115,aim:-Math.PI/2});
 const hp=s.p.hp,distance=s.arcadeRun.scroll;
 q.key('keydown','ShiftLeft');q.step(55);q.key('keyup','ShiftLeft');
 assert.equal(s.p.hp,hp);
 assert.ok(s.p.vy<-30);
 assert.ok(s.arcadeRun.scroll-distance>59*.016*55+60);
 assert.ok(s.arcadeRun.northLook>.04,'camera eases forward as the cockpit keeps travelling');
 const wave=until(q,x=>x.vandul);
 assert.ok(wave.vandul.y<wave.p.y);
});

test('northbound speed moves rocks south before the rolling edge, while sideways travel does not',()=>{
 const drift=(vx,vy)=>{
  const q=setup({fieldSeed:608});q.menuAction('arcade');
  const s=until(q,x=>x.arcadeRun.phase==='approach');
  Object.assign(s.p,{x:480,y:900,vx,vy,aim:-Math.PI/2});
  const rock=s.asteroids[0];Object.assign(rock,{x:760,y:468,vx:0,vy:0,arcadeDown:36});
  if(vy<0)q.key('keydown','ShiftLeft');
  q.step(15);
  if(vy<0)q.key('keyup','ShiftLeft');
  return rock.y-468;
 };
 assert.ok(drift(0,-135)>drift(0,0)+7,'north travel accelerates even a custom large-rock drift');
 assert.ok(Math.abs(drift(135,0)-drift(0,0))<.02,'sideways travel does not speed the starfield');
});

test('shared damage causes Arcade defeat and replay without Career repair or navigation',()=>{
 const destinations=[];
 const q=setup({address:{search:'',replace:x=>destinations.push(x)}});
 q.menuAction('arcade');
 const {p,vandul}=until(q,x=>x.vandul);
 p.hp=1;
 q.inspect().vandulLasers.push({x:p.x,y:p.y-29,vx:0,vy:1500,a:Math.PI/2,life:1,damage:8,owner:vandul});
 until(q,x=>x.state==='disabled',20);
 assert.match(q.el.overlay.innerHTML,/Fighter down.*Restart Arcade/);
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

test('repair pod is catalogued, spawns at random altitude lanes and heals to 30 only when touched',()=>{
 const q=setup({fieldSeed:837});
 q.menuAction('arcade');
 const s=until(q,x=>x.arcadeRun.phase==='approach');
 const before=[...q.storage];
 assert.ok(s.arcadeRun.repairWait>=9&&s.arcadeRun.repairWait<=17);
 s.p.hp=6;s.arcadeRun.repairWait=0;
 const hit=until(q,x=>x.arcadeRun.repairPod,80).arcadeRun.repairPod;
 assert.ok(hit.y<s.p.y&&hit.x>s.arena.left&&hit.x<s.arena.right);
 q.step(10);
 assert.ok(hit.age>0);assert.equal(s.p.hp,6);
 Object.assign(s.p,{x:hit.x,y:hit.y+25,vx:0,vy:-60});
 until(q,x=>x.p.hp===x.p.maxHp,16);
 assert.equal(s.p.hp,30);assert.equal(s.arcadeRun.repairPod,null);
 assert.ok(s.arcadeRun.repairWait>8);
 assert.match(q.el['vandul-countdown'].textContent,/Hull restored/);
 assert.deepEqual([...q.storage],before);
 const {ShipModuleCatalogue}=require('../ship-module-catalogue.js');
 const asset=ShipModuleCatalogue.arcadeRepairPod;
 assert.equal(asset.assetId,'arcade.repair-pod');
 assert.ok(fs.existsSync(path.join(__dirname,'..',asset.path)));
 assert.match(fs.readFileSync(path.join(__dirname,'../serein-asset-storage.js'),'utf8'),/show\(arcadeProps,arcadeRepair\)/);
});

test('Arcade only accepts forward thrust or ship-relative strafe and can fire while sliding',()=>{
 const q=setup();
 q.menuAction('arcade');
 const {p}=until(q,x=>x.arcadeRun.phase==='approach');
 Object.assign(p,{aim:0,vx:0,vy:0});
 q.key('keydown','KeyW');q.step(12);q.key('keyup','KeyW');
 assert.ok(Math.hypot(p.vx,p.vy)<.01,'W is not an extra Arcade thrust input');
 const pad=q.el['move-pad'];
 q.pointer('pointerdown',11,'move-pad',80,405,{target:q.moveButtons.n});
 q.step(5);
 assert.equal(q.inspect().movePtr,null,'removed north button cannot move the ship');
 q.pointer('pointerdown',12,'move-pad',125,460,{target:q.moveButtons.e});
 q.change('ballistic');
 const before=q.inspect().practiceShots;
 q.pointer('pointerdown',13,'fire-button',45,380,{target:q.el['fire-button']});
 q.step(15);
 const initial=p.vy;
 assert.ok(initial>20&&Math.abs(p.vx)<initial*.65,'right strafe goes south when facing east');
 assert.ok(q.inspect().practiceShots>before,'simultaneous strafe and weapon fire');
 q.pointer('pointerup',12,'move-pad',125,460,{target:pad});
 const shots=q.inspect().practiceShots;
 q.step(23);
 assert.ok(q.inspect().practiceShots>shots,'releasing strafe does not interrupt the held weapon');
 assert.ok(p.vy>initial*.55,'lateral movement persists after releasing strafe');
 q.pointer('pointerup',13,'fire-button',45,380,{target:q.el['fire-button']});
});

test('Wave 5 waits for the phone docking button, even after a pause and a long wait',()=>{
 const q=setup({fieldSeed:2713});
 q.menuAction('arcade');
 for(let n=1;n<=4;n++){
  const s=until(q,x=>x.duelWave===n&&x.arcadeRun.phase==='combat'&&x.waveAdmitted===x.arcadeWaves[n-1].size&&x.vanduls.every(ship=>!ship.arcadeEntry),3600);
  for(const ship of [...s.vanduls])if(ship.hp>0)shoot(q,ship);
 }
 until(q,()=>!q.el['arcade-dock-action'].hidden);
 q.step(1200);
 assert.equal(q.inspect().arcadeRun.phase,'dock-ready');
 assert.equal(q.inspect().duelWave,4);
 assert.equal(q.inspect().vanduls.length,0);
 q.hide(true);q.step(180);
 assert.equal(q.el['arcade-dock-action'].hidden,true);
 q.hide(false);
 if(q.inspect().state==='pause')q.choose('resume');
 until(q,()=>!q.el['arcade-dock-action'].hidden);
 q.click('arcade-dock-action',{pointerType:'touch'});
 assert.equal(q.inspect().arcadeRun.phase,'dock-in');
 assert.equal(q.inspect().vanduls.length,0);
 const boarded=until(q,x=>x.duelWave===5&&x.arcadeRun.phase==='combat');
 assert.equal(boarded.arcadeRun.onTurret,true);
 assert.equal(boarded.arcadeRun.sector,'resolute');
 assert.equal(boarded.formationEscorts.length,0);
 assert.equal(q.el['arcade-dock-action'].hidden,true);
 assert.equal(q.el['fire-button'].textContent,'FIRE CANNON');
 assert.equal(boarded.vanduls.length,0,'combat only arrives after boarding');
});

test('both Arcade burst guns fire from the current nose when the player turns using touch',()=>{
 const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
 for(const weapon of ['blaster','ballistic']){
  const q=setup({fieldSeed:2713});
  q.menuAction('arcade');
  until(q,x=>x.arcadeRun.phase==='approach');
  const {p,asteroids}=q.inspect();asteroids.splice(0);
  const choose=()=>q.click('gun-'+weapon,{detail:1,pointerType:'touch',pointerId:20});
  const aim=(type,x,y)=>q.pointer(type,16,'aim-pad',x,y);
  choose();q.step(6);choose();
  aim('pointerdown',464,360);
  q.step(30); // Let the existing hull turn settle east before firing.
  const before=q.inspect().practiceShots,heading=p.aim;
  q.pointer('pointerdown',3);
  assert.equal(q.inspect().practiceShots,before+1);
  assert.ok(Math.abs(wrap(q.inspect().shots.at(-1).a-heading))<.001,'first pulse begins on the nose');
  aim('pointermove',240,160);
  let fired=1;
  for(let n=0;n<30&&fired<6;n++){
   q.step();const s=q.inspect();
   if(s.practiceShots===before+fired)continue;
   assert.equal(s.practiceShots,before+fired+1);
   const pulse=s.shots.at(-1);
   assert.equal(pulse.weapon,weapon);
   assert.ok(Math.abs(wrap(pulse.a-p.aim))<=(weapon==='ballistic'?.106:.044),'each new pulse follows the nose plus its own spread');
   assert.ok(Math.cos(p.aim)*(pulse.x-p.x)+Math.sin(p.aim)*(pulse.y-p.y)>0,'pulse originates ahead of the hull');
   fired++;
  }
  assert.equal(fired,6);
  assert.ok(Math.abs(wrap(p.aim-heading))>.4,'hull turned substantially during the burst');
  q.pointer('pointerup',3);aim('pointerup',240,160);
 }
});


test('Arcade wrecks scroll south through the wave break, pause, and leave the map',()=>{
 const q=setup({fieldSeed:2713,canvasArchive:true});
 q.menuAction('arcade');
 const {vandul,asteroids}=until(q,x=>x.vandul&&!x.vandul.arcadeEntry);
 asteroids.splice(0);
 shoot(q,vandul);
 const {wreckage,arcadeRun}=q.inspect();
 assert.ok(wreckage.arcadeDrift);
 assert.equal(arcadeRun.phase,'approach');
 let y=wreckage.hull.y;const debrisY=wreckage.fragments.map(piece=>piece.y);
 q.key('keydown','KeyP');q.step(32);assert.equal(wreckage.hull.y,y);
 q.choose('resume');q.step(60);
 assert.ok(wreckage.hull.y>y+30);
 assert.ok(wreckage.fragments.every((piece,i)=>piece.y>debrisY[i]+24));
 until(q,x=>!x.activeWrecks.includes(wreckage));
 assert.equal(q.inspect().archivedWrecks.length,0,'no stationary Arcade decals');
 assert.equal(q.inspect().wreckLayer,null);
});

test('Resolute gun recoils per barrel in both modes and leaves drifting muzzle smoke',()=>{
 const q=setup({fieldSeed:174,flarePaint:[],sprite:true,initialHe3:null,canvasBox:{width:390,height:425,left:0,top:0}});
 q.menuAction('arcade');
 for(let wave=1;wave<=4;wave++){
  until(q,x=>x.duelWave===wave&&x.arcadeRun.phase==='combat'&&x.vanduls.some(v=>v.hp>0));
  while(q.inspect().arcadeRun.phase==='combat'){
   const s=until(q,x=>x.arcadeRun.phase!=='combat'||x.vanduls.some(v=>v.hp>0));
   if(s.arcadeRun.phase==='combat')shoot(q,s.vanduls.find(v=>v.hp>0));
  }
 }
 until(q,()=>!q.el['arcade-dock-action'].hidden);q.click('arcade-dock-action');
 const s=until(q,x=>x.arcadeRun.onTurret&&x.arcadeRun.phase==='combat');
 const run=s.arcadeRun,c=run.rescue.craft;
 assert.equal(q.el['arcade-turret-mode'].textContent,'Fire: Together');
 Object.assign(s.p,{aim:c.heading-Math.PI*.75});
 const old=s.practiceShots;
 q.click('fire-button');
 const together=q.inspect();
 assert.equal(together.practiceShots,old+2);
 const station=c.resoluteGuns[run.turretMount];
 assert.equal(station.barrelShotAt[0],station.barrelShotAt[1]);
 assert.ok(together.arcadeCannonRecoil(station,0,together.elapsed)>20);
 const hullArt=q.sprites.find(img=>img.src?.includes('resolute-navy-ivory'));
 const turretArt=q.sprites.find(img=>img.src?.includes('corvette-twin-s4.svg'));
 Object.assign(hullArt,{complete:true,naturalWidth:147,naturalHeight:459});
 Object.assign(turretArt,{complete:true,naturalWidth:160,naturalHeight:148});
 q.spriteFrames.length=0;q.step();
 const strips=q.spriteFrames.filter(f=>f.asset===turretArt&&f.bounds.length===8&&f.bounds[1]===0);
 assert.ok(strips.some(f=>f.bounds[0]===51&&f.bounds[5]>20));
 assert.ok(strips.some(f=>f.bounds[0]===91&&f.bounds[5]>20),'both original barrel strips visibly retract');
 const shell=together.shots.findLast(b=>b.arcadeTurretShot);
 const puffs=run.cannonSmoke.slice(-8);
 assert.equal(puffs.length,8);
 assert.ok(puffs.some(puff=>Math.hypot(puff.x-shell.x,puff.y-shell.y)<10),'smoke starts at the actual muzzle');
 q.step(57);
 assert.equal(q.inspect().arcadeCannonRecoil(station,0,q.inspect().elapsed),0);
 assert.ok(run.cannonSmoke.includes(puffs[0]),'smoke outlasts the recoil');
 q.radialPaint.length=0;q.step();
 assert.ok(q.radialPaint.some(p=>p.stops.includes('#626d7a00')),'the drifting smoke is drawn behind the projectiles');
 until(q,x=>x.elapsed>=run.turretReadyAt);
 q.click('arcade-turret-mode');
 assert.equal(q.el['arcade-turret-mode'].textContent,'Fire: Alternating');
 const before=q.inspect().practiceShots;
 q.click('fire-button');
 const first=q.inspect();
 assert.equal(first.practiceShots,before+1,'alternating starts with one barrel');
 assert.ok(first.arcadeCannonRecoil(station,0,first.elapsed)>20);
 assert.equal(first.arcadeCannonRecoil(station,1,first.elapsed),0);
 q.spriteFrames.length=0;q.step();
 const splitStrips=q.spriteFrames.filter(f=>f.asset===turretArt&&f.bounds.length===8&&f.bounds[1]===0);
 assert.ok(splitStrips.some(f=>f.bounds[0]===51&&f.bounds[5]>20));
 assert.ok(splitStrips.some(f=>f.bounds[0]===91&&f.bounds[5]===0),'the other barrel holds its position until it fires');
 q.step(5);assert.equal(q.inspect().practiceShots,before+1);
 const second=until(q,x=>x.practiceShots===before+2,30);
 assert.ok(second.arcadeCannonRecoil(station,1,second.elapsed)>18);
 assert.ok(station.barrelShotAt[1]-station.barrelShotAt[0]>=.21,'the paired shots have a visible delay');
});
test('a narrow portrait Wave 5 naturally presents all hostiles to the two forward turrets',()=>{
 const q=setup({fieldSeed:174,initialHe3:null,canvasBox:{width:390,height:425,left:0,top:0}});
 q.menuAction('arcade');
 for(let wave=1;wave<=4;wave++){
  until(q,x=>x.duelWave===wave&&x.arcadeRun.phase==='combat'&&x.vanduls.some(v=>v.hp>0));
  while(q.inspect().arcadeRun.phase==='combat'){
   const s=until(q,x=>x.arcadeRun.phase!=='combat'||x.vanduls.some(v=>v.hp>0));
   if(s.arcadeRun.phase==='combat')shoot(q,s.vanduls.find(v=>v.hp>0));
  }
 }
 until(q,()=>!q.el['arcade-dock-action'].hidden);
 q.click('arcade-dock-action');
 const s=until(q,x=>x.arcadeRun.onTurret&&x.arcadeRun.phase==='combat'),c=s.arcadeRun.rescue.craft;
 const incomingBeep=()=>q.fallbackNotes.filter(n=>n.frequency.sets[0]?.[0]===846||n.frequency.sets[0]?.[0]===1196);
 assert.equal(incomingBeep().length,0,'nothing pings until a real enemy is admitted');
 const seen=new Set(),admitted=new Map();let lo=c.x,hi=c.x,nextSwap=0,minYaw=0,maxYaw=0,radarHud=false,naomiAlert=false,waveFiveTones=0;
 for(let i=0;i<1900;i++){
  const {camera,vanduls,state,elapsed}=q.inspect();
  if(state!=='play')break;
  if(q.inspect().duelWave===5)waveFiveTones=Math.max(waveFiveTones,incomingBeep().length);
  radarHud ||= q.el['vandul-countdown'].dataset.radar==='contact'&&q.el['vandul-countdown'].textContent.includes('CONTACTS NORTH');
  naomiAlert ||= !q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='rook'&&/Contacts on scope/.test(q.el['wing-radio-caption'].textContent);
  lo=Math.min(lo,c.x);hi=Math.max(hi,c.x);minYaw=Math.min(minYaw,c.heading);maxYaw=Math.max(maxYaw,c.heading);
  for(const v of vanduls){
   admitted.set(v.slot,v);
   if(seen.has(v.slot)||v.arcadeEntry||v.hp<=0)continue;
   const unit=s.resoluteFlightLength/459, side=v.x<c.x?-1:1;
   const dx=v.x-(c.x+side*59*unit),dy=v.y-(c.y-77.5*unit);
   const a=side*Math.atan2(dx,-dy)*180/Math.PI;
   if(a<14||a>103||v.y<camera.y||v.y>camera.y+camera.h)continue;
   if((s.arcadeRun.turretMount===0?-1:1)===side&&v.x>=camera.x&&v.x<=camera.x+camera.w)seen.add(v.slot);
   else if((s.arcadeRun.turretMount===0?-1:1)!==side&&elapsed>=nextSwap){q.click('arcade-turret-switch');nextSwap=elapsed+1.1;}
  }
  q.step();
 }
 assert.equal(admitted.size,4);
 assert.equal(waveFiveTones,2,'one double ping for the wave, not one for every enemy');
 assert.ok(radarHud&&naomiAlert,'the contact HUD and Naomi’s call both appear during live play');
 assert.ok([...admitted].every(([slot,v])=>v.hp<=0||seen.has(slot)),JSON.stringify({seen:[...seen],enemies:[...admitted].map(([slot,v])=>[slot,v.hp,Math.round(v.x),Math.round(v.y)])}));
 assert.ok(hi-lo>115,'the camera follows both ends of the weave');
 assert.ok(minYaw<-.18&&maxYaw>.18,'the hull turns into both sides of its S-curve');
});

test('Arcade Resolute keeps its layered shield and hull separate; crew activates Astral on a real break',()=>{
 const q=setup({fieldSeed:499,initialHe3:null});
 q.menuAction('arcade');
 for(let wave=1;wave<=3;wave++){
  until(q,x=>x.duelWave===wave&&x.vanduls.length&&x.arcadeRun.phase==='combat');
  while(q.inspect().arcadeRun.phase==='combat'){
   const s=until(q,x=>x.arcadeRun.phase!=='combat'||x.vanduls.some(v=>v.hp>0));
   if(s.arcadeRun.phase==='combat')shoot(q,s.vanduls.find(v=>v.hp>0));
  }
 }
 const ready=until(q,x=>x.arcadeRun.phase==='combat'&&x.duelWave===4&&x.vanduls.length);
 const c=ready.arcadeRun.rescue.craft,enemy=ready.vanduls[0],hull=c.hp;
 assert.equal(c.reactiveShield.shield,75);assert.equal(c.shieldMax,200);assert.equal(c.shield,0);
 assert.equal(c.aegis,undefined);assert.equal(c.activeShield.spec.name,'Astral Shield');
 const rx=ready.shipDefinitions.get('resolute').frame[0]*.64+42;
 const bolt=(edge,damage)=>{
  // Fire along the local beam of the turning corvette, not world east-west.
  const cs=Math.cos(c.heading),sn=Math.sin(c.heading);
  const round={x:c.x+(edge+7)*cs,y:c.y+(edge+7)*sn,vx:-800*cs,vy:-800*sn,a:Math.PI+c.heading,aim:Math.PI+c.heading,damage,life:2,kind:'energy',owner:enemy};
  q.inspect().vandulLasers.push(round);q.step(2);return round;
 };
 bolt(rx,6);assert.equal(c.reactiveShield.shield,69);assert.equal(c.hp,hull);
 assert.ok(c.reactiveShield.shieldRipples.length);
 q.step(132);assert.equal(c.reactiveShield.shield,71,'shared reactive recovery adds two every two seconds');
 c.reactiveShield.shield=7;const fuel=c.power.he3;
 bolt(rx,7);assert.equal(c.reactiveShield.shield,0);assert.equal(c.shield,200);
 assert.ok(c.power.he3<=fuel-49,'Astral activation is powered');
 q.mockRandom(0);
 bolt(rx*1.22,8);assert.equal(c.shield,192);
 assert.ok(q.inspect().shots.some(s=>s.astralReflected&&s.damage===1&&s.owner===c&&s.vx>0));
 assert.equal(c.hp,hull);
});

test('rescue attackers stay off the hull and alternate riders; countdown leaves fighter hands-on',()=>{
 const q=setup({fieldSeed:238,initialHe3:null,canvasBox:{width:390,height:450,left:0,top:0}});
 q.menuAction('arcade');
 for(let wave=1;wave<=3;wave++){
  until(q,x=>x.duelWave===wave&&x.vanduls.length&&x.arcadeRun.phase==='combat');
  while(q.inspect().arcadeRun.phase==='combat'){
   const s=until(q,x=>x.arcadeRun.phase!=='combat'||x.vanduls.some(v=>v.hp>0));
   if(s.arcadeRun.phase==='combat')shoot(q,s.vanduls.find(v=>v.hp>0));
  }
  if(wave===2){
   const s=until(q,x=>x.arcadeRun.phase==='rest'),px=s.p.x,shots=s.practiceShots;
   q.step(32);q.key('keydown','KeyD');q.click('fire-button');q.step(34);q.key('keyup','KeyD');
   assert.equal(s.arcadeRun.phase,'rest');assert.equal(q.inspect().vanduls.length,0);
   assert.ok(s.p.x-px>15);assert.ok(q.inspect().practiceShots>shots);
  }
 }
 const s=until(q,x=>x.duelWave===4&&x.arcadeRun.phase==='combat'&&x.vanduls.length),c=s.arcadeRun.rescue.craft,p=s.p;
 const [w,l]=s.shipDefinitions.get('resolute').frame;
 let closest=Infinity,fastFrames=0;const targets=new Set(),observed=new Set();
 const path={minX:c.x,maxX:c.x,minY:c.y,maxY:c.y};
 for(let frame=0;frame<1280&&q.inspect().state==='play';frame++){
  path.minX=Math.min(path.minX,c.x);path.maxX=Math.max(path.maxX,c.x);
  path.minY=Math.min(path.minY,c.y);path.maxY=Math.max(path.maxY,c.y);
  for(const foe of q.inspect().vanduls){
   if(foe.arcadeEntry)continue;
   if(Math.hypot(foe.vx,foe.vy)>135)fastFrames++;
   observed.add(foe.slot);
   closest=Math.min(closest,Math.hypot((foe.x-c.x)/(w*.5+foe.r+18),(foe.y-c.y)/(l*.5+foe.r+20)));
   if(foe.attackTarget)targets.add(foe.attackTarget);
  }
  p.hp=p.maxHp;q.step();
 }
 assert.ok(observed.size>=3,'the three rescue enemies entered without moving fixtures');
 assert.ok(fastFrames>50,'enemies spend real time sweeping at speed');
 assert.ok(path.maxX-path.minX>75&&path.maxY-path.minY>65,'Resolute travels in both axes instead of hovering');
 assert.ok(closest>=1,'fighters kept room beyond the hull; minimum normalized clearance '+closest);
 assert.ok(targets.has(c)&&targets.has(p),'attack windows consider both Resolute and Rider');
});

test('critical smoking fighters wobble on all headings without moving their physical pose',()=>{
 const q=setup({fieldSeed:307,initialHe3:null});q.menuAction('arcade');
 const s=until(q,x=>x.arcadeRun.phase==='approach'),{p,arcadeDamageWobble:wobble}=s;
 for(const bearing of [-Math.PI/2,0,Math.PI/2,Math.PI]){
  p.hp=p.maxHp*.25;p.aim=bearing;
  const before=[p.x,p.y,p.aim,p.vx,p.vy];
  const offsets=Array.from({length:12},(_,i)=>wobble(p,i*.1));
  assert.ok(offsets.some(w=>w[0]>.9&&w[2]>0)&&offsets.some(w=>w[0]<-.9&&w[2]<0));
  assert.deepEqual([p.x,p.y,p.aim,p.vx,p.vy],before);
  p.hp+=.01;assert.ok(wobble(p,.5).every(v=>v===0));
 }
 const foe=until(q,x=>x.vanduls.length).vanduls[0];
 foe.hp=foe.maxHp*.25;assert.ok(wobble(foe,.4).some(x=>x!==0));
 foe.hp=0;assert.ok(wobble(foe,.4).every(v=>v===0));
 q.click('return-main-menu');q.choose('practice');const next=q.inspect().p;
 next.hp=next.maxHp*.25;assert.ok(wobble(next,.4).every(v=>v===0));
});
test('both aft turrets fire real clear rounds when the Resolute has enemies off its stern',()=>{
 const q=setup({fieldSeed:804,initialHe3:null,canvasBox:{width:390,height:480,left:0,top:0}});
 q.menuAction('arcade');
 for(let wave=1;wave<=4;wave++){
  until(q,x=>x.duelWave===wave&&x.arcadeRun.phase==='combat'&&x.vanduls.some(v=>v.hp>0));
  while(q.inspect().arcadeRun.phase==='combat'){
   const s=until(q,x=>x.arcadeRun.phase!=='combat'||x.vanduls.some(v=>v.hp>0));
   if(s.arcadeRun.phase==='combat')shoot(q,s.vanduls.find(v=>v.hp>0));
  }
 }
 until(q,()=>!q.el['arcade-dock-action'].hidden);q.click('arcade-dock-action');
 const s=until(q,x=>x.arcadeRun.onTurret&&x.vanduls.filter(v=>v.hp>0).length>=2);
 const c=s.arcadeRun.rescue.craft,foes=s.vanduls.filter(v=>v.hp>0).slice(0,2);
 const mounts=new Set();
 for(let step=0;step<150&&mounts.size<2;step++){
  for(const [i,side] of [-1,1].entries()){
   const v=foes[i],u=Math.cos(c.heading),w=Math.sin(c.heading);
   Object.assign(v,{x:c.x+side*225*u-145*w,y:c.y+side*225*w+145*u,
     hp:1000,arcadeEntry:false,nextLaser:1e4,nextDriveBy:1e4,vx:0,vy:0});
  }
  q.step();
  for(const round of q.inspect().shots){
   if(round.owner!==c||!round.resoluteMount?.endsWith('-aft'))continue;
   mounts.add(round.resoluteMount);
   assert.ok(s.arcadeResoluteShotClear(c,round,round.a),'aft shells never cross the hull');
  }
 }
 assert.deepEqual([...mounts].sort(),['port-aft','starboard-aft']);
});

test('Pegasus launch plays the Allies Formation Theme under the briefing',async()=>{
 const data=fs.readFileSync(path.join(__dirname,'../allies-formation-theme.m4a'));
 const q=setup({initialHe3:null,musicAsset:data,musicDuration:71,musicRoute:'./allies-formation-theme.m4a',
  musicFetch:async()=>({ok:true,arrayBuffer:async()=>Uint8Array.from(data).buffer})});
 q.menuAction('arcade');await tick();
 assert.equal(q.inspect().arcadeRun.phase,'ingress');
 assert.deepEqual(q.musicFetches,['./allies-formation-theme.m4a']);
 assert.equal(q.musicVoices.length,1);
 assert.equal(q.musicVoices[0].offset,.56);
 assert.equal(q.musicVoices[0].loopEnd,70.20);
 assert.ok(q.musicVoices[0].level.gain.ramps.some(([v])=>v===.39));
 until(q,()=>!q.el['wing-radio'].hidden&&q.el['wing-radio'].dataset.speaker==='bishop');
 assert.equal(q.musicVoices.length,1);
 q.click('return-main-menu');assert.equal(q.musicVoices[0].disconnected,true);
});

test('Arcade rock spin follows the impact side and light fighters push less than Resolute',()=>{
 const q=setup();q.menuAction('arcade');
 const s=until(q,x=>x.arcadeRun.phase==='approach');
 const simulate=(offset,heavy,mass=20,r=30)=>{
  const rock={arcadeDrift:true,asteroid:true,x:400,y:380,vx:0,vy:0,spin:0,r,invMass:1/mass,inertia:.5*mass*r*r};
  s.applyShotImpact(rock,{a:0,vx:520,vy:0,arcadeTurretShot:heavy},{push:.422,pushMax:335,kind:'ballistic'},370,380+offset,400,380);
  return rock;
 };
 const light=simulate(12,false),heavy=simulate(12,true),opposite=simulate(-12,true);
 assert.ok(light.spin<0&&heavy.spin<light.spin&&opposite.spin>0);
 assert.ok(heavy.vx>light.vx&&light.vx>0);
 assert.equal(simulate(0,true).spin,0,'center hits push without adding torque');
 assert.ok(Math.abs(simulate(12,true,160,80).spin)<Math.abs(heavy.spin),'larger rocks react more slowly');
});
test('Arcade asteroids spin around their bodies, move on a shot and move more on a fighter ram',()=>{
 const q=setup({fieldSeed:837});q.menuAction('arcade');
 const {p,asteroids}=until(q,s=>s.arcadeRun.phase==='approach');
 const rock=asteroids.find(a=>a.profile.tile===0),larger=asteroids.find(a=>a.profile.tile===2);
 assert.ok(larger.mass>rock.mass&&larger.inertia>rock.inertia);
 const angle=rock.angle; q.step(8);assert.notEqual(rock.angle,angle,'unhit rocks gently roll');
 asteroids.splice(0,asteroids.length,rock);
 Object.assign(rock,{x:600,y:780,vx:0,vy:0});
 Object.assign(p,{x:500,y:771,aim:0,vx:0,vy:0});
 q.change('ballistic');q.click('fire-button');
 until(q,()=>rock.hitGlow>0,40);
 assert.ok(rock.vx>0&&rock.spin!==0,'an off-centre ballistic hit creates translation and spin');
 q.step(15);const shotTravel=rock.x-600;
 assert.ok(shotTravel>0&&shotTravel<8);
 Object.assign(rock,{x:600,y:780,vx:0,vy:0});
 Object.assign(p,{x:600-rock.r-p.r-2,y:780,aim:0,vx:208,vy:0});
 q.step(15);
 assert.ok(rock.x-600>shotTravel,'a fighter ram moves the rock farther than one shot');
});

test('Arcade score crossfades at broad scene changes and keeps playing through waves',async()=>{
 const fleet={route:'./allies-formation-theme.m4a',data:Buffer.from('test fleet score'),duration:71};
 const flight={route:'./normal-flight-theme.m4a',data:Buffer.from('test flight score'),duration:130};
 const belt={route:'./resupply-station-suspense.m4a',data:Buffer.from('test belt score'),duration:90.46};
 const boss={route:'./boss-battle-theme.m4a',data:Buffer.from('test finale score'),duration:117.55};
 const assets=[fleet,flight,belt,boss];
 let finishBelt;
 const effect={route:'/rr-sfx-player-1.mp3',data:Buffer.from('AUD-025 Player 1'),duration:1.56};
 const q=setup({extraMusicAssets:assets,eventFxAssets:[effect],echoAsset:Buffer.from('fixture ends'),musicFetch:async url=>{
  if(url===belt.route)await new Promise(resolve=>{finishBelt=resolve;});
  const asset=assets.find(a=>a.route===url);
  return {ok:!!asset,arrayBuffer:async()=>Uint8Array.from(asset.data).buffer};
 }});
 q.menuAction('arcade');await tick();
 assert.equal(q.musicVoices.length,1);
 const [a]=q.musicVoices;
 // Reproduce an engine that exposes the API but throws on a live source.
 a.level.gain.cancelAndHoldAtTime=()=>{throw new Error('unsupported hold');};

 until(q,()=>!q.el['wing-radio'].hidden);
 q.step(2);assert.ok(a.level.output.gain.targets.some(([v])=>v===.63),'Arcade comms duck the playing score without replacing its source');
 until(q,x=>x.arcadeRun.phase==='approach');await tick();
 assert.equal(q.musicVoices.length,1,'the title and approach do not cut the Pegasus theme');
 const suspense=until(q,()=>q.played.some(name=>name.startsWith('arcade-suspense:')));
 assert.equal(suspense.vanduls.length,0,'suspense plays before contact');
 assert.ok(suspense.arcadeRun.until>7.81&&suspense.arcadeRun.until<=7.85);
 assert.equal(q.musicVoices.length,1,'the suspense leads the crossfade');
 assert.ok(a.level.output.gain.targets.some(([v])=>v===.36),'the suspense runs in front of the opening score');
 const lead=until(q,()=>q.musicVoices.length===2);await tick();
 assert.equal(lead.arcadeRun.phase,'approach');
 assert.equal(lead.vanduls.length,0,'new music starts before enemies arrive');
 assert.ok(lead.arcadeRun.until>3.7&&lead.arcadeRun.until<=3.8,'no gameplay delay, just an earlier cue');
 const b=q.musicVoices[1];
 assert.equal(b.level.output.gain.value,.36,'the incoming score also starts under the suspense');

 assert.ok(a.stops.at(-1)>b.startAt+3.3,'the opening score overlaps the new track');
 assert.equal(a.level.gain.sets.at(-1)[0],.39,'fade begins at the playing track’s nominal level');
 assert.ok(a.level.gain.ramps.some(([v,t])=>v===0&&t>=b.startAt+3.4),'opening gain fades before the source stops');
 assert.equal(a.disconnected,undefined,'the old source stays connected through the fade');

 assert.ok(b.level.gain.ramps.some(([v,t])=>v===.31&&t>=b.startAt+3.4));
 const ramps=b.level.gain.ramps.length;
 q.click('fire-button');q.step();
 assert.equal(b.level.gain.ramps.length,ramps,'weapons do not overwrite the music fade');
 assert.equal(b.offset,15,'the crossfade enters at an audible phrase instead of the quiet lead-in');
 assert.equal(b.loopStart,1.92,'the full flight cue still loops');
 const countHits=()=>q.played.filter(name=>name.startsWith('arcade-suspense:')).length;
 assert.equal(countHits(),3,'three Player 1 hits lead the first crossfade');
 for(const [count,remaining] of [[4,3.35],[5,1.85]]){
  const beat=until(q,()=>countHits()===count);
  assert.equal(beat.vanduls.length,0);
  assert.ok(beat.arcadeRun.until>remaining-.04&&beat.arcadeRun.until<=remaining);
 }
 until(q,x=>x.arcadeRun.phase==='combat');
 assert.equal(countHits(),5,'all five cues finish before Wave 1 begins');
 until(q,x=>x.vandul&&!x.vandul.arcadeEntry);await tick();
 assert.equal(q.musicVoices.length,2,'first contact does not restart either track');
 assert.equal(countHits(),5,'the fight pulse waits until the fighter has entered');
 const contact=q.inspect().vandul;
 contact.nextLaser=1e5;
 const pulse=until(q,()=>countHits()===6),pulseAt=pulse.elapsed;
 assert.equal(pulse.arcadeRun.phase,'combat');
 assert.ok(pulse.vandul.hp>0&&!pulse.vandul.arcadeEntry);
 const repeat=until(q,()=>countHits()===7);
 assert.ok(repeat.elapsed-pulseAt>=2.68&&repeat.elapsed-pulseAt<2.75);
 assert.ok(b.level.output.gain.targets.some(([v])=>v===1),'the music comes back after the intro cues');
 // Finish the first wave through the normal shot path and check the pulse leaves with it.
 shoot(q,contact);
 until(q,x=>x.arcadeRun.phase==='approach'&&x.arcadeRun.nextWave===2);
 q.step(190);
 assert.equal(countHits(),7,'no Player 1 pulse during the regroup or next-wave approach');
 const run=q.inspect().arcadeRun;
 // The full-run fixture exercises sector travel; isolate music and a slow decode.
 run.sector='resolute';q.step();
 assert.equal(q.musicVoices.length,2,'Resolute does not restart the Pegasus theme');
 run.sector='belt';q.step(16);await tick();
 assert.equal(q.musicVoices.length,2);
 assert.equal(b.stops.length,0,'a late belt score cannot fade out the playing track');
 finishBelt();await tick();q.step();
 assert.equal(q.musicVoices.length,3);
 const c=q.musicVoices[2];
 assert.ok(b.stops.at(-1)>c.startAt+2.3,'the separate belt score crossfades into the approach');
 run.phase='hideout';q.inspect().syncArenaMusic();await tick();
 assert.equal(q.musicVoices.length,4);
 const finale=q.musicVoices[3];
 assert.equal(finale.offset,3.08);assert.equal(finale.loopEnd,114.8);
 assert.ok(c.stops.at(-1)>finale.startAt+2.3);
 run.phase='victory-cruise';q.inspect().syncArenaMusic();
 assert.equal(q.musicVoices.length,4,'the ending does not restart the flight theme');
 q.click('return-main-menu');
 assert.ok(c.disconnected&&b.disconnected,'leaving the game also silences its fade tails');
});

test('the red cave backdrop stays through northward flight, regroup and sector travel, then fades on departure',()=>{
 const q=setup({canvasBox:{width:390,height:720}});
 q.menuAction('arcade');
 const {arcadeDarksideBlend,arcadeDarksideFlip}=until(q,x=>x.arcadeRun.phase==='approach');
 const run={sector:'belt',phase:'gaps',gap:{},darksideSince:10};
 assert.equal(arcadeDarksideBlend(run,10),0);
 assert.ok(arcadeDarksideBlend(run,11)>0&&arcadeDarksideBlend(run,11)<1);
 assert.equal(arcadeDarksideBlend(run,12),1);
 for(const phase of ['gaps','belt-rest','cache-transit','edge-arrival']){
  run.phase=phase;assert.equal(arcadeDarksideBlend(run,15),1,phase);
 }
 assert.equal(arcadeDarksideFlip(run,16),0,'the cave stays upright');
 Object.assign(run,{sector:'dockyard',phase:'edge-arrival',darksideFlipsAt:16});
 assert.equal(arcadeDarksideFlip(run,16),0);
 assert.ok(arcadeDarksideFlip(run,17)>0&&arcadeDarksideFlip(run,17)<1);
 assert.equal(arcadeDarksideBlend(run,17),1,'no fade through black between plates');
 run.phase='stargate';
 assert.equal(arcadeDarksideFlip(run,20),1,'next map uses the vertically flipped plate');
 assert.equal(arcadeDarksideBlend(run,20),1);
 Object.assign(run,{phase:'victory-cruise',retreatAt:25});
 assert.equal(arcadeDarksideBlend(run,27.4),1);
 assert.ok(arcadeDarksideBlend(run,29)>0&&arcadeDarksideBlend(run,29)<1);
 assert.equal(arcadeDarksideBlend(run,31),0);
});

test('both Pegasus wingmen can fire at a Cave Mouth guard before Rider crosses',()=>{
 const q=setup({loadFighters:true,canvasBox:{width:390,height:720}});
 q.menuAction('arcade');
 const {arcadeRun,arena,p,formationEscorts,makeAlliedFighter,arcadeBisonFit,flyWingman,shots}=until(q,x=>x.arcadeRun.phase==='approach');
 const x=(arena.left+arena.right)/2,y=arena.top+290;
 const guard={x,y,hp:10,r:20,arcadeGuard:{mode:'peek'}};
 Object.assign(arcadeRun,{phase:'gaps',gap:{passed:false,guard}});
 Object.assign(p,{x,y:y+105,aim:-Math.PI/2,vx:0,vy:0});
 const fit=arcadeBisonFit();
 const wings=[-1,1].map((side,i)=>{
  const ally=makeAlliedFighter(x+side*142,y-42,null,'wingman','Pegasus Fighter '+(i+1),fit);
  Object.assign(ally,{arcadeWing:true,arcadeWingSlot:i,fireWait:0,he3:fit.he3Capacity,aim:Math.atan2(y-ally.y,x-ally.x)});
  return ally;
 });
 formationEscorts.push(...wings);
 const rock={x:x-71,y:y-21,r:35};
 flyWingman(wings[0],1/60,[rock],[guard],[]);
 assert.ok(!shots.some(s=>s.owner===wings[0]),'no shot through the cave rock');
 for(const ally of wings)flyWingman(ally,1/60,[],[guard],[]);
 assert.ok(wings.every(ally=>shots.some(s=>s.owner===ally)),'both fire while ahead of Rider with a clear lane');
 assert.equal(arcadeRun.gap.passed,false,'wingman help does not mark the passage complete');
});

test('Arcade rejects leaked campaign radio for both wingmates',()=>{
 const q=setup({initialHe3:null,fieldSeed:23});
 q.menuAction('arcade');const s=until(q,x=>x.arcadeRun.phase==='approach');
 q.el['wing-radio-leena'].dataset.src='./wing-comms-leena.webp';
 q.el['wing-radio-tomas'].dataset.src='./wing-comms-tomas.webp';
 s.armWingRadio([
  {speaker:'leena',start:0,fade:.8,end:1,text:'Should not appear'},
  {speaker:'tomas',start:0,fade:.8,end:1,text:'Should not appear'}
 ]);
 q.step(10);assert.equal(q.el['wing-radio'].hidden,true);
 assert.ok(q.el['wing-radio-leena'].hidden&&q.el['wing-radio-tomas'].hidden);
 s.armWingRadio([
  {speaker:'leena',start:0,fade:.8,end:1,text:'Should not appear'},
  {speaker:'bishop',start:0,fade:.8,end:1,text:'Contractor, standby.'}
 ]);
 q.step(10);assert.equal(q.el['wing-radio'].dataset.speaker,'bishop');
 assert.equal(q.el['wing-radio-caption'].textContent,'Contractor, standby.');
});


test('Arcade fighters split clear lanes, run a firing pass and break away before contact',()=>{
 const source=fs.readFileSync(path.join(__dirname,'../game.js'),'utf8');
 const start=source.indexOf('function arcadeFighterLeg('),end=source.indexOf('function steerArcadeFlyby(',start);
 const clock={now:0},vanduls=[],arena={left:0,right:900,top:0,bottom:1300};
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const blockRight=(_start,end,rocks)=>rocks.length&&end.y>600?rocks[0]:null;
 const leg=new Function('arena','vanduls','clamp','firstSightCover','clock',
  'let duelClock;'+source.slice(start,end)+'return (...args)=>{duelClock=clock.now;return arcadeFighterLeg(...args);};')(arena,vanduls,clamp,blockRight,clock);
 const pilot={x:520,y:600,vx:45,vy:0};
 const fighter={x:235,y:600,r:17,hp:5,slot:1,arcadePassSide:1};
 vanduls.push(fighter);
 const flank=leg(fighter,pilot,[{}]);
 assert.equal(flank.mode,'flank');
 assert.equal(flank.side,-1,'takes the unobstructed side instead of the preferred blocked lane');
 Object.assign(fighter,{x:flank.x,y:flank.y});
 const attack=leg(fighter,pilot,[]);
 assert.equal(attack.mode,'attack');
 Object.assign(fighter,{x:pilot.x-65,y:pilot.y});
 const reset=leg(fighter,pilot,[]);
 assert.equal(reset.mode,'reset');
 assert.ok(Math.hypot(reset.x-pilot.x,reset.y-pilot.y)>190,'opens distance instead of gluing to the target');
 assert.equal(leg(fighter,null,[]),reset,'finishes breaking away without tracking an unseen pilot');
 clock.now=reset.until+.1;
 assert.equal(leg(fighter,null,[]),null,'hands back to sight-limited search');
 const lead={x:235,y:600,r:17,hp:5,slot:2,arcadePassSide:1};
 const mate={...lead,slot:3};
 vanduls.length=0;vanduls.push(lead,mate);
 assert.notEqual(leg(lead,pilot,[]).side,leg(mate,pilot,[]).side,'nearby fighters avoid selecting the same lane');
});
