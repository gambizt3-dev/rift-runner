const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {DatabaseSync}=require('node:sqlite');
const mode=require('../hold-the-line.js');
test('endless combat uses one sector and a real between-wave countdown',()=>{
 const r=mode.create();
 assert.equal(mode.tick(r,4,0),null);
 assert.equal(mode.tick(r,1,0),'incoming');
 for(let i=1;i<=150;i++){
  assert.equal(r.wave,i);
  assert.equal(mode.tick(r,.25,1),null);
  assert.equal(mode.tick(r,.25,0),'clear');
  assert.equal(r.cleared,i);
  assert.equal(mode.tick(r,mode.breakSeconds-.1,0),null);
  assert.equal(mode.tick(r,.1,0),'incoming');
 }
 assert(mode.wave(100).hp>mode.wave(1).hp);
 assert(mode.wave(100).count>mode.wave(1).count);
});
test('repair time is proportional to missing hull and the last flyable fighter cannot dock',()=>{
 const r=mode.create();
 mode.tick(r,5,0);assert.equal(r.phase,'combat');
 assert(mode.dock(r,.5));assert.equal(mode.remaining(r,'rift'),120);
 assert(mode.launch(r,'bison'));mode.tick(r,30,1);
 assert(mode.dock(r,.25));assert.equal(mode.remaining(r,'bison'),60);
 assert(mode.launch(r,'swift'));mode.tick(r,30,1);
 assert.equal(mode.nextSpare(r),30);assert.equal(mode.clock(mode.nextSpare(r)),'0:30');
 assert.equal(mode.dock(r,1),false);assert.equal(mode.dock(r,0),false);
 assert.equal(r.docked,false);assert.equal(mode.remaining(r,'swift'),0);
 mode.tick(r,29.99,1);assert.equal(mode.dock(r,1),false);
 mode.tick(r,.01,1);
 assert(mode.dock(r,1));assert.equal(mode.remaining(r,'swift'),240);
 assert.equal(mode.launch(r,'rift'),false);assert(mode.launch(r,'bison'));
 assert.equal(r.phase,'combat');
});
test('uses existing flight runtime with separate Arcade entry and no career or asset mutations',()=>{
 const h=fs.readFileSync('index.html','utf8'), g=fs.readFileSync('game.js','utf8');
 assert.match(h,/data-rift="arcade">The Silent Wing/);
 assert.match(h,/data-rift="hold-line">Hold the Line/);
 assert.match(g,/if\(run\.hold\)\{advanceHoldLine\(run,dt\);return;\}/);
 assert.match(g,/holdLineFlight=Object\.freeze\(\{\.\.\.arcadeFlight,id:'hold-the-line',holdLine:true\}\)/);
 assert.match(g,/arena\.bottom-2380/);
 assert.match(g,/stepHoldLinePatrol\(run,dt\)/);
});
test('board publishes only callsign and highest cleared wave and never lowers a record',async()=>{
 const {handleHoldLine}=await import('../server/hold-line-leaderboard.mjs');
 const db=new DatabaseSync(':memory:');
 db.exec(fs.readFileSync('migrations/999_hold_line_scores.sql','utf8'));
 const env={GALAXY_DB:{prepare(sql){
  const statement=db.prepare(sql);
  const bind=(...args)=>({all:()=>({results:statement.all(...args)}),first:()=>statement.get(...args),run:()=>({meta:statement.run(Object.fromEntries(args.map((a,i)=>[String(i+1),a])))})});
  return {...bind(),bind};
 }}};
 const origin='https://game.test',url=origin+'/api/hold-line';
 const post=(id,name,wave,ref=origin)=>handleHoldLine(new Request(url,{method:'POST',headers:{origin:ref,'content-type':'application/json'},body:JSON.stringify({id,name,wave})}),env);
 const get=async()=> (await (await handleHoldLine(new Request(url),env)).json()).scores;
 assert.equal(await handleHoldLine(new Request(origin),env),null);
 assert.equal((await post('a'.repeat(48),'Test Pilot',2,'https://other.test')).status,403);
 assert.equal((await post('a'.repeat(48),'<no>',2)).status,400);
 assert.equal((await post('a'.repeat(48),'Test Pilot',0)).status,400);
 assert.equal((await post('a'.repeat(48),'Test Pilot',7)).status,200);
 assert.equal((await post('a'.repeat(48),'Lower',3)).status,200);
 assert.equal((await post('b'.repeat(48),'Other Pilot',9)).status,200);
 assert.equal((await post('b'.repeat(48),'Other Pilot',11)).status,200);
 assert.deepEqual(await get(),[{name:'Other Pilot',wave:11},{name:'Test Pilot',wave:7}]);
});

test('each five salvage calls another reserve with no active cap or automatic Wave 5 support',()=>{
 const game=fs.readFileSync('game.js','utf8');
 const setup=`const arcadeRun=null;let formationEscorts=[];
 const p={x:50,y:50,r:15,hp:20},arena={left:0,right:600,top:0,bottom:600};
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const burstRing=()=>{},playEventFx=()=>{},holdSalvageAction=null;
 const wingTestFit=()=>({he3Capacity:10}),wingmanFormations={'echelon-left':{}};
 const resoluteOffset=(c,a,x,y)=>({x:c.x+x,y:c.y+y});
 const makeAlliedFighter=(x,y,form,role,displayName,fit)=>({x,y,displayName,fit,hp:10});\n`;
 const api=new Function(setup+game.slice(game.indexOf('const holdReserveCost='),game.indexOf('function paintHoldSalvage'))+'return {stepHoldSalvage,callHoldReserve,formation:()=>formationEscorts};')();
 const loot={cargo:0,nextAt:100,drops:Array.from({length:5},()=>({x:50,y:50,vx:0,vy:0,until:30})),launched:0};
 const run={hold:{time:10,docked:true,phase:'combat'},salvage:loot,rescue:{craft:{x:300,y:300,hp:118,heading:0}}};
 api.stepHoldSalvage(run,0);assert.equal(loot.cargo,0);
 run.hold.docked=false;api.stepHoldSalvage(run,0);
 assert.equal(loot.cargo,5);assert.equal(loot.drops.length,0);
 assert.equal(api.callHoldReserve(run),true);assert.equal(loot.cargo,0);
 assert.equal(api.formation()[0].displayName,'Swift-2 Reserve');
 assert.equal(api.callHoldReserve(run),false);
 loot.cargo=250;
 for(let i=0;i<50;i++)assert.equal(api.callHoldReserve(run),true);
 assert.equal(api.formation().length,51);assert.equal(loot.cargo,0);
 assert.notEqual(api.formation()[0].x,api.formation()[1].x);
 api.formation()[0].hp=0;api.stepHoldSalvage(run,0);assert.equal(api.formation().length,50);
 assert.doesNotMatch(game,/holdBison|stepHoldBison|Bison-2 Wingman/);
 assert.doesNotMatch(game,/admitHoldLineEscort|escortResolute|Resolute II/);
});
