const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const code=read('game.js');
const excerpt=(a,b)=>{const i=code.indexOf(a),j=code.indexOf(b,i);assert.ok(i>=0&&j>i,a);return code.slice(i,j);};
function load(story=read('story-book.js')){
 const ctx=vm.createContext({});
 vm.runInContext('globalThis.window=globalThis;',ctx);
 vm.runInContext(story,ctx);vm.runInContext(read('director-scenes.js'),ctx);
 return ctx;
}
test('Supply Run rehearsal uses approved recordings and caption beats for both carriers',()=>{
 const {RiftDirector:D,RiftStoryBook:book}=load();
 const source=book.chapters.supply.sereinRadio;
 const manifests=JSON.parse(read('server/live-release-manifest.json')).files;
 assert.equal(source.id,D.sereinId);
 for(const bifrost of [false,true]){
  const scene=D.sereinScene(source,bifrost);
  const clips=[],spoken=[];
  const run=D.runner(scene,({phase,event})=>{
   if(phase!=='start')return;
   spoken.push(event.text);if(event.recording)clips.push(event.recording);
  });
  for(let i=0;i<500&&!run.done;i++)run.update(.2);
  assert.equal(run.done,true);
  const cues=['traffic','dock','farewell','hot-mic','apology'].map(p=>D.sereinCue(p,bifrost));
  assert.equal(JSON.stringify(clips),JSON.stringify(cues.map(c=>c.file)));
  assert.equal(JSON.stringify(spoken),JSON.stringify(cues.flatMap(c=>c.beats.map(b=>b[1]))));
  for(const {file} of cues)assert.equal(manifests['/'+file]?.type,'audio/mpeg',file);
  assert.match(spoken[0],bifrost?/Bifrost freighter/:/Pegasus freighter/);
  assert.equal(scene.events.find(e=>e.id==='hot-mic-2').speaker,'coworker');
  assert.equal(scene.events.find(e=>e.id==='hot-mic-1').carryVoice,true);
 }
 assert.equal(D.sereinCue('hot-mic',true),D.sereinCue('hot-mic',false));
 const bad=JSON.parse(JSON.stringify(source));bad.bifrost.dock.file='../wrong.mp3';
 assert.throws(()=>D.sereinScene(bad,true),/recording/);
});
test('mission radio triggers read edited captions from the same script without changing the docking gates',()=>{
 const original=read('story-book.js'),line='Sorry about that. Busy shift.',edit='Thanks for holding. Busy shift.';
 assert.equal(original.split(line).length,2);
 const ctx=load(original.replace(line,edit));
 const D=ctx.RiftDirector,source=ctx.RiftStoryBook.chapters.supply.sereinRadio;
 assert.ok(D.sereinScene(source,false).events.some(e=>e.text===edit));
 const calls=[],bifrostCapital={};
 Object.assign(ctx,{
  bifrostCapital,soundOn:false,document:{hidden:false},elapsed:10,landingRequest:null,capitalShip:null,
  audio:null,master:null,supplyDockVoice:null,tone(){},
  playSupplyDockVoice(request,url,seconds,open,gain){calls.push({url,seconds,open,gain});request.started=ctx.elapsed;request.replyAt=ctx.elapsed+seconds;request.hardEnd=request.replyAt+5;},
  receiveSupplyClearance(zone){zone.call=null;zone.cleared=true;}
 });
 vm.runInContext(excerpt('const supplyRadioCue=', 'const supplyDockPortrait=')+
   excerpt('function beginSupplyFarewell(', 'const supplyApologyPortrait=')+
   excerpt('const supplyMicDropouts=', 'function receiveSupplyClearance(')+
   'globalThis.fixture={supplyRadioCue,beginSupplyFarewell,advanceSupplyHotMic,advanceSupplyDockRadio};',ctx);
 for(const isBifrost of [false,true]){
  const f=ctx.fixture, zone={ship:{vessel:isBifrost?bifrostCapital:{}},trafficVessel:isBifrost?'Bifrost':'Pegasus',call:{phase:'pilot',replyAt:25}};
  ctx.elapsed=24;f.advanceSupplyDockRadio(zone);assert.equal(calls.length,0);
  ctx.elapsed=25;f.advanceSupplyDockRadio(zone);
  assert.equal(zone.call.phase,'station');
  const cue=f.supplyRadioCue('dock',zone);
  assert.equal(calls.shift().url,isBifrost?null:'./'+D.sereinCue('dock',false).file);
  if(!isBifrost)assert.equal(D.sereinBeat(cue,4.78)[1],edit);
  ctx.elapsed=zone.call.replyAt;f.advanceSupplyDockRadio(zone);assert.equal(zone.cleared,true);
  f.beginSupplyFarewell(zone);assert.equal(calls.shift().url,isBifrost?null:'./'+D.sereinCue('farewell',false).file);
  ctx.elapsed=zone.farewell.replyAt+1;f.advanceSupplyHotMic(zone);assert.equal(calls.length,0);
  zone.departedCargoBerth=true;f.advanceSupplyHotMic(zone);assert.equal(calls.length,0);
  ctx.elapsed=zone.farewell.complaintAt;f.advanceSupplyHotMic(zone);
  const complaint=calls.shift();assert.equal(complaint.url,'./'+D.sereinCue('hot-mic',isBifrost).file);assert.equal(complaint.gain,.92);
  ctx.elapsed=zone.farewell.replyAt;f.advanceSupplyHotMic(zone);
  ctx.elapsed=zone.farewell.apologyAt;f.advanceSupplyHotMic(zone);
  assert.equal(calls.shift().url,isBifrost?null:'./'+D.sereinCue('apology',false).file);
 }
});
