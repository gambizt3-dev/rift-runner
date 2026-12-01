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
test('worker retries a blocked take after audio unlock, once only',async()=>{
 const plays=[],audio={state:'suspended',currentTime:1,decodeAudioData:async()=>({duration:5.15}),
  createGain:()=>({gain:{},connect(){},disconnect(){}}),
  createBufferSource:()=>({connect(){},disconnect(){},start(...args){plays.push(args)},stop(){}})};
 const ctx=vm.createContext({cargoMission:true,workerNear:()=>true,roomSoundOn:()=>true,waitDockSound:async()=>audio.state==='running',
  document:{hidden:false},last:100,workerUntil:10000,talkingToWorker:()=>true,cargoSceneSuspended:false,bare:false,inCockpit:false,cockpitPhase:null,feed:false,held:false,driving:false,
  bootAudio:audio,fetch:async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(20)})});
 const start=source.indexOf('let workerVoiceBuffer='),end=source.indexOf('// A story-only',start);
 const decl=source.match(/^const workerInstructionRecording=.+\nconst workerVoiceUrl=.+$/m)?.[0]||'';
 vm.runInContext(decl+'\n'+source.slice(start,end),ctx);
 const run=code=>vm.runInContext(code,ctx),flush=()=>new Promise(resolve=>setImmediate(resolve));
 run('workerVoicePending=true;tryWorkerInstruction(last,true)');await flush();
 assert.equal(run('workerVoicePending'),true);
 assert.deepEqual(plays,[]);
 audio.state='running';run('last=700;tryWorkerInstruction(last)');await flush();
 assert.equal(run('workerVoicePending'),false);
 run('workerVoiceSource.onended();last=1400;tryWorkerInstruction(last)');await flush();
 assert.deepEqual(plays,[[0,3.19]]);
});
