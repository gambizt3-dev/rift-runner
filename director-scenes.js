'use strict';
((root)=>{
const cast={
 leena:{name:'Leena',art:'wing-comms-leena.webp?v=193',voice:'Leena'},
 tomas:{name:'Tomas',art:'wing-comms-tomas.webp?v=193',voice:'Tomas'},
 tessa:{name:'Tessa Calder',art:'tessa-calder-first-contact.webp',voice:'Tessa',expressions:{irritated:'tessa-calder-off-mic.webp',relieved:'tessa-calder-hot-mic-smile.webp'}},
 'cargo-worker':{name:'Loading-bay worker',art:'serein-bay-worker-portrait-mirrored.webp',voice:'Cargo worker'},
 coworker:{name:'Dock coworker',voice:'Coworker'},pilot:{name:'Pilot',voice:'Pilot'}
};
const alias={lena:'leena',leena:'leena',thomas:'tomas',tomas:'tomas',tessa:'tessa','tessa calder':'tessa','docking master tessa':'tessa',coworker:'coworker','dock coworker':'coworker',pilot:'pilot',player:'pilot'};
const idPattern=/^[a-z][a-z0-9-]{0,63}$/;
const triggers=new Set(['signal','arrival','detection','outcome']);
const types=new Set(['dialogue','formation','spawn','actor','objective','camera','audio','pause','signal','sprite']);
const kinds=new Set(['fighter','frigate','asteroid','debris','wreck']);
const modes=new Set(['enemy','friendly','neutral']);
const directions=new Set(['north','south','east','west']);
const actions=new Set(['patrol','combat','retreat','formation','hold']);
const audioCues={suspense:'resupply-station-suspense.m4a',ambient:'resupply-station-suspense.m4a'};
const copy=x=>JSON.parse(JSON.stringify(x));
const talking=(id,speaker,text,after=[],expression='neutral')=>({id,type:'dialogue',speaker,text,expression,after,duration:Math.max(2.5,Math.min(12,text.trim().split(/\s+/).length*.37+.45))});
const flight=(lines)=>({id:'north-contact',revision:1,kind:'flight',title:'Northbound contact',events:[
 {id:'rally',type:'formation',leader:'leena',wing:['tomas'],x:405,y:600,speed:66},
 {id:'route-objective',type:'objective',text:'Fly north with Leena and Tomas. Reach the waypoint.'},
 ...lines.map((l,i)=>talking('banter-'+(i+1),l.speaker,l.text,[i?'banter-'+i:'rally'],l.expression)),
 {id:'north-scout',type:'spawn',kind:'fighter',faction:'enemy',direction:'north',x:405,y:180,count:1,behavior:'patrol',after:[lines.length?'banter-'+lines.length:'rally'],when:{type:'arrival',actor:'pilot',x:405,y:600,radius:100}},
 {id:'detection',...talking('detection','leena','Contact, north! Tomas, break right. Stay sharp.', ['north-scout'],'alert'),when:{type:'detection',actor:'north-scout'}},
 {id:'suspense',type:'audio',cue:'suspense',after:['north-scout'],when:{type:'detection',actor:'north-scout'}},
 {id:'hostile',type:'actor',actor:'north-scout',action:'combat',after:['north-scout'],when:{type:'detection',actor:'north-scout'}},
 {id:'combat-objective',type:'objective',text:'Repillian scout detected. Defend the formation.',after:['hostile']},
 {id:'clear',type:'objective',text:'Scout neutralised. Preview complete.',after:['combat-objective'],when:{type:'outcome',actor:'north-scout',outcome:'destroyed'}}
]});
const dock=(lines)=>({id:'tessa-open-mic',revision:1,kind:'intercom',title:'Tessa: open mic',events:[
 {id:'push-in',type:'camera',focus:'tessa',zoom:1.08,duration:.6},
 ...lines.map((l,i)=>talking('line-'+(i+1),l.speaker,l.text,[i?'line-'+i:'push-in'],l.expression)),
 {id:'clear',type:'objective',text:'End of intercom preview.',after:[lines.length?'line-'+lines.length:'push-in']}
]});
const templates={
 flight:flight([{speaker:'leena',text:'Easy pace, both of you. I want to get there with fuel to spare.'},{speaker:'tomas',text:'Relax. I turned the heater off. That’s practically fleet discipline.'},{speaker:'leena',text:'For you? It might be.'}]),
 intercom:dock([{speaker:'tessa',expression:'neutral',text:'Freighter, stand by. I’ll have a bay for you in a minute.'},{speaker:'coworker',expression:'irritated',text:'Tessa! Why is that tug parked in my bay again?'},{speaker:'tessa',expression:'irritated',text:'Because the sign says reserved, not reserved for you.'},{speaker:'coworker',text:'I wrote my name on the back!'},{speaker:'tessa',expression:'relieved',text:'Sorry, freighter. Open mic. You’re clear to dock.'}])
};
function author(input,kind){
 if(typeof input!=='string'||!input.trim()||input.length>16000)throw Error('Enter dialogue or a scene description (up to 16,000 characters).');
 const clean=input.trim();if(clean.startsWith('{')){const s=JSON.parse(clean);validate(s);return s;}
 const lines=clean.split('\n').flatMap(line=>{
  const m=line.match(/^\s*([^:[\]]{1,40})(?:\s*\[([a-z-]+)\])?\s*:\s*(.+?)\s*$/i);
  if(!m)return [];const speaker=alias[m[1].trim().toLowerCase()];if(!speaker)throw Error('Unknown speaker: '+m[1]);
  return [{speaker,expression:m[2]?.toLowerCase()??(/!/.test(m[3])?'irritated':'neutral'),text:m[3]}];
 });
 const selected=kind==='intercom'||kind==='flight'?kind:(lines.some(x=>x.speaker==='tessa'||x.speaker==='coworker')||/tessa|intercom|docking master|argu(?:e|ment)/i.test(clean)?'intercom':'flight');
 let s;if(lines.length)s=selected==='flight'?flight(lines):dock(lines);
 else{
  s=copy(templates[selected]);s.brief=clean;
  const spawnBrief=clean.split(/\b(?:spawn|appear|enter|arrive)\b/i).at(-1),mean=spawnBrief.match(/\b(north|south|east|west)\b/i),num=spawnBrief.match(/\b([1-6])\s+(?:enemy\s+)?(?:fighters|scouts|frigates)\b/i);
  if(mean||num||/frigate/i.test(clean))if(selected==='flight'){const e=s.events.find(e=>e.type==='spawn');if(mean)e.direction=mean[1].toLowerCase();if(num)e.count=+num[1];if(/frigate/i.test(clean))e.kind='frigate';}
 }
 s.id=selected==='flight'?'authored-flight':'authored-intercom';
 validate(s);return s;
}
function validate(s){
 if(!s||!idPattern.test(s.id??'')||!Number.isSafeInteger(s.revision)||s.revision<1||!['flight','intercom'].includes(s.kind)||typeof s.title!=='string'||!s.title.trim()||s.title.length>150||!Array.isArray(s.events)||!s.events.length||s.events.length>80)throw Error('Invalid scene header or event count.');
 if(s.cast!==undefined){
  if(!s.cast||Array.isArray(s.cast)||typeof s.cast!=='object'||Object.entries(s.cast).length>24)throw Error('Invalid custom cast.');
  for(const [id,c] of Object.entries(s.cast))if(!idPattern.test(id)||!c||typeof c.name!=='string'||!c.name.trim()||c.name.length>60||c.voice!==undefined&&(typeof c.voice!=='string'||c.voice.length>60))throw Error('Invalid cast member: '+id);
 }
 const ids=new Map();let total=0;
 const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 for(const e of s.events){
  if(!e||!idPattern.test(e.id??'')||ids.has(e.id)||!types.has(e.type))throw Error('Invalid or duplicate event: '+e?.id);
  ids.set(e.id,e); const fail=()=>{throw Error('Invalid '+e.type+' event: '+e.id);};
  if(e.after!==undefined&&(!Array.isArray(e.after)||!e.after.every(x=>typeof x==='string')))fail();
  if(e.at!==undefined&&!number(e.at,0,3600)||e.duration!==undefined&&!number(e.duration,0,120))fail();
  if(e.when){const w=e.when;if(!triggers.has(w.type))fail();if(w.type==='signal'&&!idPattern.test(w.name??''))fail();if(w.type!=='signal'&&(!idPattern.test(w.actor??'')||w.type==='arrival'&&(!number(w.x,-10000,10000)||!number(w.y,-10000,10000)||!number(w.radius,1,2000))||w.type==='outcome'&&!['destroyed','retreated'].includes(w.outcome)))fail();}
  if(e.type==='dialogue'&&(!Object.hasOwn(cast,e.speaker)&&!Object.hasOwn(s.cast??{},e.speaker)||typeof e.text!=='string'||!e.text.trim()||e.text.length>1500||e.expression!==undefined&&!idPattern.test(e.expression)))fail();
  if(e.type==='objective'&&(typeof e.text!=='string'||e.text.length>500))fail();
  if(e.type==='spawn'){if(s.kind!=='flight'||!kinds.has(e.kind)||!modes.has(e.faction)||!directions.has(e.direction)||!Number.isSafeInteger(e.count)||!number(e.count,1,8)||e.behavior&&!actions.has(e.behavior)||e.x!==undefined&&!number(e.x,-10000,10000)||e.y!==undefined&&!number(e.y,-10000,10000))fail();total+=e.count;}
  if(e.type==='formation'&&(s.kind!=='flight'||!['leena','tomas'].includes(e.leader)||!Array.isArray(e.wing)||e.wing.length!==1||!['leena','tomas'].includes(e.wing[0])||e.wing[0]===e.leader||!number(e.x,60,900)||!number(e.y,60,1380)||!number(e.speed,20,150)))fail();
  if(e.type==='actor'&&(!idPattern.test(e.actor??'')||!actions.has(e.action)))fail();
  if(e.type==='camera'&&(e.zoom!==undefined&&!number(e.zoom,.65,1.8)||e.focus!==undefined&&!idPattern.test(e.focus)||e.x!==undefined&&!number(e.x,0,960)||e.y!==undefined&&!number(e.y,0,1440)))fail();
  if(e.type==='audio'&&!Object.hasOwn(audioCues,e.cue))fail();
  if(e.type==='signal'&&!idPattern.test(e.name??''))fail();
  if(e.type==='sprite'&&(s.kind!=='intercom'||!Object.hasOwn(cast,e.speaker)&&!Object.hasOwn(s.cast??{},e.speaker)||!number(e.x,4,96)||!number(e.y,10,100)||!number(e.scale,.25,2)||e.hide!==undefined&&typeof e.hide!=='boolean'))fail();
  if(e.type==='pause'&&(!number(e.duration,.1,20)||e.freeze!==undefined&&typeof e.freeze!=='boolean'))fail();
 }
 if(total>24)throw Error('At most 24 objects per run.');
 const seen=new Set(),stack=new Set();function visit(e){if(stack.has(e.id))throw Error('Circular dependency: '+e.id);if(seen.has(e.id))return;stack.add(e.id);for(const ref of e.after??[]){if(!ids.has(ref))throw Error('Missing dependency: '+ref);visit(ids.get(ref));}stack.delete(e.id);seen.add(e.id);}
 for(const e of s.events)visit(e);
 return s;
}
function runner(scene,dispatch,{runId='preview',authority=true}={}){
 const s=validate(copy(scene)),states=new Map(),signals=new Set();let clock=0,closed=false,serial=0;
 function trigger(w,world){if(!w)return true;if(w.type==='signal')return signals.has(w.name);
  const a=world.actors?.[w.actor];if(!a)return false;
  if(w.type==='arrival')return Math.hypot(a.x-w.x,a.y-w.y)<=w.radius;
  if(w.type==='detection')return a.detected===true;
  return a.outcome===w.outcome;}
 return {
  runId,get time(){return clock},get done(){return states.size===s.events.length&&[...states.values()].every(v=>v.status==='done')},
  state:()=>Object.fromEntries(states),signal:n=>signals.add(n),close:()=>{closed=true},
  update(dt,world={}){
   if(!authority||closed)return;clock+=Math.max(0,Math.min(.25,Number(dt)||0));
   for(const [id,st] of states)if(st.status==='running'&&clock>=st.end){states.set(id,{...st,status:'done'});dispatch({phase:'end',event:s.events.find(e=>e.id===id),runId});}
   let changed=true;while(changed){changed=false;for(const e of s.events){
    if(states.has(e.id)||(e.at??0)>clock||e.after?.some(k=>states.get(k)?.status!=='done')||!trigger(e.when,world))continue;
    const duration=e.duration??0,key=runId+':'+s.revision+':'+e.id;
    states.set(e.id,{status:duration?'running':'done',start:clock,end:clock+duration});if(e.type==='signal')signals.add(e.name);
    dispatch({phase:'start',event:e,runId,key,sequence:++serial});changed=true;
   }}
  }
 };
}
function receiver(runId,dispatch){
 const seen=new Set();return packet=>{if(!packet||packet.runId!==runId||packet.phase!=='start'||typeof packet.key!=='string'||seen.has(packet.key))return false;seen.add(packet.key);dispatch(packet);return true;};
}
const actor=(s,id)=>{const c=Object.hasOwn(s.cast??{},id)?s.cast[id]:null;return {...(cast[id]??{}),...(c?{name:c.name,voice:c.voice??c.name}:{})};};
const lines=s=>validate(s).events.filter(x=>x.type==='dialogue').map(e=>({id:e.id,voice:actor(s,e.speaker).voice,expression:e.expression??'neutral',text:e.text,filename:e.id+'.mp3'}));
// One campaign scene, shared by the real sortie, Replay, and this rehearsal.
const rallyId='intercept-rally';
function rallyScene(carrier,book=root.RiftStoryBook){
 const source=book?.chapters?.intercept?.departureRadio;
 if(!source)return null;
 if(source.id!==rallyId||source.kind!=='intercom')throw Error('Wrong campaign scene ID.');
 const scene=copy(source);
 if(carrier)for(const event of scene.events)if(typeof event.text==='string')event.text=event.text.replaceAll('{carrier}',carrier);
 validate(scene);
 let previousEnd=0;
 for(const event of scene.events){
  const start=event.at,end=start+event.duration;
  if(event.type!=='dialogue'||!['leena','tomas'].includes(event.speaker)||event.after?.length||event.when||
     !Number.isFinite(start)||!Number.isFinite(end)||start<previousEnd||end<=start||
     !Number.isFinite(event.fadeAt)||event.fadeAt<start||event.fadeAt>=end)throw Error('Invalid rally radio timing: '+event.id);
  previousEnd=end;
 }
 return scene;
}
const rallyCues=(carrier,book)=>rallyScene(carrier,book)?.events.map(event=>({
 speaker:event.speaker,text:event.text,start:event.at,fade:event.fadeAt,end:event.at+event.duration
}))??null;
// Mission triggers stay in game.js; the dialogue and recordings live in the Story Book.
const sereinId='serein-supply-radio';
const sereinPhases=['traffic','dock','farewell','hot-mic','apology'];
function sereinCue(phase,bifrost,book=root.RiftStoryBook){
 const scene=book?.chapters?.supply?.sereinRadio;
 if(!scene||scene.id!==sereinId||!sereinPhases.includes(phase))return null;
 return phase==='hot-mic'?(scene.hotMic??null):(scene[bifrost?'bifrost':'pegasus']?.[phase]??null);
}
function sereinBeat(cue,time){
 if(!cue?.beats?.length)return null;
 return cue.beats.findLast(([at])=>at<=time)??cue.beats[0];
}
function sereinScene(source,bifrost=false){
 if(source?.id!==sereinId||!Number.isSafeInteger(source.revision)||source.revision<1||
     typeof source.title!=='string'||!source.title.trim())throw Error('Invalid Supply Run radio scene.');
 const scene={id:sereinId+'-'+(bifrost?'bifrost':'pegasus'),revision:source.revision,kind:'intercom',
  title:source.title+' · '+(bifrost?'Bifrost':'Pegasus'),events:[]};
 const book={chapters:{supply:{sereinRadio:source}}};
 let offset=0;
 for(const phase of sereinPhases){
  const cue=sereinCue(phase,bifrost,book);
  if(!cue||!/^[a-z0-9][a-z0-9_-]*\.mp3$/i.test(cue.file)||!Number.isFinite(cue.seconds)||cue.seconds<=0||cue.seconds>120||
     !Array.isArray(cue.beats)||!cue.beats.length||cue.beats[0]?.[0]!==0)throw Error('Invalid Supply Run recording: '+phase);
  cue.beats.forEach((beat,i)=>{
   const [at,text,expression]=Array.isArray(beat)?beat:[];
   const end=cue.beats[i+1]?.[0]??cue.seconds;
   if(!Number.isFinite(at)||!Number.isFinite(end)||at<0||at>=end||end>cue.seconds||
     !['neutral','irritated','relieved'].includes(expression))throw Error('Invalid Supply Run caption: '+phase);
   scene.events.push({id:phase+'-'+(i+1),type:'dialogue',speaker:phase==='hot-mic'&&i>0?'coworker':'tessa',
    text,expression,at:offset+at,duration:end-at,carryVoice:i<cue.beats.length-1,
    ...(i===0?{recording:cue.file,recordingGain:phase==='hot-mic'?.40:.92}:{})});
  });
  // Rehearse back-to-back but don't simulate travel or wait for docking.
  offset+=cue.seconds+.55;
 }
 return validate(scene);
}
const cargoBriefingId='serein-cargo-briefing';
function cargoBriefingScene(source=root.RiftStoryBook?.chapters?.supply?.cargoBriefing){
 const scene=validate(copy(source??null)),cue=scene.events[0];
 if(scene.id!==cargoBriefingId||scene.kind!=='intercom'||scene.events.length!==1||
     cue.id!=='hand-loading'||cue.type!=='dialogue'||cue.speaker!=='cargo-worker'||
     !/^[a-z0-9][a-z0-9_-]*\.mp3$/i.test(cue.recording??'')||!Number.isFinite(cue.duration)||cue.duration<=0||
     !Number.isFinite(cue.gestureAt)||!Number.isFinite(cue.gestureUntil)||
     cue.gestureAt<0||cue.gestureUntil<=cue.gestureAt||cue.gestureUntil>cue.duration||
     cue.when||cue.after?.length||cue.at!==undefined&&cue.at!==0)throw Error('Invalid cargo worker briefing.');
 return scene;
}
const escortSceneIds=new Set(['serein-escort-greeting','serein-escort-reveal']);
const escortRecordingById=Object.freeze({'serein-escort-greeting':'serein-escort-follow-me.mp3','serein-escort-reveal':'serein-escort-look-ahead.mp3'});
function escortScene(which,book=root.RiftStoryBook){
 const cue=book?.chapters?.supply?.escortScenes?.[which];
 if(!cue||!escortSceneIds.has(cue.id))throw Error('Escort scene not available');
 return validate({id:cue.id,title:cue.title,kind:'intercom',revision:2,recordingScript:cue.text,escortBackdrop:cue.art,flightStart:cue.pilotLegFraction,
  cast:{'navy-escort':{name:'Pegasus Rift-3 Escort',voice:'Navy Escort'}},
  events:[{id:'escort-line',type:'dialogue',speaker:'navy-escort',text:cue.recordedText,recording:cue.recording,recordingOffset:cue.offset,duration:cue.end-cue.offset},...(cue.art?[{id:'serein-exterior-reveal',type:'camera',at:cue.exteriorAt??.16,zoom:1.07},{id:'serein-exterior-return',type:'camera',at:(cue.exteriorAt??.16)+(cue.exteriorHold??5),duration:cue.exteriorFadeOut??1.35,zoom:1}]:[])]});
}
const api={escortScene,escortSceneIds,escortRecordingById,cast,templates,audioCues,author,validate,runner,receiver,lines,actor,rallyId,rallyScene,rallyCues,
 sereinId,sereinCue,sereinBeat,sereinScene,cargoBriefingId,cargoBriefingScene};
if(typeof module==='object'&&module.exports)module.exports=api;else root.RiftDirector=api;
})(globalThis);
