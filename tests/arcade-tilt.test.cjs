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
 const softly=movement(q,16,9),strongly=movement(q,-40,45);
 near(softly[0],strongly[0]);near(softly[1],strongly[1]);
 assert.ok(softly[0]>0&&softly[1]<0);
 [x,y]=movement(q,24,1);assert.ok(x<0&&y>0);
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
 let [x,y]=movement(q,26,11);assert.ok(x>0&&y<0);
 q.click(center);
 [x,y]=movement(q,26,11);near(x,0);near(y,0);
 q.rotateScreen(270);q.orientation(-175,-7);
 [x,y]=movement(q,179,-11);assert.ok(x>0&&y<0);
 q.el['arena-settings'].open=true;
 [x,y]=movement(q,179,-11);near(x,0);near(y,0);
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
