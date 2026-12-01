const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
test('each saved character keeps their profile art and gets the matching flight portrait in comms',()=>{
 let profile={version:2,callsign:'Saved callsign'};
 const v=vm.createContext({window:{},localStorage:{getItem:()=>JSON.stringify(profile)}});
 vm.runInContext(read('player-character-roster.js'),v);
 const r=v.window.RiftPlayerRoster;
 for(const id of ['andy','aya','ellis','nia']){
  profile.avatar=id;
  const normal=r.selected(),flight=r.selectedForComms();
  a.equal(normal.src,r.entries[id].src);a.equal(flight.src,'./pilot-'+id+'-flight-comms.webp');
  a.equal(flight.voice,normal.voice);a.equal(flight.callsign,normal.callsign);
  a.ok(fs.statSync(__dirname+'/../'+flight.src).size>0);
 }
 profile={version:2,callsign:'Andy'};a.equal(r.selectedForComms().id,'andy');
 profile={version:2,callsign:'Andy',avatar:'invalid'};a.equal(r.selectedForComms(),null);
 a.equal(read('game.js').match(/RiftPlayerRoster\?\.selectedForComms\?\.\(\)/g).length,3);
});
test('Serein separates stationary and lifting deck shots without filtering the deck or concept',()=>{
 const code=process.env.RIFT_TEST_DOCK?fs.readFileSync(process.env.RIFT_TEST_DOCK,'utf8'):read('serein-dock-concept.js');
 const calls=[], ring={}, sharp={}, soft={};
 const v=vm.createContext({ring,ringRender:{image:sharp,width:2,height:1,top:.125},stationDepthPlate:soft,W:100,H:100,cargoMission:true,holdLift:36,launchState:null,motionPreference:{matches:false},easeLaunch:u=>u*u*(3-2*u),sceneLamps:{},drawLightField(){},paintRingPulses(){calls.push('pulses')},ctx:{save(){},restore(){},drawImage(asset){calls.push(asset)}}});
 vm.runInContext(code.slice(code.indexOf('function stationDepthMix'),code.indexOf('function extendRingLayer')),v);
 const x=s=>vm.runInContext(s,v);
 a.ok(x('stationDepthMix({dy:-36},false)')>x('stationDepthMix(null,false)'));
 a.equal(x('stationDepthMix({dy:-36},true)'),x('stationDepthMix(null,true)'));
 x('paintStationDepth(0,0,1,0)');a.deepEqual(calls.splice(0),[sharp,soft]);
 v.cargoMission=false;x('paintStationDepth(0,0,1,0)');a.deepEqual(calls.splice(0),[sharp,'pulses']);
 a.match(code,/paintStationDepth\(bx,by,k,t\);ctx\.drawImage\(cargoDeckTone\?\?floor/);
});
