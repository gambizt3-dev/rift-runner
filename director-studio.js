'use strict';
(()=>{
const D=window.RiftDirector,$=id=>document.getElementById(id);
const SEREIN_KEY='rift-director.serein-radio.v1',CARGO_KEY='rift-director.cargo-briefing.v1';
const KEY='rift-director.scene.v1',defaults=()=>JSON.parse(JSON.stringify(D.templates.flight)),clone=x=>JSON.parse(JSON.stringify(x));
let sereinDraft=null,sereinBifrost=false;
let scene=defaults(),run=null,adapter=null,audio=null,raf=0,serial=0,bindingEpoch=0,captionId=null;
const bindings=new Map(),artFiles=new Map(),artUrls=new Map(),spriteNodes=new Map(),unused=new Set(),say=t=>$('status').textContent=t;
const slot=e=>scene.id+':'+e;
try{const s=JSON.parse(localStorage.getItem(KEY));D.validate(s);scene=s;}catch{}
const db=new Promise(resolve=>{try{const req=indexedDB.open('rift-director-audio',1);req.onupgradeneeded=()=>req.result.createObjectStore('audio');req.onsuccess=()=>resolve(req.result);req.onerror=()=>resolve(null);}catch{resolve(null);}});
async function audioStore(key,file,write=false){const d=await db;if(!d)return null;return new Promise(resolve=>{try{const tx=d.transaction('audio',write?'readwrite':'readonly'),s=tx.objectStore('audio'),r=write?s.put(file,key):s.get(key);let out=null;r.onsuccess=()=>{out=r.result};tx.oncomplete=()=>resolve(out);tx.onerror=tx.onabort=()=>resolve(null);}catch{resolve(null);}});}
function summary(){const rows=D.lines(scene),count=rows.filter(x=>bindings.has(slot(x.id))).length;$('audio-summary').textContent=count+' bound · '+(rows.length-count)+' missing'+(unused.size?' · Unused: '+[...unused].join(', '):'');}
async function hydrate(){const version=++bindingEpoch;await Promise.all(D.lines(scene).map(async x=>{const key=slot(x.id);const file=await audioStore(key);if(file&&version===bindingEpoch&&!bindings.has(key))bindings.set(key,file);}));if(version===bindingEpoch)renderLines();}
const artKey=(id,t,e='')=>'art:'+id+':'+(t==='expression'?e:t);
const artSelection=()=>[$('art-actor').value,$('art-type').value,$('art-expression').value.trim().toLowerCase()];
function localArt(id,t,e=''){const k=artKey(id,t,e),file=artFiles.get(k);if(!file)return null;if(!artUrls.has(k))artUrls.set(k,URL.createObjectURL(file));return artUrls.get(k);}
function updateArtStatus(){const [id,t,e]=artSelection();$('art-expression').disabled=t!=='expression';const f=artFiles.get(artKey(id,t,e));$('art-status').textContent=f?'Attached: '+f.name:'No custom art attached to this slot.';}
async function hydrateArt(){
 const epoch=bindingEpoch,keys=new Set();
 for(const id of Object.keys({...D.cast,...scene.cast})){keys.add(artKey(id,'portrait'));keys.add(artKey(id,'sprite'));}
 for(const e of scene.events)if(e.type==='dialogue')keys.add(artKey(e.speaker,'expression',e.expression??'neutral'));
 const [id,t,e]=artSelection();keys.add(artKey(id,t,e));
 await Promise.all([...keys].map(async k=>{const f=await audioStore(k);if(f&&bindingEpoch===epoch&&!artFiles.has(k))artFiles.set(k,f);}));
 if(bindingEpoch===epoch)updateArtStatus();
}
for(const id of ['art-actor','art-type','art-expression'])$(id).onchange=()=>{updateArtStatus();void hydrateArt();};
$('art-upload').onchange=async({target})=>{const f=target.files[0];if(!f)return;const [id,t,e]=artSelection();
 if(!['image/png','image/webp','image/jpeg'].includes(f.type)||f.size>12*1024*1024||t==='expression'&&!/^[a-z][a-z0-9-]{0,63}$/.test(e)){say('Use a PNG, JPG or WebP up to 12 MB and a valid expression ID.');return;}
 const k=artKey(id,t,e);if(artUrls.has(k)){URL.revokeObjectURL(artUrls.get(k));artUrls.delete(k);}artFiles.set(k,f);updateArtStatus();await audioStore(k,f,true);
};
$('art-brief').onclick=async()=>{const [id,t,e]=artSelection(),name=D.actor(scene,id).name;
 const prompt=t==='sprite'?'Create a transparent, full-body top-down Rift Runner NPC sprite of '+name+'. Match their established face, hair and costume; neutral standing pose.':'Create a Rift Runner intercom '+(t==='portrait'?'portrait':'portrait with a '+e+' expression')+' for '+name+'. Keep the established character identity and game style.';
 try{await navigator.clipboard.writeText(prompt);say('Art brief copied. Paste it into your chat with Dot.');}catch{say(prompt);}
};
function stopAudio(){if(!audio)return;audio.el.pause();if(audio.url.startsWith('blob:'))URL.revokeObjectURL(audio.url);audio=null;}
function sound(cue,file,gain,offset=0){if($('mute').checked||!cue&&!file)return;stopAudio();const url=file?URL.createObjectURL(file):'./'+cue;const el=new Audio(url);el.volume=gain??(file?0.85:0.4);audio={el,url};if(offset>0)try{el.currentTime=offset;}catch{}el.play().catch(()=>{});}
function reset(){serial++;cancelAnimationFrame(raf);run?.close();run=null;adapter?.unfreeze();adapter=null;stopAudio();captionId=null;spriteNodes.clear();$('sprite-layer').replaceChildren();$('flight').removeAttribute('src');$('flight').hidden=true;$('intercom').hidden=true;$('caption').hidden=true;$('log').replaceChildren();$('objective').textContent='';$('guide').textContent='Select a scene, then run the preview.';}
function show(s,store=true,canonical=null){D.validate(s);reset();scene=clone(s);sereinDraft=canonical?clone(canonical):null;unused.clear();$('scene-data').value=JSON.stringify(sereinDraft??scene,null,2);$('active-title').textContent=scene.title+' · v'+scene.revision;if(store)try{localStorage.setItem(KEY,JSON.stringify(scene));}catch{}renderLines();const people=$('art-actor');people.replaceChildren();
 for(const id of Object.keys({...D.cast,...scene.cast})){const o=document.createElement('option');o.value=id;o.textContent=D.actor(scene,id).name;people.append(o);}
 hydrate();void hydrateArt();}
function renderLines(){
 const host=$('lines');host.replaceChildren();
 for(const row of D.lines(scene)){const a=document.createElement('article'),label=document.createElement('strong'),p=document.createElement('p'),input=document.createElement('input'),key=slot(row.id);
 label.textContent=row.id+' · '+row.voice+' · '+(bindings.get(key)?.name??'No audio');p.textContent=row.text;
 input.type='file';input.accept='audio/*,.mp3,.m4a,.wav,.ogg';input.setAttribute('aria-label','Attach recording for '+row.id);
 input.onchange=async()=>{if(input.files[0])await bind(key,input.files[0]);renderLines();};a.append(label,p,input);host.append(a);
 }summary();
}
async function bind(key,file){
 if(!/\.(mp3|m4a|wav|ogg|aac|flac|webm)$/i.test(file.name)&&!file.type.startsWith('audio/')){say('Unsupported recording: '+file.name);return;}
 if(file.size>20*1024*1024){say('Recording exceeds 20 MB: '+file.name);return;}
 bindings.set(key,file);
 if(await audioStore(key,file,true)===null)say('Recording available this session; browser storage unavailable.');
}
function download(name,text,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function errorWrap(fn){return async e=>{try{await fn(e);}catch(e){say(e.message);}};}
for(const [id,key] of [['escort-greeting','greeting'],['escort-reveal','reveal']])
 $(id).onclick=errorWrap(()=>{const script=D.escortScene(key);show(script);say('Recording script: '+script.recordingScript);});
$('sample-flight').onclick=()=>{show(D.templates.flight);say('Flight sample ready.');};
function showSerein(source,bifrost,save=false){
 const pegasus=D.sereinScene(source,false),other=D.sereinScene(source,true);
 sereinBifrost=bifrost;
 show(bifrost?other:pegasus,false,source);
 if(save)try{localStorage.setItem(SEREIN_KEY,JSON.stringify(source));}catch{}
 say('Campaign radio ready. Travel and docking are skipped in rehearsal. Edits stay local until released from the Story Book.');
}
function openSerein(bifrost){
 let local=null;try{local=JSON.parse(localStorage.getItem(SEREIN_KEY));}catch{}
 const canonical=window.RiftStoryBook?.chapters?.supply?.sereinRadio;
 showSerein(local?.revision>=canonical?.revision?local:canonical,bifrost);
}
$('sample-dock').onclick=errorWrap(()=>openSerein(false));
$('serein-bifrost').onclick=errorWrap(()=>openSerein(true));
$('serein-restore').onclick=errorWrap(()=>showSerein(window.RiftStoryBook?.chapters?.supply?.sereinRadio,sereinBifrost));
function showCargo(source,save=false){
 const script=D.cargoBriefingScene(source);
 show(script,false);
 if(save)try{localStorage.setItem(CARGO_KEY,JSON.stringify(script));}catch{}
 say('Campaign cargo briefing ready. The mission plays this when the pilot talks to the worker.');
}
$('campaign-cargo').onclick=errorWrap(()=>{
 let draft=null;try{draft=JSON.parse(localStorage.getItem(CARGO_KEY));}catch{}
 const source=window.RiftStoryBook?.chapters?.supply?.cargoBriefing;
 showCargo(draft?.revision>=source?.revision?draft:source);
});
const arcadeComms=$('arcade-comms');
if(arcadeComms)arcadeComms.onclick=errorWrap(()=>{
 const scene=window.RiftArcadeStory?.preview();
 if(!scene)throw Error('Arcade expression library unavailable.');
 show(scene,false);say('Eight contractor expressions and Varuk comms. Preview only; no Arcade or campaign saves are changed.');
});
$('campaign-rally').onclick=errorWrap(()=>{
 const canonical=D.rallyScene();
 if(!canonical)throw Error('Campaign scene unavailable.');
 show(canonical);say('Loaded the campaign and Replay script. Rehearsal and saved drafts stay local; export an edit to update the Story Book in source control.');
});
$('interpret').onclick=errorWrap(()=>{const s=D.author($('brief').value,$('scene-kind').value);if(s.id===scene.id)s.revision=scene.revision+1;show(s);say('Draft staged. Edit any beat in Scene JSON.');});
$('apply').onclick=errorWrap(()=>{const s=JSON.parse($('scene-data').value);if(s.id===D.sereinId){if(sereinDraft&&s.revision<=sereinDraft.revision)s.revision=sereinDraft.revision+1;showSerein(s,sereinBifrost,true);return;}if(s.id===D.cargoBriefingId){if(scene.id===s.id&&s.revision<=scene.revision)s.revision=scene.revision+1;showCargo(s,true);return;}if(sereinDraft||scene.id===D.cargoBriefingId)throw Error('Keep the campaign scene ID when applying changes.');if(s.id===scene.id&&s.revision<=scene.revision)s.revision=scene.revision+1;show(s);say('Scene revision saved.');});
$('import-scene').onchange=errorWrap(async e=>{const f=e.target.files[0];if(!f)return;if(f.size>500000)throw Error('Scene file exceeds 500 KB.');const data=JSON.parse(await f.text());if(data?.id===D.sereinId)showSerein(data,sereinBifrost,true);else if(data?.id===D.cargoBriefingId)showCargo(data,true);else{show(data);say('Scene imported.');}});
$('export-scene').onclick=()=>{const data=sereinDraft??scene;download(data.id+'-v'+data.revision+'.json',JSON.stringify(data,null,2),'application/json');};
$('export-script').onclick=()=>download(scene.id+'-voice-script.txt',D.lines(scene).map(x=>'['+x.voice+' | '+x.expression+' | '+x.filename+']\n'+x.text).join('\n\n'),'text/plain');
$('review-lines').onclick=()=>{$('line-assets').hidden=!$('line-assets').hidden;};
$('bulk-audio').onchange=errorWrap(async e=>{const ids=new Set(D.lines(scene).map(x=>x.id));for(const f of e.target.files){const id=f.name.replace(/\.[^.]+$/,'').toLowerCase();if(ids.has(id))await bind(slot(id),f);else unused.add(f.name);}renderLines();});
$('mute').onchange=()=>{if($('mute').checked)stopAudio();};
$('emit').onclick=()=>{const n=$('signal').value.trim();if(run&&/^[a-z][a-z0-9-]{0,63}$/.test(n)){run.signal(n);say('Signal emitted: '+n);}};
$('reset').onclick=()=>{reset();say('Preview reset. Scene and recordings are retained.');};
function arcadePreviewPortrait(scene,id,expression){
 if(scene.id!=='arcade-comms-preview')return null;
 const art=window.RiftArcadeStory;
 return id==='contractor'?(art?.faces[expression]??art?.faces.relaxed)?.file:id==='varuk'?art?.art.varuk.file:null;
}
function portrait(url,node){node.hidden=!url;if(url)node.src=url.startsWith('blob:')?url:'./'+url;else node.removeAttribute('src');}
function dispatch({phase,event:e,key}){
 if(phase==='end'){if(e.type==='dialogue'&&captionId===e.id){$('caption').hidden=true;captionId=null;if(!sereinDraft||!e.carryVoice)stopAudio();}if(e.type==='pause')adapter?.unfreeze();return;}
 const log=document.createElement('li');log.textContent=run.time.toFixed(1)+'s · '+e.id;$('log').append(log);
 if(e.type==='dialogue'){const speaker=D.actor(scene,e.speaker),art=localArt(e.speaker,'expression',e.expression??'neutral')??arcadePreviewPortrait(scene,e.speaker,e.expression)??speaker.expressions?.[e.expression]??localArt(e.speaker,'portrait')??speaker.art;
  captionId=e.id;portrait(art,$('portrait'));$('speaker').textContent=speaker.name;$('expression').textContent=e.expression??'';$('dialogue').textContent=e.text;$('caption').hidden=false;
  if(scene.kind==='intercom'){const stage=$('stage-portrait');stage.style.transform='';portrait(art??(scene.id===D.rallyId?null:D.cast.tessa.art),stage);$('stage-placeholder').hidden=true;}
  if(bindings.has(slot(e.id)))sound(null,bindings.get(slot(e.id)));
  else if(D.escortSceneIds.has(scene.id)&&D.escortRecordingById[scene.id]===e.recording)
   sound(e.recording,null,.75,e.recordingOffset);
  else if((sereinDraft||scene.id===D.cargoBriefingId)&&/^[a-z0-9][a-z0-9_-]*\.mp3$/i.test(e.recording??''))sound(e.recording,null,e.recordingGain??.52);
 }else if(e.type==='sprite'){
  let img=spriteNodes.get(e.speaker);if(e.hide){img?.remove();spriteNodes.delete(e.speaker);}
  else{const src=localArt(e.speaker,'sprite');if(src){if(!img){img=document.createElement('img');img.alt='';$('sprite-layer').append(img);spriteNodes.set(e.speaker,img);}img.src=src;img.style.left=e.x+'%';img.style.top=e.y+'%';img.style.transform='translate(-50%,-100%) scale('+e.scale+')';}else say('Missing NPC sprite for '+e.speaker);}
 }else if(e.type==='objective')$('objective').textContent=e.text;
 else if(e.type==='audio')sound(D.audioCues[e.cue],null);
 else if(e.type==='camera'&&scene.kind==='intercom'){
  const stage=$('stage-portrait');
  if(scene.id==='serein-escort-reveal'&&e.id==='serein-exterior-reveal'){
   portrait('serein-donut-horizontal.webp',stage);
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)stage.animate([{opacity:0},{opacity:1}],{duration:760,easing:'ease-in-out'});
  }else if(scene.id==='serein-escort-reveal'&&e.id==='serein-exterior-return'){
   const reset=()=>{if(scene.id==='serein-escort-reveal'&&stage.getAttribute('src')?.endsWith('serein-donut-horizontal.webp'))portrait(D.actor(scene,'navy-escort').art,stage);};
   if(matchMedia('(prefers-reduced-motion: reduce)').matches)reset();
   else stage.animate([{opacity:1},{opacity:0}],{duration:e.duration*1000,easing:'ease-in-out'}).finished.then(reset).catch(()=>{});
  }
  stage.style.transform='scale('+(e.zoom??1)+')';
 }
 if(adapter&&!adapter.apply(e,key))throw Error('Flight command could not be applied: '+e.id);
}
function play(epoch){
 const script=scene.id===D.rallyId?D.rallyScene('Pegasus',{chapters:{intercept:{departureRadio:scene}}}):scene;
 run=D.runner(script,dispatch,{runId:'local-'+epoch});let then=performance.now();
 function step(now){
  if(serial!==epoch||!run)return;
  try{
   const state=adapter?.snapshot();
   if(state?.alive===false){say('Pilot disabled. Reset to rehearse again.');return;}
   if(adapter&&state&&!state.active){say('Flight preview exited. Reset to rehearse again.');return;}
   if(!document.hidden&&!state?.paused)run.update((now-then)/1000,state??{});then=now;
   if(run.done){say('Rehearsal complete. No pilot progress saved.');return;}
   raf=requestAnimationFrame(step);
  }catch(e){adapter?.unfreeze();say(e.message);}
 }raf=requestAnimationFrame(step);
}
function startPreview(baseOnly=false){
 reset();const epoch=serial;say('Starting rehearsal…');
 if(!baseOnly&&scene.kind==='intercom'){$('intercom').hidden=false;portrait(scene.id===D.rallyId?D.cast.leena.art:scene.id===D.cargoBriefingId?D.cast['cargo-worker'].art:scene.id==='arcade-comms-preview'?arcadePreviewPortrait(scene,'contractor','relaxed'):D.cast.tessa.art,$('stage-portrait'));$('stage-placeholder').hidden=true;$('stage-portrait').style.transform='scale(1)';$('guide').textContent=(sereinDraft||scene.id===D.cargoBriefingId)?'Campaign intercom · existing recordings and captions.':'Intercom preview · text only until recordings are bound.';say('Rehearsal running.');play(epoch);return;}
 const f=$('flight');f.hidden=false;$('guide').textContent='Solo Free Flight · Battle Fleet Map. Press Launch on the Pegasus flight deck.'+(baseOnly?' No mission events will run.':' Scene events begin after takeoff.');
 f.onload=()=>{if(serial!==epoch)return;try{
  adapter=f.contentWindow.RiftDirectorFlight;if(!adapter?.start())throw Error('The Solo Free Flight preview did not start. Reload this page and retry.');
  say(baseOnly?'Solo Free Flight ready.':'Ready on deck. Scene clock paused until takeoff.');
  if(!baseOnly){
   function waitForLaunch(){
    if(serial!==epoch||!adapter)return;
    try{
     const status=adapter.snapshot();
     if(!status?.active){say('Flight preview exited. Reset to rehearse again.');return;}
     if(status.airborne){say('Scene running on Solo Free Flight.');play(epoch);return;}
     raf=requestAnimationFrame(waitForLaunch);
    }catch(e){say(e.message);}
   }
   raf=requestAnimationFrame(waitForLaunch);
  }
 }catch(e){say(e.message);}};
 f.src='./?director-preview=1';
}
$('run').onclick=errorWrap(()=>startPreview());
$('run-base').onclick=errorWrap(()=>startPreview(true));
show(scene,false);
})();
