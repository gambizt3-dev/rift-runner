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
 const calls=[], ring={}, original={}, sharp={}, soft={};
 const v=vm.createContext({ring,ringRender:{image:original,width:2,height:1,top:.125},stationDepthPlate:soft,stationSharpPlate:sharp,W:100,H:100,cargoMission:true,holdLift:36,launchState:null,motionPreference:{matches:false},easeLaunch:u=>u*u*(3-2*u),sceneLamps:{},drawLightField(){},paintRingPulses(){calls.push('pulses')},ctx:{save(){},restore(){},drawImage(asset){calls.push(asset)}}});
 vm.runInContext(code.slice(code.indexOf('function stationDepthMix'),code.indexOf('function extendRingLayer')),v);
 const x=s=>vm.runInContext(s,v);
 a.ok(x('stationDepthMix(null,false)')>0);
 a.equal(x('stationDepthMix({dy:-36},false)'),0);
 a.equal(x('stationDepthMix({dy:-36},true)'),0);
 x('paintStationDepth(0,0,1,0)');a.deepEqual(calls.splice(0),[sharp,soft]);
 for (const mode of ['lift','hold','out']) {
  v.launchState={mode};x('paintStationDepth(0,0,1,0)');a.deepEqual(calls.splice(0),[sharp]);
 }
 v.cargoMission=false;x('paintStationDepth(0,0,1,0)');a.deepEqual(calls.splice(0),[original,'pulses']);
 a.match(code,/paintStationDepth\(bx,by,k,t\);ctx\.drawImage\(cargoDeckTone\?\?floor/);
});

test('Serein grey grade preserves alpha and yellow hazard accents',()=>{
 const code=read('serein-dock-concept.js'),data=new Uint8ClampedArray([
  65,100,180,255, 218,158,65,229, 19,86,240,0
 ]);
 const v=vm.createContext({ctx:{getImageData:()=>({data}),putImageData(){}}});
 vm.runInContext(code.slice(code.indexOf('function neutralizeSereinMetal'),code.indexOf('function makeCargoDeckTone'))+';neutralizeSereinMetal(ctx,3,1);',v);
 a.ok(data[2]-data[0]<50,'metal loses its blue cast');
 a.ok(data[4]-data[6]>65&&data[4]-data[6]<100,'yellow hazard paint becomes muted ochre but stays distinct');
 a.ok(data[4]<200,'warning paint no longer flares as bright yellow');
 a.deepEqual([...data.slice(8)],[19,86,240,0]);
 a.equal(data[7],229);
});
