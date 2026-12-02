'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {setup,tick}=require('./ballistic.test.cjs');
const panel='arcade-tilt-panel', toggle='arcade-tilt-toggle', center='arcade-tilt-center', status='arcade-tilt-status';
async function launch(q){
 q.menuAction('arcade');
 await tick();
}
function handoff(q){
 for(let f=0;f<2400;f++){
  const {arcadeRun,state}=q.inspect();
  if(state==='play'&&arcadeRun.phase==='approach')return;
  q.step();
 }
 assert.fail('Arcade did not reach manual flight');
}
function movement(q,beta,gamma,prior=[0,0]){
 const {p}=q.inspect();
 Object.assign(p,{x:480,y:1100,aim:-Math.PI/2,vx:prior[0],vy:prior[1],mainMomentum:false});
 q.orientation(beta,gamma);q.step(5);
 return [p.vx,p.vy];
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,JSON.stringify([a,b]));
test('Arcade tilt is opt-in, binary on both axes, and leaves aim and shooting alone',async()=>{
 const q=setup({motionSensor:{},fieldSeed:41,initialHe3:null});
 assert.equal(q.el[panel].hidden,true);
 await launch(q);
 assert.equal(q.el[panel].hidden,false);
 handoff(q);
 let [x,y]=movement(q,25,25);near(x,0);near(y,0);
 await q.click(toggle);q.orientation(20,5);
 assert.match(q.el[status].textContent,/Tilt on/);
 [x,y]=movement(q,18,7,[-30,0]);assert.ok(x<0&&x>-30);near(y,0);
 const softly=movement(q,14,11),strongly=movement(q,-40,45);
 near(softly[0],strongly[0]);near(softly[1],strongly[1]);
 assert.ok(softly[0]>0&&softly[1]<0);
 [x,y]=movement(q,26,-1);assert.ok(x<0&&y>0);
 [x,y]=movement(q,27,5,[0,-90]);assert.ok(y>-90,'reverse counters existing forward velocity');
 q.orientation(20,25);
 const p=q.inspect().p,aim=p.aim,before=q.inspect().practiceShots;
 q.click('fire-button');q.step(4);
 assert.ok(q.inspect().practiceShots>before);near(aim,p.aim);
 q.key('keydown','KeyA');
 [x]=movement(q,20,15);assert.ok(x<0,'manual strafe overrides tilt on that axis');
 q.key('keyup','KeyA');
 await q.click(toggle);
 [x,y]=movement(q,0,60);near(x,0);near(y,0);
});
test('landscape axes and recenter follow the current grip; no stored tilt after mode exit',async()=>{
 const q=setup({motionSensor:{},fieldSeed:41,initialHe3:null});
 await launch(q);handoff(q);
 await q.click(toggle);q.orientation(20,4);
 q.rotateScreen(90);q.orientation(22,7);
 let [x,y]=movement(q,29,14);assert.ok(x>0&&y<0);
 q.click(center);
 [x,y]=movement(q,29,14);near(x,0);near(y,0);
 q.rotateScreen(270);q.orientation(-175,-7);
 [x,y]=movement(q,177,-15);assert.ok(x>0&&y<0);
 q.el['arena-settings'].open=true;
 [x,y]=movement(q,177,-15);near(x,0);near(y,0);
 q.el['arena-settings'].open=false;
 q.click('return-main-menu');
 assert.equal(q.el[panel].hidden,true);
 q.choose('practice');
 assert.equal(q.el[panel].hidden,true);
 [x,y]=movement(q,1,60);near(x,0);near(y,0);
});
test('motion permission failure and a phone that sends no usable readings both keep touch available',async()=>{
 for(const [motionSensor,expect] of [
  [undefined,/No motion data/],
  [{requestPermission:async()=> 'denied'},/permission denied/],
  [{requestPermission:async()=>{throw Error('blocked');}},/Could not enable/],
  [{},/No motion data/],
 ]){
  const q=setup({motionSensor,fieldSeed:41,initialHe3:null});
  await launch(q);handoff(q);await q.click(toggle);q.orientation(null,null);
  q.advanceTimers(2000);
  assert.match(q.el[status].textContent,expect);
  assert.equal(q.el[toggle].attrs['aria-pressed'],'false');
  q.key('keydown','KeyD');
  const [x]=movement(q,0,60);assert.ok(x>0);
 }
});
test('permission reply after exit cannot activate a new run; autopilot and pause reject tilt',async()=>{
 let grant,calls=0;
 const q=setup({motionSensor:{requestPermission:()=>++calls===1?new Promise(r=>{grant=r;}):Promise.resolve('granted')},fieldSeed:41,initialHe3:null});
 await launch(q);
 const request=q.click(toggle);
 assert.equal(calls,1,'permission requested during the tap');
 q.click('return-main-menu');grant('granted');await request;
 await launch(q);
 assert.equal(q.el[toggle].attrs['aria-pressed'],'false');
 await q.click(toggle);q.orientation(15,5);q.orientation(19,19);
 const p=q.inspect().p,x=p.x;
 q.step(20);near(p.x,x);
 handoff(q);
 const [side]=movement(q,20,20);assert.ok(side>0);
 q.key('keydown','KeyP');q.orientation(20,-30);
 const px=p.x,py=p.y;q.step(20);near(p.x,px);near(p.y,py);
});

test('returning within neutral cuts thrust; stale samples never hold it on',async()=>{
 const q=setup({motionSensor:{},fieldSeed:41,initialHe3:null});
 await launch(q);handoff(q);await q.click(toggle);q.orientation(82,0);
 const p=q.inspect().p;
 const active=movement(q,73,0);assert.ok(active[1]<0);assert.equal(p.mainThrustActive,true);
 movement(q,80,0,[0,-40]);assert.equal(p.mainThrustActive,false,'neutral releases engine without killing momentum');
 assert.ok(p.vy<0,'ship keeps coasting');
 movement(q,72,0,[0,-40]);assert.equal(p.mainThrustActive,true);
 q.advanceTimers(400);q.step(2);assert.equal(p.mainThrustActive,false,'no sample means no thrust');
 assert.ok(p.vy<0);
 q.key('keydown','ShiftLeft');q.step(2);assert.equal(p.mainThrustActive,true,'manual thrust still works');
 q.key('keyup','ShiftLeft');
});
test('equivalent near-upright Euler readings cannot latch thrust; closing settings finalizes grip',async()=>{
 const q=setup({motionSensor:{},fieldSeed:41,initialHe3:null});
 await launch(q);handoff(q);
 q.el['arena-settings'].open=true;
 await q.click(toggle);q.orientation(65,0,0);
 q.orientation(88,0,0);
 q.el['arena-settings'].open=false;q.el['arena-settings'].handlers.toggle();
 let [,y]=movement(q,88,0);near(y,0);
 const p=q.inspect().p;
 q.orientation(92,0,0);q.step(2);assert.equal(p.mainThrustActive,false,'four degrees is still below engagement');
 q.orientation(96,0,0);q.step(2);assert.ok(p.vy>0,'backward tilt gives counter-thrust through upright');
 q.orientation(89,0,0);q.step(2);assert.equal(p.mainThrustActive,false);
 q.orientation(89,90,0);q.click(center);
 q.orientation(91,-90,180);q.step(2);
 assert.equal(p.mainThrustActive,false,'the same grip represented across the Euler boundary is still neutral');
});

test('right strafe survives a visible iPhone focus loss but background still pauses',async()=>{
 const q=setup({motionSensor:{},fieldSeed:41,initialHe3:null});
 await launch(q);handoff(q);
 const {p}=q.inspect();Object.assign(p,{x:480,y:1100,aim:-Math.PI/2,vx:0,vy:0});
 q.pointer('pointerdown',6,'move-pad',260,380,{target:q.moveButtons.e});
 q.blur();assert.equal(q.inspect().state,'play','foreground blur does not pause a touch strafe');
 q.step(8);assert.ok(p.vx>0,'right touch moves the fighter right');
 q.pointer('pointerup',6,'move-pad');q.blur();assert.equal(q.inspect().state,'play','blur just after a quick tap does not pause');
 q.hide(true);assert.equal(q.inspect().state,'pause','actual backgrounding still pauses');
 q.hide(false);if(q.inspect().state==='pause')q.choose('resume');
 q.key('keydown','KeyP');assert.equal(q.inspect().state,'pause','explicit pause is unchanged');
});
