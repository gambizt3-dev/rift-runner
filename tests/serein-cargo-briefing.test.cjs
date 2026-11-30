const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const book=read('story-book.js');
const dock=read('serein-dock-concept.js');
const declarations=dock.slice(dock.indexOf('let workerPending=false,'),dock.indexOf('const workerIdleCycle'));
const update=dock.slice(dock.indexOf('function updateWorkerMessage('),dock.indexOf('function updateBoardCue('));
function fixture({cargoMission=true,sound=true}={}){
 const frames={audioStarts:0,documents:{textContent:null},urls:[]};
 let resolve;
 const delayed=new Promise(r=>resolve=r);
 const box=vm.createContext({cargoMission,last:1000,fetch:async url=>(frames.urls.push(url),{ok:true,arrayBuffer:async()=>new ArrayBuffer(0)}),
  bootAudio:{state:'running',currentTime:80,destination:{},decodeAudioData:()=>delayed,createBufferSource:()=>({connect(){},disconnect(){},start(){frames.audioStarts++;},stop(){}}),createGain:()=>({gain:{},connect(){},disconnect(){}})},
  roomSoundOn:()=>sound,document:{hidden:false,getElementById:()=>frames.documents,querySelector:()=>null},
  workerMessage:{hidden:true,style:{}},canvas:{offsetTop:0},view:{h:800},
  path:[],status:{},x:0,y:0,bayWorker:{feet:[0,0]},bare:false,driving:null,held:null,feed:null,inCockpit:false,cockpitPhase:null,cargoSceneSuspended:false,launchState:null,setTimeout,clearTimeout});
 vm.runInContext('globalThis.window=globalThis;globalThis.parent=globalThis;',box);
 vm.runInContext(book.replace('Then take it to the marked spot','Then take it to the yellow marker'),box);
 vm.runInContext(read('director-scenes.js')+dock.slice(dock.indexOf('async function waitDockSound('),dock.indexOf('const dockSoundButton='))+declarations+update+'globalThis.controls={talkToBayWorker,workerPointing,talkingToWorker,updateWorkerMessage,end:()=>workerUntil}',box);
 return {box,frames,resolve,c:box.controls};
}
const settle=()=>new Promise(r=>setImmediate(r));
test('cold voice decode starts the pointing clock and extends the briefing for a longer recording',async()=>{
 const {box,frames,resolve,c}=fixture();
 const scene=box.RiftDirector.cargoBriefingScene();
 assert.match(scene.events[0].text,/yellow marker/);assert.equal(frames.documents.textContent,scene.events[0].text);
 c.talkToBayWorker();box.last=2000;
 assert.equal(c.workerPointing(2000),false);
 resolve({duration:12});await settle();
 assert.equal(frames.audioStarts,1);
 assert.equal(c.end(),14080);
 assert.equal(c.workerPointing(2000),false);
 box.bootAudio.currentTime=81;
 assert.equal(c.workerPointing(3000),true);
 box.bootAudio.currentTime=84;
 assert.equal(c.workerPointing(6000),false);
 assert.deepEqual(frames.urls,['./'+scene.events[0].recording]);
});
test('late loads do not restart the gesture, and concept keeps its own clip and text',async()=>{
 const {box,frames,resolve,c}=fixture();
 c.talkToBayWorker();box.last=3600;c.updateWorkerMessage(3600);
 assert.equal(c.workerPointing(3600),false);assert.equal(c.workerPointing(4500),true);
 resolve({duration:8});await settle();
 assert.equal(frames.audioStarts,0);
 const concept=fixture({cargoMission:false});
 concept.c.talkToBayWorker();concept.resolve({duration:6});await settle();
 assert.equal(concept.frames.documents.textContent,null);
 assert.deepEqual(concept.frames.urls,['./Serein-Loading-Bay-Worker-Cargo-Instructions.mp3']);
 assert.match(concept.box.status.textContent,/Push the crates/);
 assert.doesNotMatch(read('serein-dock-concept.html'),/director-(?:studio|scenes)|story-book\.js/);
 assert.doesNotMatch(read('index.html').split('<summary>Concept and Test</summary>')[1].split('<section id="online-entry"')[0],/director-mode\.html/);
});
test('walking away while the clip loads does not play detached voice',async()=>{
 const {box,frames,resolve,c}=fixture();
 c.talkToBayWorker();box.x=90;box.last=2300;c.updateWorkerMessage(2300);
 resolve({duration:8});await settle();
 assert.equal(frames.audioStarts,0);assert.equal(c.talkingToWorker(2300),false);
});

test('worker voice waits for a temporarily suspended dock audio context',async()=>{
 const {box,frames,resolve,c}=fixture();
 let resume;
 box.bootAudio.state='suspended';
 box.bootAudio.resume=()=>new Promise(r=>resume=()=>{box.bootAudio.state='running';r();});
 c.talkToBayWorker();resolve({duration:7.99});await settle();
 assert.equal(frames.audioStarts,0);
 assert.equal(typeof resume,'function');
 resume();await settle();
 assert.equal(frames.audioStarts,1);
});
