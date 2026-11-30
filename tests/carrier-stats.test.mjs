import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {handleCarrierStats} from '../server/carrier-stats.mjs';
import {sharedRosterSummary} from '../server/shared-flight.mjs';

const site='https://rift-runner.boundlessghost16.chatgpt.site',host='https://rift-runner.gambizt3.workers.dev';
const launchReady={manpower:2000,weaponPower:40,fighters:20,availableNpcPilots:50,deployedNpcPilots:0,recoveringNpcPilots:0,npcCapacity:50,heldSwift:4,heldBison:4};
const defaultPower={launchReady,manpower:3600,storedWeaponPower:72,availableNpcPilots:50,availablePlayerPilots:null,playerStoredWeaponPower:null,coverage:'verified-npc-only'};
const pegasusArmada={...defaultPower,vesselCount:2,vessels:[
 {id:'rift-carrier',name:'Pegasus',vesselClass:'Pegasus-class carrier',role:'command',forward:0,lateral:0},
 {id:'pegasus-corvette-escort',name:'Resolute',guildId:'federal-navy',vesselClass:'Corvette',hullModel:'Keel-4',multicrew:true,commanderName:'Imani Rook',commanderTitle:'Captain',role:'escort',forward:-55,lateral:42}
]};
const bifrostArmada={...defaultPower,vesselCount:1,vessels:[
 {id:'bifrost',name:'Bifrost',vesselClass:'Bifrost-class carrier',role:'command',forward:0,lateral:0}
]};
const expectedFit={engine:'stock-thruster',core:'weifer-he3-core',battery:'kestrel-h20-reserve-cell',weapons:['sparrow-s2','sparrow-s2']};
const fits={'bastion-9':expectedFit,'stocky-light-fighter':expectedFit};
function fixture(t){
 const db=new DatabaseSync(':memory:');t.after(()=>db.close());
 const migration=id=>db.exec(readFileSync(new URL('../migrations/'+id+'.sql',import.meta.url),'utf8'));
 migration('006_fighter_parking');migration('008_shared_flight');migration('009_carrier_supplies');migration('011_capital_resources');
 let now=1000000;
 const env={GALAXY_DB:{prepare(q){return {bind(v,at){return {first:async()=>db.prepare(q).get({1:v,2:at})};}};}}};
 const fetch=(id,method='GET',origin=site,query='')=>handleCarrierStats(
  new Request(host+'/api/multicrew/vessels/'+id+'/stats'+query,{method,headers:{origin}}),env,()=>now);
 const park=(secret,hull,vessel,bay)=>db.prepare('INSERT INTO rift_fighter_parking VALUES(?,?,?,?,1)').run(secret.repeat(64),hull,vessel,bay);
 return {db,fetch,park,migration,time:()=>now,advance:ms=>{now+=ms;}};
}
test('stocks seed once and distinct berth owners count independently on each carrier',async t=>{
 const {db,fetch,park,migration}=fixture(t);
 db.exec("UPDATE rift_carrier_supplies SET supply=93 WHERE vessel_id='bifrost'");
 migration('009_carrier_supplies');
 park('a','rift-fighter','rift-carrier',1);
 park('a','bastion-9','rift-carrier',2);
 park('b','rift-fighter','rift-carrier',1);
 park('a','stocky-light-fighter','bifrost',4);
 const pegasus=await fetch('rift-carrier');
 assert.equal(pegasus.headers.get('access-control-allow-origin'),site);
 assert.equal(pegasus.headers.get('access-control-allow-credentials'),null);
 assert.equal(pegasus.headers.get('cache-control'),'public, max-age=15');
 assert.deepEqual(await pegasus.json(),{version:1,vesselId:'rift-carrier',armada:pegasusArmada,supply:100,capitalResources:{he3:300,credits:5000,metals:400},playerPilotsAboard:2,playersWithInsideShips:2,npcPilotsAboard:50,carrierRift4sInside:20,carrierFitsByHull:fits,carrierShipsByHull:{'rift-fighter':20,'bastion-9':4,'stocky-light-fighter':4,'civilian-freighter':5},playerShipsByHull:{'rift-fighter':2,'bastion-9':1,'stocky-light-fighter':0},availableShips:20,availablePilots:50,carrierFighterStock:20,manpower:1000,npcPilots:{available:50,deployed:0,replenishing:0,capacity:50}});
 assert.deepEqual(await (await fetch('bifrost')).json(),{version:1,vesselId:'bifrost',armada:bifrostArmada,supply:93,capitalResources:null,playerPilotsAboard:1,playersWithInsideShips:1,npcPilotsAboard:50,carrierRift4sInside:20,carrierFitsByHull:fits,carrierShipsByHull:{'rift-fighter':20,'bastion-9':4,'stocky-light-fighter':4,'civilian-freighter':0},playerShipsByHull:{'rift-fighter':0,'bastion-9':0,'stocky-light-fighter':1},availableShips:20,availablePilots:50,carrierFighterStock:20,manpower:1000,npcPilots:{available:50,deployed:0,replenishing:0,capacity:50}});
 db.exec("UPDATE rift_fighter_parking SET vessel_id='bifrost' WHERE namespace_hash LIKE 'b%'");
 assert.equal((await (await fetch('rift-carrier')).json()).playerPilotsAboard,1);
 assert.equal((await (await fetch('bifrost')).json()).playerPilotsAboard,2);
});
test('other routes are unclaimed and writes, cross-origin access, and missing stock fail closed',async t=>{
 const {db,fetch}=fixture(t);
 assert.equal(await fetch('blackwake'),null);
 assert.equal((await fetch('bifrost','POST')).status,405);
 assert.equal((await fetch('bifrost','GET','https://example.com')).status,403);
 assert.equal((await fetch('bifrost','GET',site,'?roster=true')).status,400);
 db.exec("DELETE FROM rift_carrier_supplies WHERE vessel_id='bifrost'");
 const failure=await fetch('bifrost');
 assert.equal(failure.status,503);
 assert.equal(failure.headers.get('cache-control'),'no-store');
 assert.deepEqual(await failure.json(),{error:'CARRIER_STATS_UNAVAILABLE'});
});
test('carrier-owned Rift-3 stock minus active deployments times ready NPC pilots defines manpower',async t=>{
 const {db,fetch,park,time,advance}=fixture(t);
 park('a','rift-fighter','bifrost',1);park('b','bastion-9','bifrost',1);
 const model={status:'running',instance:'opaque',end:time()+120000,carrierStock:{bifrost:19,'rift-carrier':20},carrierSpecialStock:{bifrost:{'bastion-9':3,'stocky-light-fighter':2}},
  roster:[{vessel:'bifrost',slot:1,readyAt:0,lease:'opaque'},{vessel:'bifrost',slot:2,readyAt:0,lease:null}]};
 db.prepare("INSERT INTO rift_shared_flight VALUES('blackwake',1,?)").run(JSON.stringify(model));
 const stats=await (await fetch('bifrost')).json();
 assert.deepEqual(stats.armada,{...bifrostArmada,manpower:2744,storedWeaponPower:56,availableNpcPilots:49,launchReady:{...launchReady,manpower:1764,weaponPower:36,fighters:18,availableNpcPilots:49,deployedNpcPilots:1,heldSwift:3,heldBison:2}});
 assert.deepEqual(stats.carrierFitsByHull,fits);
 assert.deepEqual(stats.carrierShipsByHull,{'rift-fighter':18,'bastion-9':3,'stocky-light-fighter':2,'civilian-freighter':0});
 assert.equal(stats.availableShips,18);assert.equal(stats.carrierFighterStock,19);
 assert.equal(stats.availablePilots,49);assert.equal(stats.manpower,882);
 assert.equal(stats.playerPilotsAboard,2);assert.equal(JSON.stringify(stats).includes('opaque'),false);
 advance(120001);
 const stale=await (await fetch('bifrost')).json();
 assert.equal(stale.availableShips,19);assert.equal(stale.manpower,950);
 assert.equal(stale.armada.manpower,2900);
 assert.equal((await (await fetch('rift-carrier')).json()).armada.manpower,3600); // keep the other Armada isolated
});
test('counts internal hulls only and excludes the particular hull actively away in a shared round',async t=>{
 const {db,fetch,park,time,advance}=fixture(t);
 park('a','rift-fighter','bifrost',1);park('a','bastion-9','bifrost',2);park('b','stocky-light-fighter','rift-carrier',6);
 // Production storage currently rejects other bays; simulate a future exterior row.
 db.exec('PRAGMA ignore_check_constraints=ON');park('c','stocky-light-fighter','bifrost',7);db.exec('PRAGMA ignore_check_constraints=OFF');
 const model={status:'running',instance:'private-round-id',end:time()+120000,
  players:[{namespace:'a'.repeat(64),touchedAt:time(),ship:{vessel:'bifrost',hull:'rift-fighter'}},
   {namespace:'b'.repeat(64),touchedAt:time(),ship:{vessel:'bifrost',hull:'stocky-light-fighter'}}],
  roster:[{vessel:'bifrost',slot:1,readyAt:0,lease:'private-round-id'},{vessel:'bifrost',slot:2,readyAt:time()+120000,lease:null}]};
 db.prepare("INSERT INTO rift_shared_flight VALUES('blackwake',1,?)").run(JSON.stringify(model));
 const inside=await (await fetch('bifrost')).json();
 assert.deepEqual(inside.playerShipsByHull,{'rift-fighter':0,'bastion-9':1,'stocky-light-fighter':0});
 assert.equal(inside.playersWithInsideShips,1);
 assert.equal(inside.npcPilotsAboard,48);
 assert.equal(inside.carrierRift4sInside,19);
 assert.equal(JSON.stringify(inside).includes('private-round-id'),false);
 assert.equal(JSON.stringify(inside).includes('a'.repeat(64)),false);
 assert.equal((await (await fetch('rift-carrier')).json()).playerShipsByHull['stocky-light-fighter'],1);
 advance(30001);
 const released=await (await fetch('bifrost')).json();
 assert.equal(released.playerShipsByHull['rift-fighter'],1);
 assert.equal(released.playersWithInsideShips,1);
});


test('Capital stock accepts zero, cannot go negative, and is not reseeded on migration',async t=>{
 const {db,fetch,migration}=fixture(t);
 db.exec("UPDATE rift_capital_resources SET he3=0,credits=4000 WHERE vessel_id='rift-carrier'");
 migration('011_capital_resources');
 assert.deepEqual((await (await fetch('rift-carrier')).json()).capitalResources,{he3:0,credits:4000,metals:400});
 assert.throws(()=>db.exec("UPDATE rift_capital_resources SET metals=-1"),/check constraint/i);
 assert.equal((await (await fetch('bifrost')).json()).capitalResources,null);
});

test('stored Swift and Bison reserves do not prop up launch-ready strength, even when every pilot is ready',async t=>{
 const {db,fetch,time}=fixture(t);
 const model={status:'complete',instance:'finished',end:time()-1,carrierStock:{bifrost:0,'rift-carrier':6},
  roster:Array.from({length:10},(_,slot)=>({vessel:'rift-carrier',slot:slot+1,readyAt:time()+3600000,lease:null}))};
 db.prepare("INSERT INTO rift_shared_flight VALUES('blackwake',1,?)").run(JSON.stringify(model));
 const [pegasus,bifrost]=await Promise.all(['rift-carrier','bifrost'].map(async id=>(await fetch(id)).json()));
 assert.equal(pegasus.armada.manpower,1760);
 assert.equal(bifrost.armada.manpower,1600);
 assert.deepEqual(pegasus.armada.launchReady,{...launchReady,manpower:480,weaponPower:12,fighters:6,availableNpcPilots:40,recoveringNpcPilots:10});
 assert.deepEqual(bifrost.armada.launchReady,{...launchReady,manpower:0,weaponPower:0,fighters:0});
 assert.equal(pegasus.armada.vesselCount,2);assert.equal(bifrost.armada.vesselCount,1);
});

test('Pegasus freighters are carrier-owned and a depleted reserve never reseeds',async t=>{
 const {db,fetch,time}=fixture(t);
 const first=await (await fetch('rift-carrier')).json();
 assert.equal(first.carrierShipsByHull['civilian-freighter'],5);
 assert.equal(Object.hasOwn(first.playerShipsByHull,'civilian-freighter'),false);
 const model={status:'complete',instance:'closed',end:time()-1,carrierSpecialStock:{'rift-carrier':{'bastion-9':4,'stocky-light-fighter':4,'civilian-freighter':0}}};
 db.prepare("INSERT INTO rift_shared_flight VALUES('blackwake',1,?)").run(JSON.stringify(model));
 const depleted=await (await fetch('rift-carrier')).json();
 assert.equal(depleted.carrierShipsByHull['civilian-freighter'],0);
 assert.equal(depleted.armada.launchReady.manpower,first.armada.launchReady.manpower,'unarmed logistics stock never adds weapon power');
});

test('50 is a starting roster, not a crew limit',()=>{
 const roster=Array.from({length:72},(_,i)=>({vessel:'rift-carrier',slot:i+1,generation:1,readyAt:0,lease:null}));
 const totals=sharedRosterSummary({roster},0);
 assert.deepEqual(totals['rift-carrier'],{available:72,deployed:0,replenishing:0,capacity:72});
 assert.equal(totals.bifrost.available,50);
});
