const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('the shared Fleet Map default reaches both carriers, sortie staging, and Director; labs bypass it',()=>{
 const source=read('game.js');
 const slice=(a,b)=>{
  const start=source.indexOf(a),end=source.indexOf(b,start);
  assert.ok(start>=0&&end>start,a);
  return source.slice(start,end);
 };
 const layer=slice('const freeFlightFleetLayer=', 'const privateCrossFields=');
 const tuning=layer.replace('maxOffset:.10','maxOffset:.16');
 assert.notEqual(layer,tuning);
 const parts=tuning+slice('const carrierDepartureFlight=', 'const bifrostTestFlight=')+
  slice('const bifrostModes=', 'const escortFlight=')+
  slice('function stageCarrierSortie(', '// Tactical separation')+
  slice('function launchSoloScenario(', 'function hasFlightScenarioAssets(')+
  slice('function stageSupplyRun(', 'function supplyLoadMass(')+
  slice('function directorStart(', 'function directorGuide(')+
  slice('function launchRedGrinSimulator(', 'hangarSimulator?.addEventListener');
 const starts=[],mock={
  Object,Map,WeakMap,Math,URLSearchParams,state:'menu',mainScreen:{hidden:false},hangarDialog:{open:false},document:{hidden:false},
  bifrostCapital:{id:'bifrost'},pegasusCapital:{id:'rift-carrier'},capitalTestFlight:{capital:true,hull:'none',credits:false},starterHullId:'rift-fighter',
  supplyFlight:{supplyRun:true},supplyHull:'civilian-freighter',supplyOrder:()=>({acceptedAt:20,equippedAt:22,stationId:'serein-resupply',edge:'north'}),
  supplyPort:()=>({id:'serein-resupply',name:'Serein'}),tileDirections:{north:[0,-1]},supplyOpposite:{north:'south'},
  supplyFromBifrost:()=>mock.carrier==='bifrost',supplyArrived:()=>true,currentCharacterGeneration:()=>1,
  supplyAttempt:null,window:{},sereinStoryStation:()=>true,warmSereinCinema(){},
  syncArrivalControls(){},updateDuelReadout(){},hasFlightScenarioAssets:()=>true,missionWingPolicy:()=>null,corsairTileTest:{id:'corsair'},fourWayOrigins:{},
  pendingCarrierSortie:null,onlineBattle:null,directorFlight:null,directorEmbedded:()=>true,start(mode){starts.push(mode);return true;},
  startPrivateCrossMap(mode){starts.push(mode);return true;},
  routeParked:false,boarding:null,cockpitSession:null,formationStage:false,returnFlightToCarrier:false,unlockAudio(){},syncArenaMusic(){}
 };
 const box=vm.createContext(mock);
 vm.runInContext(parts+String.raw`
  const testFighter={id:'rift-fighter'};
  launchSoloScenario(freeFlight,'Free Flight');
  launchSoloScenario(bifrostFreeFlight,'Free Flight');
  launchSoloScenario(privateCrossHome,'Private Cross-map');
  for(const scenario of [{quest:'intercept'},{scoutReplay:true},{quest:'ace'},{quest:'rendezvous'},{id:'legacy-simulator',loaner:testFighter.id}]){
   launchSoloScenario(scenario,'Scenario');launchSoloScenario(atBifrost(scenario),'Scenario');
  }
  globalThis.carrier='rift-carrier';stageSupplyRun(1,20);
  globalThis.carrier='bifrost';stageSupplyRun(1,20);
  directorStart();
  launchRedGrinSimulator({isTrusted:true,currentTarget:{closest:()=>true}},{id:'scale-free-fly',loaner:testFighter.id,scaleFly:true});
  launchSoloScenario({id:'watch',simWatch:'Observer'},'Watch');
 `,box);
 assert.equal(starts.length,18);
 const [first]=starts;
 for(const mode of starts.slice(0,-2)){
  assert.equal(mode.fleetLayer,first.fleetLayer,mode.id);
  assert.equal(mode.fleetLayer.capitalCamera.maxOffset,.16,mode.id);
 }
 assert.equal(starts[1].capitalVessel.id,'bifrost');
 assert.equal(starts.at(-4).supplyRun,true);
 assert.equal(starts.at(-4).capitalVessel.id,'bifrost');
 assert.equal(starts.at(-3).directorPreview,true);
 assert.equal(starts.at(-3).loaner,'rift-fighter');
 assert.equal(starts.at(-2).scaleFly,true);
 assert.equal(starts.at(-2).fleetLayer,undefined);
 assert.equal(starts.at(-1).fleetLayer,undefined);
});

test('registry keeps its stable legacy slot and damage state for different hulls remains independent',()=>{
 const state=new Map(),box=vm.createContext({window:{localStorage:{
  getItem:key=>state.get(key)??null,setItem:(key,value)=>state.set(key,value)
 }}});
 vm.runInContext(read('fighter-registry.js'),box);
 const registry=box.window.RiftFighters,rift='rift-fighter',bison='stocky-light-fighter',swift='bastion-9';
 assert.equal(registry.hullKey(rift),'rift-runner.hull-owned.v1');
 assert.equal(new Set([rift,bison,swift].map(registry.hullKey)).size,3);
 for(const model of [rift,bison,swift])state.set(registry.hullKey(model),JSON.stringify({hull:model,hp:registry.get(model).hullHp}));
 state.set(registry.hullKey(bison),JSON.stringify({hull:bison,hp:4}));
 assert.equal(JSON.parse(state.get(registry.hullKey(rift))).hp,registry.get(rift).hullHp);
 assert.equal(JSON.parse(state.get(registry.hullKey(swift))).hp,registry.get(swift).hullHp);
 assert.equal(registry.get(bison).hullHp,26);
});
