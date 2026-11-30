const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(process.env.FLEET_GAME_SOURCE??path.join(__dirname,'../game.js'),'utf8');
const part=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const rules=source.match(/boundaryExit:Object.freeze\((\{[^}]+\})\)/)[1];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function fixture(mode,edge,remaining=80){
 const vector=({north:[0,-1],east:[1,0],south:[0,1],west:[-1,0]})[edge];
 const axis=vector[0]?'x':'y',sign=vector[0]||vector[1],line=500;
 const p={x:500,y:500,r:12,aim:Math.atan2(vector[1],vector[0]),vx:108*vector[0],vy:108*vector[1],hp:35,speed:175};
 p[axis]=line-sign*remaining;
 const view={x:p.x-210,y:p.y-375,w:420,h:750,zoom:1},vessel={phase:'flight',hull:[{x:500,y:380,r:40}],y:380,worldScale:{length:80}};
 const gate={axis,sign,line,vector,crossed:true};
 const sortie={mode:{...mode},piloted:true,sereinRouteStart:line-sign*1200};
 const box=vm.createContext({gate,view,sortie,p,capitalShip:vessel,pendingCarrierSortie:sortie,privateCrossRun:null,state:'play',flightMode:{},
  motion:{matches:false},flightCamera:()=>view,hasBattleFleetCamera:()=>true,capitalCourse:{height:80},
  advanceResoluteDeparture(){},sereinStoryStation:s=>!!s.mode.serein,waitingMissionRally:()=>null,clamp,
  elapsed:10,clearInput(){box.captures++;},beginSereinDeparture(s){s.sereinDeparture={clock:0,radioClock:0,exteriorShot:{clock:0}};},
  sereinGreetingLead:5.8,sereinClosingBanterSeconds:5.41,sereinPilotFraction:.25,sereinRadioLead:23.4,sereinDepartureAfterVoice:1.7,sereinDepartureSeconds:3.05,sereinExteriorAt:.16,TAU:Math.PI*2,
  positionSereinEscort(s){s.escort={aim:0};},headingDelta:(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)),
  carrierSortieCurrent:()=>true,failCarrierSortie(){throw Error('Unexpected route failure');},syncArenaMusic(){},updateFlightVisual(){},
  transferCarrierSortie(s){assert.equal(s,sortie);box.transfers++;},privateCrossTransition(route){box.transfers++;box.destination=route[1];},
  captures:0,transfers:0});
 const js='const freeFlightFleetLayer={boundaryExit:'+rules+'};'+part('const missionBorderOn=','\nfunction transferCarrierSortie(');
 vm.runInContext(js,box);return {box,p,gate,sortie,run:code=>vm.runInContext(code,box)};
}
test('the shared route accelerates and fully leaves the viewport before transferring on all four edges',()=>{
 for(const [edge,mode] of [['north',{scoutReplay:true}],['south',{loaner:'rift-fighter'}],['west',{tileTest:true}],['east',{supplyRun:true}]]){
  const {box,p,gate,run}=fixture(mode,edge);
  assert.equal(run('tryMissionBorder(sortie,gate,false,true)'),false,'parallel drift');
  assert.equal(run('tryMissionBorder(sortie,gate,true,false)'),false,'stationary');
  assert.equal(run('tryMissionBorder(sortie,gate,true,true)'),true,edge);
  assert.equal(box.captures,1);
  const leg=run('missionBorderOn()');
  const speeds=[.1,.4,.4].map(t=>{run('updateMissionBorder('+t+')');return Math.hypot(p.vx,p.vy);});
  assert.ok(speeds[0]<speeds[1]&&speeds[1]<speeds[2],edge);
  assert.equal(box.transfers,0);
  run('updateMissionBorder(missionBorderOn().duration-missionBorderOn().clock)');
  assert.equal(box.transfers,1);
  assert.equal(run('missionBorderOn()'),null);
  const start=gate.axis==='x'?box.view.x:box.view.y,span=gate.axis==='x'?box.view.w:box.view.h;
  assert.ok((p[gate.axis]-(gate.sign>0?start+span:start))*gate.sign>p.r,edge);
  assert.ok(leg.range>=80);
 }
});
test('required formations still block launch and an uncharted sortie cannot take over',()=>{
 const {box,run,sortie}=fixture({quest:'intercept'},'north');
 sortie.rally={joined:false};
 assert.equal(run('tryMissionBorder(sortie,gate,true,true)'),false);
 sortie.rally.joined=true;
 assert.equal(run('tryMissionBorder(null,gate,true,true)'),false);
 assert.equal(box.transfers,0);
});
test('Private Cross-map departure shares the same exit before entering Battle',()=>{
 const {box,run}=fixture({},'north');
 box.pendingCarrierSortie=null;
 box.privateCrossRun={session:{view:()=>({current:'south'})}};
 assert.equal(run("tryPrivateFleetBoundary(privateCrossRun,['north','battle'],gate,true,true)"),true);
 assert.equal(box.transfers,0);
 run('updateMissionBorder(missionBorderOn().duration)');
 assert.equal(box.transfers,1);
 assert.equal(box.destination,'battle');
});
test('the Serein overlay keeps the quarter-route handoff and waits to radio until clear of the carrier',()=>{
 const {run,box,sortie,p}=fixture({supplyRun:true,serein:true},'north',960);
 sortie.sereinEscort={};sortie.sereinEscortJoined=true;
 box.capitalShip.hull=[{y:1280,x:500,r:30}];
 assert.equal(run('tryMissionBorder(sortie,gate,true,true)'),false,'pilot is only 20% through the route');
 p.y=1350;
 assert.equal(run('tryMissionBorder(sortie,gate,true,true)'),true);
 assert.ok(run('missionBorderOn().leadSeconds')>0);
 run('updateMissionBorder(missionBorderOn().leadSeconds/2)');
 assert.equal(sortie.sereinDeparture.radioClock,0);
 run('updateMissionBorder(missionBorderOn().leadSeconds/2+.3)');
 assert.ok(p.y<1250&&sortie.sereinDeparture.radioClock>.16);
 assert.equal(box.transfers,0);
});
