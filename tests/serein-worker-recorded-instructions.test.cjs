const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const source=fs.readFileSync(process.env.SEREIN_DOCK_JS||path.join(__dirname,'../serein-dock-concept.js'),'utf8');
for(const cargoMission of [true,false])test(`Uses approved worker audio on both dialogue attempts (cargo mission: ${cargoMission})`,async()=>{
 const plays=[], urls=[];
 const ctx=vm.createContext({
  cargoMission,workerNear:()=>true,roomSoundOn:()=>true,waitDockSound:async()=>true,
  document:{hidden:false},last:100,workerUntil:10000,cargoSceneSuspended:false,bare:false,inCockpit:false,cockpitPhase:null,feed:false,held:false,driving:false,
  bootAudio:{state:'running',decodeAudioData:async()=>({duration:5.15}),createGain:()=>({gain:{},connect(){},disconnect(){}}),createBufferSource:()=>({connect(){},disconnect(){},start(...args){plays.push(args)},stop(){}})},
  fetch:async url=>{urls.push(url);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(20)};}
 });
 const start=source.indexOf('let workerVoiceBuffer='), end=source.indexOf('// A story-only',start);
 const decl=source.match(/^const workerInstructionRecording=.+\nconst workerVoiceUrl=.+$/m)?.[0]||'';
 vm.runInContext(decl+'\n'+source.slice(start,end),ctx);
 await vm.runInContext('playWorkerVoice()',ctx);
 await vm.runInContext('playWorkerVoice()',ctx);
 assert.deepEqual(urls,['./Serein-Loading-Bay-Worker-Cargo-Instructions.mp3']);
 assert.deepEqual(plays,[[0,cargoMission?3.19:0],[0,cargoMission?3.19:0]]);
});
