const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
test('critical Varuk still fire, with their aim following damage wobble only in Arcade',()=>{
 const g=fs.readFileSync('game.js','utf8');
 const pick=name=>g.slice(g.indexOf('function '+name+'(')).split('\n}')[0]+'\n}';
 const shoot=new Function('arcadeRun','motion','elapsed','ship',[
  'const p={x:220,y:0}; const vandulLasers=[]; const noArcadeWobble=[0,0,0];',
  'const vandulHeat={max:100,shot:2,rest:1},laserPattern=[0],degrees=Math.PI/180;',
  'const vandulProfile={laser:{speed:440,life:1,kind:"energy",damage:2,baseSpread:0,recovery:1,burstGap:.1}};',
  'const updateVandulSight=()=>p,noseReady=()=>true,firstSightCover=()=>false,bearing=()=>0;',
  'const sound=()=>{},coolVandul=()=>{},burstRing=()=>{};',
  ...['smokeEligible','arcadeDamageWobble','arcadeEnemyAimDrift','emitVandulLaser','fireArcadeVaruk'].map(pick),
  'emitVandulLaser(ship,0,0);fireArcadeVaruk(ship,[],0);return vandulLasers;'
 ].join('\n'));
 const sample=(hp,t,mode={},reduced=false)=>shoot(mode,{matches:reduced},t,{hp,maxHp:100,x:0,y:0,aim:0,slot:0,r:20,heat:0,heatAt:0,stacks:[],laserIndex:0,laserPhase:0,nextLaser:0,varukReady:0});
 const angles=shots=>shots.map(s=>s.a);
 assert.deepEqual(angles(sample(26,.15)),[0,-.12,.12]);
 assert.deepEqual(angles(sample(10,.15,null)),[0,-.12,.12]);
 const right=sample(25,.15),left=sample(25,.5);
 assert.equal(right.length,3);
 assert.equal(left.length,3);
 assert(right[0].a>0&&left[0].a<0);
 assert(Math.abs((right[1].a+right[2].a)/2-right[0].a)<1e-9);
 assert(Math.abs(right[0].a)<.13);
 assert.deepEqual(angles(right),angles(sample(25,.15,{},true)));
 assert(Math.abs(Math.atan2(right[0].vy,right[0].vx)-right[0].a)<1e-9);
});
