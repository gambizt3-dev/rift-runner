'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const file=f=>readFileSync(join(__dirname,'..',f),'utf8');
const context=vm.createContext({window:{}});
context.globalThis=context.window;
for(const f of ['arcade-story.js','director-scenes.js'])vm.runInContext(file(f),context);
const S=context.window.RiftArcadeStory,D=context.window.RiftDirector;
test('Arcade storage and Director share eight expression slots and the Varuk art',()=>{
 const scene=S.preview();
 D.validate(scene);
 const all=[S.intercomPortrait,...Object.values(S.previousCockpitFaces),...Object.values(S.archivedFaces),...Object.values(S.art)];
 assert.equal(all.length,47);assert.equal(new Set(all.map(a=>a.id)).size,47);
 assert.equal(new Set(all.map(a=>a.file)).size,47);
 for(const a of all){
  const asset=readFileSync(join(__dirname,'..',a.file));
  assert.equal(asset.toString('ascii',0,4),'RIFF',a.id);
  assert.equal(asset.toString('ascii',8,12),'WEBP',a.id);
  assert.ok(asset.length>(["ARC-031","ARC-042"].includes(a.id)?3000:10000),a.id);
 }
 assert.deepEqual([...scene.events].slice(0,8).map(e=>e.expression),Object.keys(S.faces));
 for(const e of scene.events.slice(0,8))assert.equal(scene.cast.contractor.expressions[e.expression],S.faces[e.expression].file);
 assert.equal(scene.cast.varuk.art,S.art.varuk.file);
 assert.equal(new Set(Object.values(S.faces).map(a=>a.file)).size,1);
 for(const cue of Object.values(S.scenes).flat().filter(l=>l.speaker==='contractor')){
  const wanted='arcade-art/rift-rider-centered-comms.webp';
  assert.equal(S.portraitForCue(cue).file,wanted);
 }
 for(const cue of S.scenes.wrecks.slice(0,2))assert.match(S.portraitForCue(cue).file,/pegasus-steel-/);
 assert.match(file('index.html'),/arcade-storage\.html/);
 assert.match(file('director-mode.html'),/id="arcade-comms"/);
 assert.match(file('director-studio.js'),/arcadePreviewPortrait\(scene,e.speaker,e.expression\)/);
 assert.match(file('arcade-storage.html'),/Object\.values\(library\.previousCockpitFaces\)/);
});
test('Rift Rider earns the callsign after the gate; only supplied Arcade takes play',()=>{
 const c=S.scenes;
 for(const key of ['opening','scout','mayday','boarding','repair','wrecks','cave','cache','stargate']){
  assert.ok(c[key].every(l=>!['leena','tomas'].includes(l.speaker)&&!/TAL|Alpha/i.test(l.text)));
 if(!['opening','scout','mayday','boarding','repair','wrecks','cave','cache','stargate'].includes(key))userVoiceFree(c[key]);
 }
 assert.deepEqual(Array.from(c.opening,l=>l.speaker),['bishop','contractor','bishop','contractor']);
 assert.deepEqual(Array.from(c.opening,l=>l.recording?.id??null),['ARC-VO-01','ARC-VO-02','ARC-VO-03','ARC-VO-04']);
 assert.deepEqual(Array.from(c.scout,l=>l.recording?.id),['ARC-VO-05','ARC-VO-06']);
 assert.deepEqual(Array.from(c.mayday,l=>l.recording?.id??null),["ARC-VO-07", "ARC-VO-08", "ARC-VO-09"]);
 for(const cue of [...c.opening,...c.scout,...c.mayday,...c.rescueArrival,...c.rescueFight,...c.boarding,...c.boardCutaway].filter(l=>l.recording)){
  const r=cue.recording;
  assert.ok(r.outPoint-r.inPoint<cue.end-cue.start-.04);
  assert.ok(readFileSync(join(__dirname,'..',r.file)).length>10000);
  assert.ok(file('audio-room-catalog.js').includes(r.file));
 }
 assert.match(c.opening[0].text,/New Sol.*northbound patrol/);
 assert.match(c.opening[1].text,/What’s the job/);
 assert.match(c.opening[2].text,/Navy wings.*on contract.*last beacon/);
 assert.match(c.opening[3].text,/All right\. Let’s get it over and done with/);
 const riderReplies=Object.values(c).flat().filter(cue=>cue.speaker==='contractor')
  .map(cue=>cue.text.replace(/^(Pilot|Rift Rider): /,''));
 assert.deepEqual(riderReplies,['What’s the job?','All right. Let’s get it over and done with.',
  'A piece of cake.','I’m on it.','Mine still flies.','Chief, hurry up with my ship.','I’m going in.','On my wing.','On my way.']);
 for(const [scene,match] of [['wrecks',/Navy markings/],['cache',/Forty unmanned Varuk fighters/],
  ['rally',/survivors from the patrol/],['corvetteSupport',/coming through the gate/],['stargate',/gate’s unfinished/],
  ['gateSupport',/Shield’s down/]]){
  const cue=c[scene].find(cue=>match.test(cue.text));
  assert.ok(cue&&cue.speaker!=='contractor',scene+' exposition belongs to the supporting cast');
 }
 assert.ok(c.opening.every((cue,i)=>!i||cue.start>c.opening[i-1].end),'the transmissions never overlap');
 assert.match(c.boardCutaway.find(l=>l.speaker==='contractor').text,/hurry up with my ship/);
 assert.match(c.repair.find(l=>l.speaker==='mechanic').text,/Rift-3 and both Bisons/);
 assert.match(c.repair.find(l=>l.speaker==='deck-chief').text,/Sato, Deck Chief/);
 assert.deepEqual(Array.from(c.repairReady,cue=>cue.recording?.id??null),["ARC-VO-25", "ARC-VO-26"]);
 assert.match(c.repairReady[0].text,/All three fighters are green/);
 assert.equal(c.resoluteContact5[0].recording.id,'ARC-VO-18');
 assert.equal(c.resoluteContact6[0].text,'Naomi: Heads up, more is coming.');
 const alerts=[5,6,7,8].map(n=>c['resoluteContact'+n][0]);
 assert.equal(new Set(alerts.map(cue=>cue.text)).size,4);
 assert.ok(alerts.every(cue=>cue.speaker==='rook') && alerts.every((cue,i)=>(cue.recording?.id??null)===["ARC-VO-18", "ARC-VO-19", "ARC-VO-20", "ARC-VO-21"][i]));
 assert.ok(Object.entries(c).filter(([key])=>!['home','homeDock'].includes(key)).flatMap(([,lines])=>lines).every(l=>!/\bRift Rider\b/.test(l.text)));
 assert.deepEqual(Array.from(c.rally,cue=>cue.recording?.id??null),["ARC-VO-37", "ARC-VO-38", "ARC-VO-39", "ARC-VO-40"]);
 assert.equal(c.stargate[1].recording?.id,'ARC-VO-43');
 assert.equal(c.gateSupport[0].recording?.id,'ARC-VO-44');
 assert.equal(c.home[0].recording?.id,'ARC-VO-48');
 assert.match(c.home[1].text,/earned a name today. Rift Rider/);
 assert.ok(c.opening[3].end-c.opening[3].start>=3.1);
 assert.deepEqual(Array.from(c.wrecks,cue=>cue.recording?.id??null),["ARC-VO-27", "ARC-VO-28", "ARC-VO-29", "ARC-VO-30", "ARC-VO-62", "ARC-VO-31"]);
 assert.match(c.wrecks.find(l=>l.speaker==='bishop').text,/Bison came after New Sol/);
 assert.ok(c.wingFight.at(-1).end<10.5);
 assert.match(c.home[0].text,/turning back/);
 assert.deepEqual(Array.from([...c.rescueArrival,...c.rescueFight],x=>x.recording?.id??null),["ARC-VO-53", "ARC-VO-54", "ARC-VO-55"]);
 assert.equal(c.rescueArrival[0].speaker,'rook');
 assert.equal(c.rescueArrival[0].text,'Naomi: Wait. One Rift-3? You’re the reinforcements?');
 assert.ok(c.rescueArrival[0].end<6,'arrival line fits the existing approach window');
 assert.deepEqual(Array.from(c.rescueFight,x=>x.speaker),['rook','contractor']);
 assert.equal(c.bisonCover[0].recording?.id??null,"ARC-VO-22");
 assert.equal(c.bisonFighting[0].recording?.id??null,"ARC-VO-23");
 assert.equal(c.bisonFighting[1].recording?.id,'ARC-VO-24');
 assert.deepEqual(Array.from(c.turretFight,x=>x.speaker),['mechanic','rook','mechanic']);
 assert.deepEqual(Array.from(c.wingFight,x=>x.speaker),['resolute-one','bishop','resolute-two']);
 for(const key of ['rescueFight','turretFight','wingFight']){
  assert.ok(c[key].every((line,i)=>!i||line.start>c[key][i-1].end));
  if(key==='wingFight')assert.deepEqual(Array.from(c[key],cue=>cue.recording?.id??null),["ARC-VO-59", "ARC-VO-60", "ARC-VO-61"]);
  if(key==='turretFight')assert.deepEqual(Array.from(c[key],cue=>cue.recording?.id??null),["ARC-VO-56", "ARC-VO-57", "ARC-VO-58"]);
 }
 assert.match(c.homeDock[0].text,/Port lift is clear/);
 assert.match(c.homeDock[1].text,/Good to have you back/);
 assert.equal(c.home[1].recording?.id??null,"ARC-VO-49");
 assert.equal(c.home[2].recording?.id??null,'ARC-VO-50');
 assert.equal(c.homeDock[0].recording?.id??null,'ARC-VO-51');
 assert.equal(c.homeDock[1].recording?.id??null,'ARC-VO-52');
 assert.deepEqual(Array.from([...c.boarding,...c.boardCutaway],x=>x.recording?.id??null),["ARC-VO-10", "ARC-VO-11", "ARC-VO-12", "ARC-VO-13"]);
 assert.deepEqual(Array.from(c.repair,x=>x.recording?.id??null),["ARC-VO-14", "ARC-VO-15", "ARC-VO-16", "ARC-VO-17"]);
 assert.equal(S.portraitForCue(c.boardCutaway[2]).id,'NPC29');
 assert.ok(JSON.parse(file('npc-roster.json')).some(n=>n.id==='npc29'&&n.portrait===S.art.sato.file));
 assert.match(c.boardCutaway[2].text,/Through that hatch/);
 assert.deepEqual(Array.from(c.cave,cue=>cue.recording?.id??null),["ARC-VO-32", "ARC-VO-33", "ARC-VO-34"]);
 assert.deepEqual(Array.from(c.cache,cue=>cue.recording?.id??null),['ARC-VO-35','ARC-VO-36']);
 assert.equal(c.corvetteContact[0].recording?.id,'ARC-VO-63');
 assert.equal(c.corvetteSupport[0].recording?.id,'ARC-VO-41');
 assert.match(c.corvetteContact[0].text,/Varuk corvette, twelve o’clock/);
 assert.match(c.cave[0].text,/call for reinforcements/);
 assert.match(c.stargate.find(l=>l.speaker==='rook').text,/invasion fleet/);
 assert.equal(c.stargate[0].recording?.id??null,"ARC-VO-42");
 assert.equal(c.gateSupport[1].recording?.id??null,"ARC-VO-45");
 assert.equal(c.gateArrival[0].recording?.id??null,'ARC-VO-46');
 assert.equal(c.gateCleanup[0].recording?.id??null,'ARC-VO-47');
 assert.ok(Object.values(c).flat().filter(l=>l.speaker==='rook').every(l=>l.text.startsWith('Naomi: ')));
 assert.equal(S.art.stargate.id,'ARC-027');
 assert.equal(S.art.sharedDock.id,'ARC-030');
 assert.equal(S.art.dockSpar.id,'ARC-031');
 assert.equal(S.art.sharedDock.file,'arcade-art/varuk-shared-dock.webp');
 function userVoiceFree(lines){for(const l of lines)assert.equal(l.recording,undefined);}
});

test('Director rehearses all eight contractor expression cues and switches to the Varuk commander',async()=>{
 const nodes=new Map(),seen=new Set();
 let now=0,step=null,writes=0;
 function node(id){
  if(!nodes.has(id)){
   const n={hidden:true,value:"",style:{},children:[],append(...xs){this.children.push(...xs);},replaceChildren(){this.children=[];},removeAttribute(k){delete this[k];}};
   if(id==='portrait')Object.defineProperty(n,'src',{set(value){seen.add(value);}});
   nodes.set(id,n);
  }
  return nodes.get(id);
 }
 const sandbox={window:{},document:{hidden:false,getElementById:node,createElement:()=>({append(){},setAttribute(){}})},
  localStorage:{getItem:()=>null,setItem:()=>{writes++;}},performance:{now:()=>now},
  requestAnimationFrame:cb=>{step=cb;return 1;},cancelAnimationFrame:()=>{}};
 sandbox.globalThis=sandbox.window;
 for(const f of ['arcade-story.js','director-scenes.js','director-studio.js'])vm.runInNewContext(file(f),sandbox);
 await node('arcade-comms').onclick();
 await node('run').onclick();
 for(let i=0;i<275;i++){now+=100;step?.(now);}
 assert.match(node('status').textContent,/Rehearsal complete/);
 const assets=sandbox.window.RiftArcadeStory;
 for(const a of [assets.intercomPortrait,assets.art.varuk])assert.ok(seen.has('./'+a.file),a.name);
 assert.equal(writes,0,'preview does not save to the Director or pilot profile');
});

test('Arcade distinguishes the Republic Navy and independent comms without altering cue timing',()=>{
 const html=file('index.html');
 assert.match(html, /wing-radio-faction--navy[^<]*><svg[^>]+aria-hidden="true">.*Republic Navy<\/span>/);
 assert.match(html, /wing-radio-faction--free">Independent<\/span>/);
 assert.match(html, /#arena-screen:has\(#move-pad\[data-arcade\]\) #wing-radio\[data-speaker="contractor"\]/);
 assert.match(html, /\[data-speaker="resolute-one"\],\[data-speaker="resolute-two"\]/);
 assert.notEqual(S.art.pegasusOne.file,S.art.previousPegasusOne.file);
 assert.notEqual(S.art.pegasusTwo.file,S.art.previousPegasusTwo.file);
 assert.equal(S.intercomPortrait.file,'arcade-art/rift-rider-centered-comms.webp');
 assert.equal(S.art.previousOpenComms.file,'arcade-art/rift-rider-open-comms.webp');
 assert.equal(S.art.bishop.file,'arcade-art/bishop-anime.webp');
 assert.equal(S.art.helmetFront.file,'free-people-rift-rider-front.webp');
});
