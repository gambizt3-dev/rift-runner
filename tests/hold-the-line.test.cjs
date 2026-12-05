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

test('Resolute II joins exactly after wave ten, trails the lead, and does not respawn',()=>{
 const g=fs.readFileSync('game.js','utf8');
 const first=g.indexOf('const holdLineRestPos='),last=g.indexOf('function holdLineContact',first);
 const build=new Function(`const arcadeRun=null,p={};
 const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
 const headingDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
 const smoothBerth=x=>{const t=clamp(x,0,1);return t*t*(3-2*t)};
 const fitArcadeResoluteShields=c=>c.shield=25,positionResoluteHull=c=>c.hullSections=[];
 const placeArcadeResolute=(c,x,y)=>Object.assign(c,{x,y});\n`+g.slice(first,last)+
 'return {admitHoldLineEscort,stepHoldLinePatrol,holdLineEscort,holdLinePatrolPose};');
 const api=build();
 const h=mode.create(), lead={hp:118,heading:0};const r={hold:h,patrol:{x:0,y:0},rescue:{craft:lead}};
 h.cleared=9;api.admitHoldLineEscort(r);assert.equal(api.holdLineEscort(r),null);
 h.cleared=10;h.time=45;api.admitHoldLineEscort(r);
 const wing=api.holdLineEscort(r);
 assert.equal(wing.hp,118);assert.equal(wing.shield,25);assert.notEqual(wing,lead);
 let minimum=Infinity;
 for(let i=0;i<1200;i++){
  h.time+=.05;api.stepHoldLinePatrol(r,.05);
  minimum=Math.min(minimum,Math.hypot(lead.x-wing.x,lead.y-wing.y));
 }
 assert(minimum>320);assert(Math.hypot(lead.x-wing.x,lead.y-wing.y)<390);
 const expected=api.holdLinePatrolPose(r.patrol,h.time*.059-.6);
 assert(Math.hypot(wing.x-expected.x,wing.y-expected.y)<1e-8);
 wing.hp=0;h.cleared=11;api.admitHoldLineEscort(r);
 assert.equal(r.escortResolute,wing);assert.equal(api.holdLineEscort(r),null);
 assert.equal(r.rescue.craft,lead);
 assert.match(g,/admitHoldLineEscort\(run\);\s*holdLineApi\(\).save\(h.cleared\)/);
 assert.match(g,/advanceResoluteGun\(dt,rivals,obstacles,escort\)/);
 assert.match(g,/queueArcadeResoluteBarrier\(t,escortCorvette,events\)/);
});

test('Bison wing launches after Wave 5, repairs fully inside, then returns to loose escort',()=>{
 const g=fs.readFileSync('game.js','utf8');
 const first=g.indexOf('const holdBisonActive='),last=g.indexOf('function paintHoldBisonBay',first);
 const build=new Function(`const arcadeRun=null;let formationEscorts=[];
 const resolutePad={center:56,y:0},arcadeBay={scale:.33},wingmanFormations={'echelon-right':{}};
 const arcadeBisonFit=()=>({he3Capacity:25});
 const makeAlliedFighter=(x,y,form,role,displayName,fit)=>({x,y,hp:20,maxHp:20,fit});
 const holdLineApi=()=>({repairSeconds:240});
 const smoothBerth=n=>{const t=Math.max(0,Math.min(1,n));return t*t*(3-2*t);};
 const resoluteOffset=(c,a,x,y)=>({x:c.x+Math.cos(a)*x-Math.sin(a)*y,y:c.y+Math.sin(a)*x+Math.cos(a)*y});\n`+
 g.slice(first,last)+'return {stepHoldBison,holdBisonBayPose,holdBisonActive,active:()=>formationEscorts};');
 const api=build(),h=mode.create(),lead={x:100,y:200,heading:0,hp:118,vx:0,vy:0},run={hold:h,rescue:{craft:lead}};
 h.cleared=4;api.stepHoldBison(run);assert.equal(run.bison,undefined);
 h.cleared=5;api.stepHoldBison(run);assert.equal(run.bison.phase,'launch');
 assert.equal(api.active().length,0);
 h.time=2.7;api.stepHoldBison(run);
 const b=run.bison,s=api.holdBisonActive(run);
 assert.equal(api.active().length,1);assert.equal(s.holdBison,true);
 s.hp=10;api.stepHoldBison(run);assert.equal(b.phase,'patrol');
 s.hp=9;api.stepHoldBison(run);assert.equal(b.phase,'dock');assert.equal(api.active().length,0);
 const capture=api.holdBisonBayPose(b,lead,6.5);
 assert(Math.hypot(capture.x-lead.x,capture.y-lead.y)<1e-6);
 h.time=6.5;api.stepHoldBison(run);assert.equal(b.phase,'repair');
 assert(Math.abs(b.readyAt-h.time-132)<1e-6);
 h.time=b.readyAt-.01;api.stepHoldBison(run);assert.equal(b.phase,'repair');assert.equal(s.hp,9);
 h.time=b.readyAt;api.stepHoldBison(run);assert.equal(b.phase,'launch');assert.equal(s.hp,20);
 h.time+=2.7;api.stepHoldBison(run);assert.equal(api.active()[0],s);
 api.stepHoldBison(run);assert.equal(api.active().length,1);
 assert.equal(h.berths.bison,0);
 s.hp=0;api.stepHoldBison(run);assert.equal(b.phase,'lost');assert.equal(api.active().length,0);
 assert.match(g,/formation=!ally.holdBison&&wingmanOrder==='formation'/);
 assert.match(g,/point.x=craft.x\+196\*Math.cos/);
});
