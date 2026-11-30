const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

function load(story=file('story-book.js')){
 const browser=vm.createContext({});
 vm.runInContext('globalThis.window=globalThis;',browser);
 vm.runInContext(story,browser);
 vm.runInContext(file('director-scenes.js'),browser);
 return browser;
}

test('one Story Book edit reaches Director and the same in-flight rally used by Replay',()=>{
 const original=file('story-book.js'),line='Join up on the marker.',edit='Rally on my lights.';
 assert.equal(original.split(line).length,2);
 const browser=load(original.replace(line,edit));
 const {RiftDirector:director,RiftStoryBook:book}=browser;
 const scene=director.rallyScene('Pegasus');
 assert.equal(scene.id,'intercept-rally');
 const captions=[];
 const player=director.runner(scene,packet=>{
  if(packet.phase==='start'&&packet.event.type==='dialogue')captions.push(packet.event.text);
 });
 player.update(.25);player.update(.11);
 assert.match(captions[0],/side of Pegasus\. Rally on my lights\./);

 // Execute the actual game's rally callback and the radio HUD, not a
 // separately written copy of the adapter. Supply only the flight state
 // the normal sortie provides once the pilot has left the pad.
 const game=file('game.js');
 const slice=(first,last)=>game.slice(game.indexOf(first),game.indexOf(last,game.indexOf(first)));
 const rally=path=>{
  Object.assign(browser,{
   path,p:{x:20,y:30,hp:20},state:'play',document:{hidden:false},routeParked:false,
   hangarDialog:{open:false},duelResult:null,wingRadioRun:null,wingRadio:{dataset:{}},
   wingRadioCaption:{},wingRadioPortraits:[{dataset:{}},{dataset:{}}],stopWingRadioStatic(){},playWingRadioStatic(){},
   waitingMissionRally:()=>slot,missionRallyPoint:()=>({x:80,y:90}),
   vesselName:id=>id==='bifrost'?'Bifrost':'Pegasus',
   currentCapitalId:ship=>ship.vessel
  });
  const slot={ships:[],called:false};
  vm.runInContext(slice('function advanceMissionRally(', 'function stageCarrierSortie(')+
    slice('function armWingRadio(', 'function setGameSound(')+
    "advanceMissionRally({phase:'flight',vessel:path},0);updateWingRadio(.36);",browser);
  return browser.wingRadioCaption.textContent;
 };
 assert.match(rally('rift-carrier'),/side of Pegasus\. Rally on my lights\./);
 assert.match(rally('bifrost'),/side of Bifrost\. Rally on my lights\./);
 assert.match(game,/const scoutReplayFlight=Object\.freeze\(\{\.\.\.vandulFlight,[^\n]*scoutReplay:true/);
 assert.match(game,/northbound:mode\.quest==='intercept'\|\|mode\.scoutReplay===true/);
 assert.match(game,/advanceMissionRally\(capitalShip,0\)/);
 assert.equal(book.chapters.intercept.departureRadio.events[0].text.includes('{carrier}'),true);
 assert.equal(director.rallyScene().events[0].text.includes('{carrier}'),true);
});

test('campaign rally loads in both entry points with no copied dialogue and rejects overlapping beats',()=>{
 const {RiftDirector:director,RiftStoryBook:book}=load();
 const original=book.chapters.intercept.departureRadio;
 const bad=JSON.parse(JSON.stringify(book));bad.chapters.intercept.departureRadio.events[1].at=1;
 assert.throws(()=>director.rallyScene(null,bad),/timing/);
 assert.ok(Object.isFrozen(original.events[0]));
 for(const page of ['index.html','director-mode.html']){
  const html=file(page);
  assert.ok(html.indexOf('story-book.js')<html.indexOf('director-scenes.js'),page);
 }
 assert.equal(file('game.js').includes('Join up on the marker.'), false);
 assert.match(file('director-studio.js'), /canonical=D\.rallyScene\(\)/);
});
