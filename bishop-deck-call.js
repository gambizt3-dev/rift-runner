'use strict';
(()=>{
 const card=document.getElementById('bishop-incoming-call'),message=document.getElementById('bishop-call-message');
 if(!card||!message)return;
 const call=window.RiftStoryBook?.chapters?.starter?.call;
 if(!call)return;
 const {eventId,cueOffsetMs:cueMs}=call;
 card.setAttribute('aria-label','Mission intercom: '+call.caller);
 const photo=card.querySelector('img'),name=card.querySelector('.mission-intercom-name');
 if(photo)photo.src=call.portrait;
 if(name)name.textContent=call.caller;
 const interior=document.getElementById(call.guidance.menu),bridge=document.getElementById(call.guidance.destination);
 let eventTimer=null;
 function refreshGuide(){
  const m=window.RiftMissions,event=m?.intercomEvent?.(eventId);
  interior?.toggleAttribute('data-mission-guide',!!eligible()&&!!event&&!event.followed&&!m.starterBriefed?.());
 }
 bridge?.addEventListener('click',()=>{
  const m=window.RiftMissions;
  if(interior?.hasAttribute('data-mission-guide'))m?.followIntercomEvent?.(eventId,m.intercomCharacter?.());
  refreshGuide();
 });
 window.addEventListener('rift:intercomevent',refreshGuide);
 window.addEventListener('focus',refreshGuide);
 let audio=null,voiceBuffer=null,voiceNode=null,voiceToken=0,voicePending=false,played=false,voiceArmed=false;
 let shown=null,timer=null,signoffTimer=null,hideTimer=null,closeWake=null;
 const introText=call.text;
 function soundOn(){
  try{return localStorage.getItem('rift-runner.sound.v1')!=='off';}catch{return true;}
 }
 function loadVoice(ctx){
  if(voiceBuffer?.ctx===ctx)return voiceBuffer.promise;
  const promise=fetch(call.audio).then(r=>{
   if(!r.ok)throw Error('Voice unavailable');
   return r.arrayBuffer();
  }).then(b=>ctx.decodeAudioData(b));
  voiceBuffer={ctx,promise};
  promise.catch(()=>{if(voiceBuffer?.promise===promise)voiceBuffer=null;});
  return promise;
 }
 function unmuteComms(){
  if(document.hidden||!soundOn())return null;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return null;
  try{
   if(!audio||audio.state==='closed')audio=new Audio();
   if(audio.state!=='running')audio.resume().catch(()=>{});
   return audio;
  }catch{return null;}
 }
 function eligible(){
  const requested=new URLSearchParams(location.search).get('vessel');
  if((requested&&requested!==call.vessel)||(window.RiftVessel?.id&&window.RiftVessel.id!==call.vessel))return null;
  const missions=window.RiftMissions;
  if(!missions?.getStarter||missions.getStarter()||missions.starterBriefed?.())return null;
  try{
   const profile=JSON.parse(localStorage.getItem('rift-runner.pilot-profile.v1'));
   if(profile?.version!==2||typeof profile.callsign!=='string'||!profile.callsign.trim())return null;
   const generation=missions.generation?.()??'legacy';
   return 'rift-runner.bishop-intro-call.v1.'+generation+'.'+(typeof profile.salt==='string'?profile.salt:profile.callsign.toLowerCase());
  }catch{return null;}
 }

 function cancelCues(){
  clearTimeout(timer);timer=null;

 }
 function stopVoice(){
  voiceToken++;voicePending=false;
  if(voiceNode){const node=voiceNode;voiceNode=null;node.onended=null;try{node.stop();}catch{}node.disconnect();}
 }
 function hideCall(){
  if(closeWake?.())shown=null;
  closeWake=null;
  clearTimeout(signoffTimer);clearTimeout(hideTimer);
  if(eventTimer!==null){clearTimeout(eventTimer);eventTimer=null;if(!window.RiftMissions?.intercomEvent?.(eventId))shown=null;}
  voiceArmed=false;stopVoice();card.hidden=true;card.removeAttribute('data-phase');message.textContent='';
 }
 function signOffAfter(ms){
  clearTimeout(signoffTimer);
  signoffTimer=setTimeout(()=>{
   if(card.hidden)return;
   stopVoice();card.dataset.phase='fade';hideTimer=setTimeout(hideCall,330);
  },ms);
 }
 async function playVoice(ctx,gesture=false){
  const key=shown;
  if(!ctx||!key||card.hidden||card.dataset.phase!=='receive'||document.hidden||!soundOn()||eligible()!==key||window.RiftMissions.starterBriefed?.()||played||voicePending)return;
  if(!gesture&&ctx.state!=='running')return;
  const token=++voiceToken;voicePending=true;
  try{
   if(ctx.state!=='running')await ctx.resume();
   const buffer=await loadVoice(ctx);
   if(token!==voiceToken||card.hidden||document.hidden||!soundOn()||eligible()!==key||window.RiftMissions.starterBriefed?.()||ctx.state!=='running')return;
   const node=ctx.createBufferSource();node.buffer=buffer;node.connect(ctx.destination);voiceNode=node;
   node.onended=()=>{if(voiceNode===node){voiceNode=null;signOffAfter(620);}node.disconnect();};
   const lead=window.RiftRadioCodec?.lead(ctx)??0;
   node.start(ctx.currentTime+lead+(lead ? .012 : 0));played=true;
   signOffAfter(Math.max(800,buffer.duration*1000+900));
  }catch{if(token===voiceToken)stopVoice();}
  finally{if(token===voiceToken)voicePending=false;}
 }
 function unlockFromInput(ev){
  if(!ev.isTrusted)return;
  const key=eligible();if(!key)return;
  if(shown!==key)unmuteComms();
  else if(voiceArmed&&!card.hidden&&!played&&card.dataset.phase==='receive'&&!window.RiftMissions.starterBriefed?.())void playVoice(unmuteComms(),true);
 }
 window.addEventListener('pointerdown',unlockFromInput,{passive:true});
 window.addEventListener('pointerup',unlockFromInput,{passive:true});
 window.addEventListener('keydown',unlockFromInput);
 function schedule(){
  cancelCues();
  refreshGuide();
  const key=eligible();
  if(!key||document.hidden){hideCall();return;}
  if(!card.hidden&&key!==shown)hideCall();
  if(!soundOn()||window.RiftMissions.starterBriefed?.())stopVoice();
  if(shown===key)return;
  timer=setTimeout(()=>{
   timer=null;if(document.hidden||eligible()!==key||shown===key)return;
   shown=key;played=false;
   const missions=window.RiftMissions,briefed=missions.starterBriefed?.();
   const objective=briefed?missions.starterObjective?.():null;
   card.dataset.phase='receive';card.hidden=false;
   message.textContent=briefed?('Admiral Bishop: '+(objective?.label??'Your assignment is still open.')):introText;
   let begun=false;
   const begin=voiced=>{
    if(begun||shown!==key||document.hidden||eligible()!==key)return;
    begun=true;voiceArmed=voiced;
    signOffAfter(call.noVoiceHoldMs);
    if(!briefed&&!missions.intercomEvent?.(eventId)){
     const character=missions.intercomCharacter?.();
     if(character)eventTimer=setTimeout(()=>{
      eventTimer=null;
      if(!document.hidden&&eligible()===key&&shown===key)missions.triggerIntercomEvent?.(eventId,character);
      refreshGuide();
     },cueMs);
    }
    if(voiced&&!briefed&&soundOn())void playVoice(unmuteComms(),true);
   };
   if(!briefed)closeWake=window.RiftStoryWake?.({
    title:'Incoming call from Admiral Bishop',detail:'Tap once to answer the intercom.',
    wake:()=>begin(true),skip:()=>begin(false)
   });
   if(!closeWake)begin(false);
  },call.openAtMs);
 }
 window.addEventListener('storage',e=>{if(e.key?.startsWith('rift-runner.intercom-event.v1.')){refreshGuide();return;}if(!e.key||['rift-runner.pilot-profile.v1','rift-runner.character-generation.v1','rift-runner.starter-briefing.v1','rift-runner.mission-log.v1','rift-runner.hull-owned.v1','rift-runner.ship-build.v1','rift-runner.sound.v1'].includes(e.key))schedule();});
 window.addEventListener('pageshow',e=>{if(e.persisted){shown=null;schedule();}});
 window.addEventListener('pagehide',()=>{cancelCues();hideCall();if(audio){audio.close().catch(()=>{});audio=null;voiceBuffer=null;}});
 document.addEventListener('visibilitychange',schedule);
 schedule();
})();
