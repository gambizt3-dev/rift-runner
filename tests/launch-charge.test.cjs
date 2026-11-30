const {test}=require('node:test'),assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm'),path=require('node:path');
const src=readFileSync(process.env.RIFT_TEST_GAME||path.join(__dirname,'../game.js'),'utf8');
const extract=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
test('fresh local sorties leave the deck with the installed cell full and can fire a burst',()=>{
 const p={he3:0,flightModules:{storage:{spec:{capacityHe3:1500}}}};
 const v={p,fittedBattery:()=>({capacityHe3:1000}),clamp:(n,min,max)=>Math.max(min,Math.min(max,n))};
 const fill=runInNewContext(extract('function primeSortieHe3','function start(mode')+extract('function spendShotHe3','function showFlightPower')+';primeSortieHe3',v);
 fill(p);assert.equal(p.he3,1500);
 for(let shot=0;shot<6;shot++)assert.equal(v.spendShotHe3(1),true);
 assert.equal(p.he3,1494);
 delete p.flightModules;fill(p);assert.equal(p.he3,1000);
 v.fittedBattery=()=>null;fill(p);assert.equal(p.he3,0);
 assert.match(src,/resetField\(cinematic\);primeSortieHe3\(p,carriedHe3\);showFlightPower\(\)/);
});
test('existing charge, even zero, is passed through all arena transitions; only a fresh sortie is supplied',()=>{
 const v={fittedBattery:()=>({capacityHe3:1000}),clamp:(n,min,max)=>Math.max(min,Math.min(max,n))};
 const fill=runInNewContext(extract('function primeSortieHe3','function start(mode')+';primeSortieHe3',v);
 const p={he3:500};
 for(const [charge,expected] of [[0,0],[42,42],[1499,1000]]){fill(p,charge);assert.equal(p.he3,expected);}
 assert.match(src,/start\(sortie\.mode,false,sortie\.check,undefined,resources\.he3\)/);
 assert.match(src,/start\(entering,false,undefined,undefined,ship\.he3\)/);
 assert.match(src,/tileReturn,resolutePlan\}\),false,sortie\.check,undefined,resources\.he3\)/);
 assert.match(src,/missionInbound:inbound\}:sortie\.mode,false,sortie\.check,undefined,resources\.he3\)/);
});
