'use strict';
(() => {
 const get=id=>document.getElementById(id);
 const captain=get('bridge-captain'),brief=get('bridge-mission'),parts=get('mission-parts');
 if(!captain||!brief||!parts)return;
 const vessel=window.RiftVessel;
 const requestedOrder=new URLSearchParams(window.location.search).get('order');
 if(vessel?.id==='bifrost'){
  const scene=get('bridge-scene'),briefings=get('bifrost-bridge-briefings');
  const talk=get('bifrost-talk-action'),background=get('bifrost-bridge-interior'),fallback=get('pegasus-bridge-interior');
  const integrated=get('bifrost-bridge-crew'),portrait=get('bifrost-bridge-admiral');
  const showIntegrated=()=>{
   scene.dataset.art='integrated';
   integrated.hidden=false;background.hidden=true;fallback.hidden=true;portrait.hidden=true;
  };
  integrated.addEventListener('load',showIntegrated,{once:true});
  background.addEventListener('load',()=>{
   if(scene.dataset.art==='integrated')return;
   background.hidden=false;fallback.hidden=true;
  },{once:true});
  integrated.src='./bifrost-bridge-crew.webp';
  background.src='./bifrost-bridge-interior.webp';
  captain.querySelector('span').textContent='Talk to Admiral Adaline';
  captain.setAttribute('aria-label','Talk to Admiral Adaline');
  captain.setAttribute('aria-controls','bifrost-bridge-briefings');
  captain.tabIndex=-1; // The below-scene control is the single keyboard tab stop.
  talk.hidden=false;captain.hidden=false;scene.dataset.captain='front';
  const toggleBriefings=()=>{
   const open=briefings.hidden;
   briefings.hidden=!open;
   for(const control of [captain,talk])control.setAttribute('aria-expanded',String(open));
   scene.dataset.talking=String(open);
   if(open){paint();get('bifrost-briefing-title').focus({preventScroll:true});}
   else talk.focus({preventScroll:true});
  };
  const log=window.RiftMissions,select=get('adaline-mission-select'),action=get('adaline-mission-action'),next=get('adaline-destination');
  const scope='bifrost',hangar='./index.html?hangar=carrier&vessel=bifrost',shop='./carrier-shop.html?vessel=bifrost';
  const cards={
   starter:['Earn Your Rift-3','Mechanic, there’s a damaged Rift-3 in our hangar. Repair it, get it fitted for flight, and report back to me. Do that and the ship is yours.'],
   supply:['Supply Run','We’re short on metal and He-3. Plot a course to the resupply port, load the freighter, and bring it back to Bifrost.'],
   intercept:['Repillian Intercept','We’ve picked up Repillian scouts in the asteroid field. Meet Leena and Tomas at the Formation Bay. Launch together, head north from the fleet, and report back here once the field is clear.']
  };
  let handle=null,openOrder=requestedOrder;
  const paint=()=>{
   const g=log?.generation(),starter=log?.getStarter();
   const ids=starter?Object.keys(cards):['starter'];
   if(select.options.length!==ids.length){
    const chosen=select.value;select.replaceChildren(...ids.map(id=>new Option(cards[id][0],id)));
    if(ids.includes(chosen))select.value=chosen;
   }
   if(ids.includes(openOrder))select.value=openOrder;
   openOrder=null;
   const id=select.value||'starter',card=cards[id],say=message=>{get('adaline-status').textContent=message;};
   const on=(label,fn)=>{action.textContent=label;action.hidden=false;handle=fn;};
   const to=(label,url)=>{next.textContent=label;next.href=url;next.hidden=false;};
   action.hidden=next.hidden=true;handle=null;
   get('adaline-orders').textContent=card[1];
   if(!log?.intercomCharacter?.()){say('Create or select your pilot to receive orders.');return;}
   if(id==='starter'){
    if(starter){say('Completed. The Rift-3 is yours, pilot.');return;}
    const state=log.starterObjective().id;
    const ready=window.RiftFighterParking?.get?.('rift-fighter');
    if(!log.starterBriefed()){
     say('Awaiting your acceptance.');
     on('Accept mission',()=>log.markStarterBriefing(scope));return;
    }
    if(ready&&ready!==scope){say('Your fighter is parked on Pegasus. Visit that hangar to work on it.');to('Pegasus Hangar','./index.html?hangar=carrier&vessel=rift-carrier');}
    if(state==='turnIn'){say('Your fighter is ready. Report to Admiral Adaline.');on('Turn in mission',()=>log.lodgeStarter(g));return;}
    if(ready&&ready!==scope)return;
    say(({claim:'Claim the damaged Rift-3 in the Bifrost Hangar.',repair:'Start the free repair on the hangar pad.',repairing:'Repairs are underway. Check the hangar pad.',shop:'Get the required parts and fit them in the hangar.',fit:'Fit your four required parts in the hangar.'})[state]??'Check your fighter in the hangar.');
    to(state==='shop'?'Go to Shop':'Go to Hangar',state==='shop'?shop:hangar);return;
   }
   const supply=id==='supply',order=supply?log.getSupply():log.getIntercept();
   if(order?.lodgedAt){say('Mission complete.');if(!supply)to('Go to Hangar for Replay',hangar);return;}
   if(order?.victoryAt){
    say('Ready to turn in to Admiral Adaline.');
    on('Turn in mission',()=>supply?log.lodgeSupply(g):
     (order.bishopBonus!=='turn-in'||window.RiftCredits?.claimBishopTurnIn?.(g,order.acceptedAt)?.saved)&&log.lodgeIntercept(g,order.acceptedAt));
   }else if(!order){
    say('Mission available.');on('Accept mission',()=>supply?log.acceptSupply(g,scope):log.acceptIntercept(g));
   }else if(supply){
    const ship=log.supplyVessel(order);
    say(ship===scope?'Open the Galaxy Map to plot your course or board the freighter.':'This shipment was assigned to Pegasus. Finish it there; you can turn it in to Adaline.');
    to(order.queuedAt?'Go to Hangar':'Open Galaxy Map',order.queuedAt?'./index.html?hangar=carrier&vessel='+ship:'./galaxy-map.html?vessel='+ship+'&mission=supply');
   }else{
    say('Mission accepted. Board your fighter at the Formation Bay to launch with Leena and Tomas.');
    to('Go to Hangar',hangar+'&order=intercept');
   }
  };
  select.addEventListener('change',paint);
  action.addEventListener('click',()=>{if(!handle)return;const result=handle();paint();if(!result)get('adaline-status').textContent='Could not save the mission. Check your pilot and try again.';});
  window.addEventListener('pageshow',paint);window.addEventListener('storage',paint);paint();
  captain.addEventListener('click',toggleBriefings);
  talk.addEventListener('click',toggleBriefings);
  return; // Adaline issues the shared campaign with her own text and art.
 }
 const voice=get('captain-voice'),lodge=get('mission-lodge'),notice=get('bridge-notice');
 const completionVoice=get('bishop-completion-voice'),completionReplay=get('bishop-completion-replay');
 const nextAssignment=get('bishop-next-assignment');
 const accept=get('mission-accept'),launch=get('mission-launch'),picker=get('mission-picker'),selector=get('mission-select');
 const log=window.RiftMissions,scene=get('bridge-scene'),qualifications=log?.qualifications??[];
 const rendezvous=window.RiftRendezvous,crew=get('mission-crew'),wing='rendezvous';
 const story=window.RiftStoryBook?.chapters;
 const wingTitle=story?.rendezvous?.title??'Wing Rendezvous',wingLines=story?.rendezvous?.lines??[];
 const starterAudio=story?.starter?.briefing?.audio;
 const wingVoice=get('wing-briefing-voice'),wingControls=get('wing-briefing-controls'),wingStep=get('wing-briefing-step');
 const wingNext=get('wing-briefing-next'),wingReplay=get('wing-briefing-replay');
 let wingParagraph=0;
 const moreWingBriefing=()=>wingParagraph<wingLines.length-1;
 const rankCopy=story?.qualification;
 const supplyChart=get('supply-chart');
 const missionCards=new Map([['supply',story?.supply??{title:'Supply Run',number:'05',order:'Open the Galaxy Map to plot a resupply run.'}],['intercept',story?.intercept??{title:'Repillian Intercept',number:'04',order:''}],
 ...qualifications.map(({id,rank})=>[id,{rank,title:(rankCopy?.title??'{rank} Qualification').replace('{rank}',rank),
  order:id==='wingman'?(rankCopy?.wingmanOrder??''):(rankCopy?.rankOrder??'').replace('{rank}',rank)}])]);
 const requestedQualification=new URLSearchParams(window.location.search).get('qualification');
 let shown,selected=qualifications.some(q=>q.id===requestedQualification)?requestedQualification:['starter','intercept','supply'].includes(requestedOrder)?requestedOrder:undefined,choiceSignature='';
 const choices=()=>[
  ...(!log?.getStarter()?(log?.starterSummoned?.()||log?.starterBriefed?.()?['starter']:[]):[
   ...(!log.getIntercept()?.lodgedAt?['intercept']:[]),
   ...(!log.getSupply()?.lodgedAt?['supply']:[]),
   ...qualifications.map(({id})=>id).filter(id=>log.getQualification(id)||log.qualificationEligible(id))
  ]),
  ...(rendezvous&&rendezvous.generation()!==undefined?[wing]:[])
 ];
 const missionFor=stage=>stage===wing?rendezvous?.get():stage==='intercept'?log?.getIntercept():stage==='supply'?log?.getSupply():log?.getQualification?.(stage);
 const phase=()=>{
  const options=choices();
  if(options.includes(selected))return selected;
  const entries=options.map(id=>({id,mission:missionFor(id)}));
  return (entries.find(({mission})=>mission?.victoryAt&&!mission.lodgedAt)??
   entries.find(({mission})=>mission&&!mission.victoryAt&&!mission.completedAt)??
   entries.find(({id,mission})=>id!==wing&&!mission)??
   entries.filter(({id})=>id!==wing).at(-1)??entries.at(-1))?.id??'none';
 };
 const titleFor=stage=>stage===wing?wingTitle:missionCards.get(stage)?.title??story?.starter?.title??'Earn Your Rift-3';
 function renderPicker(stage){
  if(!picker||!selector)return;
  const options=choices(),signature=options.join(',');
  picker.hidden=options.length<2;
  if(signature!==choiceSignature){
   choiceSignature=signature;
   selector.replaceChildren(...options.map(id=>{
    const option=document.createElement('option');option.value=id;option.textContent=titleFor(id);return option;
   }));
  }
  selector.value=stage;
 }
 const interceptForReport=()=>{const m=log?.getIntercept?.();return phase()==='intercept'&&m?.victoryAt&&!m.lodgedAt?m:null;};
 const updateCaptainIntent=()=>{
  const text=interceptForReport()?'Turn in mission':'Talk to Admiral Bishop';
  const target=captain.querySelector('span');if(target&&target.textContent!==text)target.textContent=text;
 };
 const setCaptain=available=>{
  scene.dataset.captain=available?'front':'back';
  captain.hidden=!available;updateCaptainIntent();
 };
 function showBrief(open){
  shown=open?phase():null;
  if(shown===wing)wingParagraph=0;
  brief.hidden=!open;
  captain.setAttribute('aria-expanded',String(open));
  scene.dataset.talking=String(open);
  if(!open)syncHangarCue();
 }

 let hangarSignal,hangarSignalTimer=0,hangarFollowed=false;
 const cueSoundAllowed=()=>{try{return localStorage.getItem('rift-runner.sound.v1')!=='off';}catch{return true;}};
 const cueWanted=()=>{const m=log?.getIntercept?.();return !!launch&&!brief.hidden&&!launch.hidden&&shown==='intercept'&&!!m?.acceptedAt&&!m.victoryAt&&!m.lodgedAt&&!hangarFollowed;};
 function chirpHangar(){
  const ctx=hangarSignal;
  if(!cueWanted()||document.hidden||!cueSoundAllowed()||ctx?.state!=='running'||
   [voice,wingVoice,completionVoice].some(a=>a&&!a.paused&&!a.ended))return;
  const time=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
  osc.type='sine';osc.frequency.setValueAtTime(740,time);osc.frequency.setValueAtTime(940,time+.09);
  gain.gain.setValueAtTime(.0001,time);
  gain.gain.exponentialRampToValueAtTime(.07,time+.012);
  gain.gain.exponentialRampToValueAtTime(.0001,time+.069);
  gain.gain.setValueAtTime(.0001,time+.09);
  gain.gain.exponentialRampToValueAtTime(.053,time+.105);
  gain.gain.exponentialRampToValueAtTime(.0001,time+.17);
  osc.connect(gain);gain.connect(ctx.destination);osc.onended=()=>{osc.disconnect();gain.disconnect();};
  osc.start(time);osc.stop(time+.18);
 }
 function syncHangarCue(){
  const wanted=cueWanted()&&!document.hidden;
  launch?.toggleAttribute('data-hangar-cue',wanted);
  if(!wanted&&hangarSignalTimer){window.clearInterval(hangarSignalTimer);hangarSignalTimer=0;}
  if(wanted&&!hangarSignalTimer){chirpHangar();hangarSignalTimer=window.setInterval(chirpHangar,2500);}
 }
 function armHangarCue(){
  if(!cueSoundAllowed()||(phase()!=='intercept'&&selector?.value!=='intercept'))return;
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  try{
   hangarSignal??=new Audio();
   hangarSignal.resume().then(()=>{if(cueWanted()&&!hangarSignalTimer)syncHangarCue();}).catch(()=>{});
  }catch{}
 }
 for(const target of [captain,accept,selector])target?.addEventListener('click',armHangarCue,{capture:true});
 selector?.addEventListener('change',armHangarCue,{capture:true});
 launch?.addEventListener('click',()=>{hangarFollowed=true;syncHangarCue();});
 document.addEventListener('visibilitychange',syncHangarCue);
 window.addEventListener('pagehide',()=>{hangarFollowed=true;syncHangarCue();});
 window.addEventListener('pageshow',()=>{hangarFollowed=false;syncHangarCue();});
 let voiceAttempt=0,blockedVoice=null;
 const refreshSoundPrompt=window.RiftSoundActivation?.({
  needed:()=>!!blockedVoice&&!brief.hidden,
  skip:target=>!!target?.closest?.('a[href], button'),
  start:()=>{if(blockedVoice)tryVoice(blockedVoice);}
 });
 const resetAudio=audio=>{if(audio){audio.pause();audio.currentTime=0;}};
 function clearBlockedVoice(){voiceAttempt++;blockedVoice=null;refreshSoundPrompt?.();}
 const stopVoice=()=>{clearBlockedVoice();resetAudio(voice);resetAudio(wingVoice);};
 function tryVoice(clip){
  clearBlockedVoice();
  const attempt=voiceAttempt;
  const failed=error=>{
   if(attempt===voiceAttempt&&!brief.hidden&&error?.name==='NotAllowedError'){
    blockedVoice=clip;refreshSoundPrompt?.();
   }
  };
  try{clip.play()?.catch(failed);}catch(error){failed(error);}
 }
 function syncSupplyBriefingCaption(){
  const text=get('mission-orders');if(!text)return;
  text.hidden=!!(shown==='supply'&&voice&&voice.getAttribute('src')===story?.supply?.audio&&!voice.paused&&!voice.ended&&cueSoundAllowed());
 }
 for(const type of ['playing','pause','ended','waiting','error','emptied'])voice?.addEventListener(type,()=>{
  if(type==='waiting'||type==='error'||type==='emptied'){const text=get('mission-orders');if(text)text.hidden=false;}
  else syncSupplyBriefingCaption();
 });
 const playVoice=(url=starterAudio)=>{if(voice&&url){if(voice.getAttribute('src')!==url)voice.src=url;voice.currentTime=0;tryVoice(voice);}};
 let completion=null,completionAttempt=0;
 function stopCompletion(){
  completionAttempt++;
  resetAudio(completionVoice);
  if(completionReplay)completionReplay.hidden=true;
 }
 function playCompletion(){
  if(!completionVoice||!completion||completion.generation!==log?.generation()||!cueSoundAllowed())return;
  const receipt=completion,attempt=++completionAttempt;
  const failed=()=>{
   if(completion!==receipt||completionAttempt!==attempt||document.hidden)return;
   if(completionReplay){
    completionReplay.textContent='Play Bishop’s reply';
    completionReplay.hidden=false;
   }
  };
  if(completionReplay){completionReplay.textContent='Hear Bishop again';completionReplay.hidden=false;}
  completionVoice.currentTime=0;
  try{completionVoice.play()?.catch(failed);}catch{failed();}
 }
 function nextAfterBishop(){
  if(!completion||completion.generation!==log?.generation())return null;
  const playable=choices().filter(id=>id!==completion.stage);
  return playable.find(id=>{
   const mission=missionFor(id);return id!==wing&&mission&&!mission.victoryAt&&!mission.lodgedAt;
  })??playable.find(id=>id!==wing&&!missionFor(id))??
   (playable.includes(wing)&&!rendezvous?.get()?.completedAt?wing:null);
 }
 function paintNextAfterBishop(){
  if(!nextAssignment)return;
  const next=nextAfterBishop();
  nextAssignment.hidden=!next;
  nextAssignment.textContent=next?'Next assignment: '+titleFor(next):'';
 }
 function finishBishopHandIn(stage,message){
  stopCompletion();stopVoice();showBrief(false);selected=undefined;
  completion={stage,generation:log?.generation()};
  refresh();
  notice.textContent=message;
  get('bridge-title').focus({preventScroll:true});
  // Start in the original turn-in gesture, after the briefing refresh. This
  // dedicated voice/control survives changes to the mission picker.
  playCompletion();
 }
 completionReplay?.addEventListener('click',playCompletion);
 nextAssignment?.addEventListener('click',()=>{
  const stage=nextAfterBishop();if(!stage)return;
  stopCompletion();stopVoice();completion=null;nextAssignment.hidden=true;
  selected=stage;notice.textContent='';showBrief(true);render();
  if(stage===wing)playWingLine();
  else if(stage==='intercept'&&interceptCanSpeak())playVoice(story?.intercept?.audio);
  else if(stage==='supply')playSupplyBriefing();
  get('mission-title').focus();
 });
 const interceptCanSpeak=()=>{const mission=log?.getIntercept();return !mission?.victoryAt&&!mission?.lodgedAt&&!mission?.completedAt;};
 const supplyCanSpeak=()=>{const m=log?.getSupply();return cueSoundAllowed()&&!m?.cargoAt&&!m?.victoryAt&&!m?.lodgedAt;};
 const playSupplyBriefing=()=>{if(supplyCanSpeak()&&story?.supply?.audio)playVoice(story.supply.audio);};
 const playWingLine=()=>{
  if(!wingVoice||brief.hidden||shown!==wing)return;
  clearBlockedVoice();resetAudio(wingVoice);
  const path=wingLines[wingParagraph]?.[1];
  if(!path){wingVoice.removeAttribute('src');return;}
  if(wingVoice.getAttribute('src')!==path)wingVoice.setAttribute('src',path);
  tryVoice(wingVoice);
 };
 wingNext?.addEventListener('click',()=>{
  if(brief.hidden||shown!==wing||!moreWingBriefing())return;
  wingParagraph++;render();playWingLine();
  if(!moreWingBriefing())(accept&&!accept.hidden?accept:wingReplay)?.focus();
 });
 wingReplay?.addEventListener('click',playWingLine);
 const keys={hull:'rift-runner.hull-owned.v1',build:'rift-runner.ship-build.v1',fit:'rift-runner.fighter-fit.v1',engine:'rift-runner.engine-fit.v1'};
 const goals=[
  ['engine','engine','stock-thruster'],
  ['core','core','weifer-he3-core'],
  ['battery','battery','kestrel-h20-reserve-cell'],
  ['primary','weapon','blaster']
 ];
 const load=key=>{try{return JSON.parse(window.localStorage.getItem(key));}catch{return null;}};
 const starterOrders=story?.starter?.briefing?.text??'';
 function render(){
  const generation=log?.generation(),stage=phase(),card=missionCards.get(stage),mission=missionFor(stage);
  const status=get('mission-status'),next=get('mission-next');
  const shop=get('mission-shop'),hangar=get('mission-hangar');
  const combat=!!card,isWing=stage===wing;
  const title=get('mission-title'),kicker=get('mission-kicker'),orders=get('mission-orders');
  title.textContent=titleFor(stage);
  if(kicker)kicker.textContent=isWing?'Pegasus crew mission':card?.rank?'Pilot rank qualification':card?'Combat mission '+card.number:(story?.starter?.kicker??'Mission 01');
  if(orders)orders.textContent=isWing?wingLines[wingParagraph]?.[0]??'':card?.order??starterOrders;
  const cargo=get('mission-supply-cargo');if(cargo){cargo.hidden=stage!=='supply';if(!cargo.hidden){const amount=log?.supplyManifest;if(amount){get('brief-metals').textContent=amount.metals+' Metals';get('brief-he3').textContent=amount.he3+' He-3';}}}
  if(wingControls)wingControls.hidden=!isWing;
  if(wingStep&&isWing)wingStep.textContent='Written orders · Paragraph '+(wingParagraph+1)+' of '+wingLines.length;
  if(wingNext)wingNext.hidden=!isWing||!moreWingBriefing();
  if(wingReplay)wingReplay.hidden=!isWing||!wingLines[wingParagraph]?.[1];
  renderPicker(stage);updateCaptainIntent();
  if(lodge){lodge.hidden=true;lodge.textContent=combat?'Turn in mission':'Report to Bishop';}
  if(accept)accept.hidden=!(combat||isWing)||!!mission;
  if(supplyChart)supplyChart.hidden=true;
  if(crew)crew.hidden=!isWing||!mission||!!mission.completedAt;
  if(launch){
   launch.hidden=isWing?!mission?.completedAt:!combat||!mission||!!mission.victoryAt&&!mission.lodgedAt;
   launch.textContent='Go to Hangar';
   const path='./index.html?hangar=carrier&order='+encodeURIComponent(stage);
   launch.setAttribute('href',vessel?.href(path)??path);
  }
  // Combat and wing briefings use only the staged Hangar link so the accepted
  // order stays attached. The generic detour is for the outfitting checklist.
  const outfit=stage==='starter';
  parts.hidden=shop.hidden=hangar.hidden=!outfit;
  if(isWing){
   const met=Number(!!mission?.met.aya)+Number(!!mission?.met.ellis);
   status.textContent=mission?.completedAt?'Wing formed':mission?met+'/2 pilots met':'Mission available';
   next.textContent=mission?.completedAt?'You, Leena and Tomas are ready to fly as a three-pilot wing. Board your fighter in the Hangar to launch.':mission?
    'Visit the Crew Quarters and talk to both pilots. Check the different rooms: they won’t both be in the same place.':
    'Accept the mission, then go to the Crew Quarters to find Leena and Tomas.';
   return;
  }
  if(stage==='supply'){
   if(kicker)kicker.textContent='Story Mission 05';
   if(launch)launch.hidden=true;
   if(supplyChart){supplyChart.hidden=!mission||!!mission.victoryAt;if(mission)supplyChart.href='./galaxy-map.html?vessel='+log.supplyVessel(mission)+'&mission=supply';}
   if(lodge)lodge.hidden=!mission?.victoryAt||!!mission.lodgedAt||generation===undefined;
   status.textContent=mission?.victoryAt?'Ready to turn in':mission?.cargoAt?'Supplies loaded':mission?'Mission accepted':'Mission available';
   next.textContent=mission?.victoryAt?(log?.getSupplyDelivery?.()?'Metal plates and He-3 delivered. Report to Bishop.':'Supplies delivered. Report to Bishop.'):mission?.cargoAt?'Bring the metal plates and He-3 back to '+(log.supplyVessel(mission)==='bifrost'?'Bifrost.':'Pegasus.'):mission?'Open the Galaxy Map for your destination and flight plan.':'Accept the resupply mission to receive your course.';
   return {generation,mission};
  }
  if(stage==='none')return;
  if(combat){
   status.textContent=mission?.lodgedAt?card.rank+' badge earned':mission?.victoryAt?'Ready to turn in':mission?'Mission accepted':'Mission available';
   next.textContent=mission?.lodgedAt?'You can fly this sortie again any time.':mission?.victoryAt?(stage==='intercept'?'Repillian scouts destroyed. Report your victory to Admiral Bishop.':'All six waves cleared. Report your victory to Admiral Bishop.'):
    mission?'Board your fighter in the Hangar to launch. If it was destroyed, repair it there first.':'Accept the mission before launching. Practice or an earlier victory does not count.';
   if(mission?.victoryAt&&!mission.lodgedAt&&lodge&&stage!=='intercept')lodge.hidden=generation===undefined;
   syncHangarCue();
   return {generation,mission};
  }
  const wallet=window.RiftCredits?.getBuildState?.(),catalog=window.RiftCredits?.getCatalog?.();
  shop.removeAttribute('data-next');hangar.removeAttribute('data-next');parts.replaceChildren();
  if(!wallet?.origin||!Array.isArray(catalog)){
   status.textContent='Saved progress is unavailable.';
   next.textContent='Open the game in the same browser where you bought your parts.';
   return;
  }
  const fitCategory=(part,category)=>part.category===category&&(category!=='weapon'||(part.size??3)===3);
  const hull=load(keys.hull),build=load(keys.build);
  const savedFit=build?.version===1&&build.hull==='rift-fighter'?build:null;
  const repaired=hull?.version===1&&hull.hull==='rift-fighter'&&hull.condition==='repaired'||
   !hull&&(wallet.origin==='legacy'||Boolean(savedFit&&goals.some(([slot,category])=>
    catalog.some(p=>p.id===savedFit[slot]&&fitCategory(p,category)&&wallet.owned.includes(p.id)))));
  const legacyFit=load(keys.fit),legacyEngine=load(keys.engine);
  const legacySlot=(slot,fallback)=>{
   const record=slot==='engine'?legacyEngine:legacyFit;
   const entry=record?.version===1?record[slot]:null;
   return catalog.some(p=>p.id===entry&&fitCategory(p,slot==='engine'?'engine':'weapon'))?entry:fallback;
  };
  const fit=repaired?(savedFit??(wallet.origin==='legacy'?{
   engine:legacySlot('engine','stock-thruster'),core:'weifer-he3-core',
   battery:'kestrel-h20-reserve-cell',primary:legacySlot('primary','blaster')
  }:{})):{};
  let owned=0,fitted=0,firstMissing;
  for(const [slot,category,fallback] of goals){
   const options=catalog.filter(p=>fitCategory(p,category)),owns=p=>wallet.owned.includes(p.id);
   const fittedPart=options.find(p=>p.id===fit[slot]&&owns(p));
   const part=fittedPart??options.find(p=>p.id===fallback&&owns(p))??options.find(owns)??options.find(p=>p.id===fallback);
   if(!part)continue;
   const hasPart=owns(part);
   if(hasPart)owned++;else firstMissing??=part;
   if(fittedPart)fitted++;
   const row=document.createElement('li'),name=document.createElement('span'),state=document.createElement('span');
   row.dataset.owned=String(hasPart);name.className='part-name';name.textContent=part.name+(category==='weapon'?' · Size 3':'');
   state.className='part-state';state.textContent=fittedPart?'Fitted':hasPart?'Owned':part.price+' credits';
   row.append(name,state);parts.append(row);
  }
  const ready=fitted===goals.length;
  status.textContent=ready?'Ready to turn in':owned+'/'+goals.length+' acquired · '+fitted+'/'+goals.length+' fitted';
  if(ready){
   next.textContent='The Rift-3 is repaired and fitted. Report back to Admiral Bishop to earn it.';
   if(lodge)lodge.hidden=generation===undefined;
  }else if(!repaired){
   const repairing=hull?.condition==='repairing';
   next.textContent=repairing?'Next: check your repair progress at the Hangar pad.':hull?'Next: repair the damaged Rift-3 on its Hangar pad.':'Next: claim the damaged Rift-3 on its Hangar pad and start the free repair.';
   hangar.dataset.next='true';
  }else if(firstMissing){
   next.textContent='Next: get '+firstMissing.name+(firstMissing.category==='weapon'?' (Size 3)':'')+' from Mara.';
   shop.dataset.next='true';
  }else{
   next.textContent='Next: fit your parts in the Hangar.';
   hangar.dataset.next='true';
  }
  return {ready,generation};
 }
 accept?.addEventListener('click',()=>{
  const stage=phase();
  if(brief.hidden||shown!==stage||stage!==wing&&!missionCards.has(stage)||missionFor(stage))return;
  const gen=stage===wing?rendezvous.generation():log.generation();
  const receipt=stage===wing?rendezvous.accept(gen):stage==='intercept'?log.acceptIntercept(gen):stage==='supply'?log.acceptSupply(gen):log.acceptQualification(stage,gen);
  if(!receipt){get('mission-next').textContent='Could not accept the mission in this browser. Try again.';return;}
  render();(stage===wing?crew:stage==='supply'?supplyChart:launch)?.focus();
 });
 lodge?.addEventListener('click',()=>{
  if(brief.hidden||shown!==phase())return;
  const progress=render(),card=missionCards.get(shown),combat=!!card;
  if(combat?(!progress?.mission?.victoryAt||progress.mission.lodgedAt):!progress?.ready)return;
  const stage=shown;
  const receipt=!combat?log?.lodgeStarter(progress.generation):shown==='intercept'?
   log.lodgeIntercept(progress.generation,progress.mission.acceptedAt):
   shown==='supply'?log.lodgeSupply(progress.generation):log.lodgeQualification(shown,progress.generation,progress.mission.acceptedAt);
  if(!receipt){get('mission-next').textContent='Could not save the mission in this browser. Try again.';return;}
  finishBishopHandIn(stage,!combat?'The Rift-3 is yours. Mission 1 is complete.':card?.rank?card.rank+' badge saved to your Pilot Profile.':'Completion saved to your Pilot Profile.');
 });
 selector?.addEventListener('change',()=>{
  if(brief.hidden||!choices().includes(selector.value))return;
  if(shown===selector.value)return;
  stopVoice();selected=selector.value;showBrief(true);render();syncHangarCue();
  if(shown===wing)playWingLine();
  else if(shown==='supply')playSupplyBriefing();
 });
 captain.addEventListener('click',()=>{
  if(captain.hidden||phase()==='none'){refresh();return;}
  stopCompletion();completion=null;paintNextAfterBishop();
  notice.textContent='';
  const report=interceptForReport();
  if(report){
   const g=log.generation(),due=report.bishopBonus==='turn-in';
   const bonus=due?window.RiftCredits?.claimBishopTurnIn?.(g,report.acceptedAt):null;
   if(due&&!bonus?.saved){notice.textContent='Could not save Bishop’s bonus. Try turning in the mission again.';return;}
   if(!log.lodgeIntercept(g,report.acceptedAt)){notice.textContent='Could not finish the turn-in. Try again.';return;}
   finishBishopHandIn('intercept',due?'Repillian Intercept turned in · +'+bonus.amount+' credits from Bishop.':'Repillian Intercept turned in. No additional bonus is due for this recorded clear.');
   return;
  }
  const stage=phase();
  if(stage==='intercept'){
   if(brief.hidden||shown!==stage){stopVoice();showBrief(true);}
   render();
   if(interceptCanSpeak()&&voice&&(voice.paused||voice.ended))playVoice(story?.intercept?.audio);
   else if(!interceptCanSpeak())stopVoice();
   get('mission-title').focus();
   return;
  }
  if(stage==='supply'){
   if(brief.hidden||shown!==stage){stopVoice();showBrief(true);}
   render();
   if(supplyCanSpeak()&&(voice?.paused||voice?.ended))playSupplyBriefing();
   else if(!supplyCanSpeak())stopVoice();
   get('mission-title').focus();
   return;
  }
  if(stage==='starter'&&log?.starterBriefed?.()){
   if(brief.hidden){stopVoice();showBrief(true);}
   // Keep the next-step guidance, but let Bishop replay the actual briefing.
   if(voice&&(voice.paused||voice.ended))playVoice();
   const status=render();
   const destination=status?.ready?lodge:brief.querySelector('nav [data-next="true"]:not([hidden])');
   const direction=get('mission-next');
   const target=destination??direction;
   if(!destination)direction.tabIndex=-1;
   target?.focus();
   return;
  }
  const opening=brief.hidden;
  showBrief(opening);
  if(opening){
   if(shown==='starter'){
    if(!log?.markStarterBriefing?.()){showBrief(false);refresh();return;}
    playVoice();
   }
   render();
   if(shown===wing)playWingLine();
   get('mission-title').focus();
  }else stopVoice();
 });
 const refresh=()=>{
  if(completion&&completion.generation!==log?.generation()){stopCompletion();completion=null;notice.textContent='';}
  if(!cueSoundAllowed())stopCompletion();
  paintNextAfterBishop();
  const stage=phase(),available=stage!=='none';
  const wasFocused=brief.contains?.(document.activeElement)||!available&&document.activeElement===captain;
  if(!brief.hidden&&shown!==stage){stopVoice();showBrief(false);if(wasFocused)get('bridge-title').focus({preventScroll:true});}
  if(shown==='intercept'&&!interceptCanSpeak()||shown==='supply'&&!supplyCanSpeak())stopVoice();
  setCaptain(available);
  if(!available&&wasFocused)get('bridge-title').focus({preventScroll:true});
  if(available&&!brief.hidden)render();
  syncHangarCue();
 };
 window.addEventListener('pagehide',()=>{stopCompletion();stopVoice();});
 window.addEventListener('pageshow',refresh);
 window.addEventListener('storage',refresh);
 window.addEventListener('rift:walletchange',refresh);
 refresh();
})();
