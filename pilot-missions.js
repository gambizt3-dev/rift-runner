'use strict';
(() => {
 const key='rift-runner.mission-log.v1', generationKey='rift-runner.character-generation.v1';
 const generation=()=>{try{return window.localStorage.getItem(generationKey);}catch{return undefined;}};
 const formationKey='rift-runner.squadron-formation.v1',defaultFormation='echelon-right';
 const formations=new Set([defaultFormation,'echelon-left','trail','line-abreast','front-left','front','front-right','side-left']);
 function getSquadronFormation(){
  try{
   const current=generation(),saved=JSON.parse(window.localStorage.getItem(formationKey));
   return current!==undefined&&saved?.version===1&&saved.generation===current&&formations.has(saved.formation)?saved.formation:defaultFormation;
  }catch{return defaultFormation;}
 }
 function setSquadronFormation(formation,expectedGeneration){
  if(!formations.has(formation)||expectedGeneration===undefined||generation()!==expectedGeneration)return false;
  try{
   const data=JSON.stringify({version:1,generation:expectedGeneration,formation});
   window.localStorage.setItem(formationKey,data);
   return generation()===expectedGeneration&&window.localStorage.getItem(formationKey)===data;
  }catch{return false;}
 }
 const testLayoutKey='rift-runner.squadron-test-layout.v1';
 const testDefault=Object.freeze({player:'echelon-left',wingman:'echelon-right'});
 const validTestLayout=layout=>!!layout&&formations.has(layout.player)&&formations.has(layout.wingman)&&layout.player!==layout.wingman;
 function getSquadronTestLayout(){
  try{
   const current=generation(),saved=JSON.parse(window.localStorage.getItem(testLayoutKey));
   if(current!==undefined&&saved?.version===1&&current===saved.generation&&validTestLayout(saved.layout))
    return {player:saved.layout.player,wingman:saved.layout.wingman};
  }catch{}
  return {...testDefault};
 }
 function setSquadronTestLayout(layout,expectedGeneration){
  if(!validTestLayout(layout)||expectedGeneration===undefined||generation()!==expectedGeneration)return false;
  try{
   const data=JSON.stringify({version:1,generation:expectedGeneration,layout:{player:layout.player,wingman:layout.wingman}});
   window.localStorage.setItem(testLayoutKey,data);
   return generation()===expectedGeneration&&window.localStorage.getItem(testLayoutKey)===data;
  }catch{return false;}
 }
 function getStarter(){
  try{
   const storage=window.localStorage,raw=storage.getItem(key);
   if(raw===null)return null;
   const saved=JSON.parse(raw);
   return saved?.version===1&&saved.generation===storage.getItem(generationKey)&&
    Number.isSafeInteger(saved.completedAt)&&saved.completedAt>0?saved:null;
  }catch{return null;}
 }
 const starterBriefingKey='rift-runner.starter-briefing.v1';
 function starterBriefed(){
  try{const gen=generation(),value=JSON.parse(window.localStorage.getItem(starterBriefingKey));return gen!==undefined&&value?.version===1&&value.generation===gen&&!!value.metAt;}
  catch{return false;}
 }
 function markStarterBriefing(vessel){
  const adaline=vessel==='bifrost'&&window.RiftVessel?.id==='bifrost'&&!!intercomCharacter();
  const gen=generation();if(gen===undefined)return false;if(starterBriefed())return true;if(!adaline&&!starterSummoned()&&!getStarter())return false;
  try{window.localStorage.setItem(starterBriefingKey,JSON.stringify({version:1,generation:gen,metAt:Date.now()}));return generation()===gen&&starterBriefed();}
  catch{return false;}
 }
 const story=window.RiftStoryBook?.chapters;
 const firstCall=story?.starter?.call;
 const starterEventId=firstCall?.eventId??'bishop-starter-summons'; // older builds without the Story Book
 const intercomConditions=Object.freeze({'starter-unbriefed':()=>!getStarter()&&!starterBriefed()});
 const activeStoryCalls=Object.values(story??{}).flatMap(chapter=>chapter.call?[chapter.call]:[]);
 const intercomEvents=Object.freeze(Object.fromEntries((activeStoryCalls.length?activeStoryCalls:[{eventId:starterEventId,condition:'starter-unbriefed'}])
  .filter(call=>Object.hasOwn(intercomConditions,call.condition))
  .map(call=>[call.eventId,intercomConditions[call.condition]])));
 const intercomPrefix='rift-runner.intercom-event.v1.';
 function intercomCharacter(){
  try{
   const gen=generation(),p=JSON.parse(window.localStorage.getItem('rift-runner.pilot-profile.v1'));
   if(gen===undefined||p?.version!==2||typeof p.callsign!=='string'||!p.callsign.trim())return null;
   return JSON.stringify([gen,typeof p.salt==='string'?p.salt:p.callsign.trim().toLowerCase()]);
  }catch{return null;}
 }
 const intercomKey=(id,char,flag)=>intercomPrefix+id+'.'+encodeURIComponent(char)+'.'+flag;
 function intercomEvent(id){
  const char=intercomCharacter();if(!char||!Object.hasOwn(intercomEvents,id))return null;
  try{
   const storage=window.localStorage;
   if(storage.getItem(intercomKey(id,char,'fired'))!=='1')return null;
   return {id,followed:storage.getItem(intercomKey(id,char,'followed'))==='1'};
  }catch{return null;}
 }
 function writeIntercomFlag(id,char,phase){
  if(!char||intercomCharacter()!==char||!Object.hasOwn(intercomEvents,id))return false;
  try{
   const storage=window.localStorage,key=intercomKey(id,char,phase);
   if(storage.getItem(key)==='1')return true;
   storage.setItem(key,'1');
   if(intercomCharacter()!==char||storage.getItem(key)!=='1')return false;
   window.dispatchEvent(new CustomEvent('rift:intercomevent',{detail:{id,phase}}));
   return true;
  }catch{return false;}
 }
 function triggerIntercomEvent(id,char){
  if(!char||intercomCharacter()!==char||!Object.hasOwn(intercomEvents,id))return false;
  return !!intercomEvent(id)||intercomEvents[id]()&&writeIntercomFlag(id,char,'fired');
 }
 const followIntercomEvent=(id,char)=>!!intercomEvent(id)&&writeIntercomFlag(id,char,'followed');
 const starterSummoned=()=>!!intercomEvent(starterEventId);
 function starterObjective(){
  const objective=id=>({...(story?.starter?.objectives?.[id]??{label:'Continue Mission 1',href:null}),id});
  const complete=getStarter();if(complete)return objective('complete');
  if(!starterBriefed())return starterSummoned()?objective('meet'):objective('awaitCall');
  try{
   const storage=window.localStorage,raw=JSON.parse(storage.getItem('rift-runner.hull-owned.v1'));
   const valid=raw?.version===1&&raw.hull==='rift-fighter';const wallet=window.RiftCredits?.getBuildState?.(),owned=wallet?.owned??[];
   const build=JSON.parse(storage.getItem('rift-runner.ship-build.v1'));
   const built=build?.version===1&&build.hull==='rift-fighter';
   if(valid&&raw.condition==='repairing'&&raw.readyAt>Date.now())return objective('repairing');
   const repaired=valid&&(raw.condition==='repaired'||raw.condition==='repairing'&&raw.readyAt<=Date.now())||!raw&&(wallet?.origin==='legacy'||built&&['engine','core','battery','primary'].some(k=>owned.includes(build[k])));
   if(!repaired)return valid?objective('repair'):objective('claim');
   const categories={engine:'engine',core:'core',battery:'battery',primary:'weapon'};
   const catalogue=window.RiftCredits?.getCatalog?.()??[];
   const allowed=(item,kind)=>item?.category===kind&&(kind!=='weapon'||(item?.size??3)===3)&&owned.includes(item.id);
   const ready=built&&Object.entries(categories).every(([slot,kind])=>catalogue.some(p=>p.id===build[slot]&&allowed(p,kind)))||!built&&wallet?.origin==='legacy';
   if(ready)return objective('turnIn');
   return Object.values(categories).every(kind=>catalogue.some(p=>allowed(p,kind)))?objective('fit'):objective('shop');
  }catch{return objective('fallback');}
 }
 function lodgeStarter(expectedGeneration){
  if(expectedGeneration===undefined)return null;
  try{
   const storage=window.localStorage;
   if(storage.getItem(generationKey)!==expectedGeneration)return null;
   const existing=getStarter();
   if(existing)return existing;
   const saved={version:1,generation:expectedGeneration,completedAt:Date.now()},data=JSON.stringify(saved);
   storage.setItem(key,data);
   return storage.getItem(key)===data&&storage.getItem(generationKey)===expectedGeneration?saved:null;
  }catch{return null;}
 }
 const timestamp=value=>Number.isSafeInteger(value)&&value>0;
 function readMission(field){
  const item=getStarter()?.[field];
  return timestamp(item?.acceptedAt)&&(!Object.hasOwn(item,'victoryAt')||timestamp(item.victoryAt))&&
   (!Object.hasOwn(item,'lodgedAt')||timestamp(item.lodgedAt)&&timestamp(item.victoryAt))?item:null;
 }
 function updateMission(field,read,expected,change){
  if(expected===undefined)return null;
  try{
   const storage=window.localStorage,raw=storage.getItem(key),starter=getStarter();
   if(!starter||starter.generation!==expected)return null;
   const previous=read(),mission=change(previous);
   if(!mission)return null;
   if(mission===previous)return previous;
   const data=JSON.stringify({...starter,[field]:mission});
   if(storage.getItem(key)!==raw||generation()!==expected)return null;
   storage.setItem(key,data);
   return storage.getItem(key)===data&&generation()===expected?mission:null;
  }catch{return null;}
 }
 const savedKillsMeet=threshold=>{
  try{
   const kills=window.RiftCredits?.getBuildState?.()?.kills;
   return Number.isSafeInteger(kills)&&kills>=threshold;
  }catch{return false;}
 };
 function mission(field,eligible){
  const get=()=>readMission(field);
  const update=(expected,change)=>updateMission(field,get,expected,change);
  return {
   get,eligible,
   accept:expected=>update(expected,old=>old??(eligible()?{acceptedAt:Date.now()}:null)),
   win:(expected,acceptedAt)=>update(expected,old=>
    !old||old.acceptedAt!==acceptedAt?null:old.victoryAt?old:{...old,victoryAt:Date.now()}),
   lodge:(expected,acceptedAt)=>update(expected,old=>
    !old||old.acceptedAt!==acceptedAt||!old.victoryAt?null:old.lodgedAt?old:{...old,lodgedAt:Date.now()})
  };
 }
 const intercept=mission('intercept',()=>!!getStarter());
 // Supply Run writes to the same generation-scoped story record as combat orders.
 const supplyGet=()=>readMission('supply');
 const supplyManifest=Object.freeze({metals:40,he3:60});
 const validSupplyManifest=m=>m&&['metals','he3'].every(k=>Number.isSafeInteger(m[k])&&m[k]>0&&m[k]<=1000);
 const getSupplyDelivery=()=>{const m=supplyGet();return m?.victoryAt&&validSupplyManifest(m.deliveredManifest)?{metals:m.deliveredManifest.metals,he3:m.deliveredManifest.he3}:null;};
 const supplyUpdate=(expected,change)=>updateMission('supply',supplyGet,expected,change);
 const supplyEdges=new Set(['north','east','south','west']);
 const supplyStation=id=>typeof id==='string'&&/^[a-z]+-resupply$/.test(id);
 const supplyVessel=order=>order?.vessel==='bifrost'?'bifrost':'rift-carrier';
 const supplyAccept=(expected,vessel)=>supplyUpdate(expected,old=>old??{acceptedAt:Date.now(),...(vessel==='bifrost'?{vessel}:{})});
 const supplyPlot=(expected,id,edge,position)=>supplyUpdate(expected,old=>{
  if(!old||old.victoryAt||!supplyStation(id)||!supplyEdges.has(edge)||old.stationId&&old.stationId!==id)return null;
  if(old.voyage)return old;
  const state=window.RiftGalaxyState,from=position??state?.watch(supplyVessel(old))?.sample();
  const voyage=state?.planSupply(id,from);
  return voyage?{...old,stationId:id,edge:old.edge??edge,queuedAt:old.queuedAt??Date.now(),voyage}:null;
 });
 const canReplotSerein=order=>!!(order?.stationId&&order.stationId!=='serein-resupply'&&supplyVessel(order)==='rift-carrier'&&!order.cargoAt&&!order.unloadStartedAt&&!order.victoryAt&&!order.lodgedAt);
 const replotSupplySerein=(expected,stamp,position)=>supplyUpdate(expected,old=>{
  if(old?.acceptedAt!==stamp||!canReplotSerein(old))return null;
  const voyage=window.RiftGalaxyState?.planSupply('serein-resupply',position);
  return voyage?{...old,stationId:'serein-resupply',edge:'north',voyage,queuedAt:Date.now()}:null;
 });
 function repairLegacyPegasusVerdanRoute(){
  const order=supplyGet(),state=window.RiftGalaxyState;
  if(!state||order?.stationId!=='verdan-resupply'||!order.queuedAt||!canReplotSerein(order))return;
  const port=window.RiftGalaxyCatalog?.worlds.find(item=>item.id==='serein-resupply');
  if(!port)return;
  supplyUpdate(generation(),old=>{
   if(old?.acceptedAt!==order.acceptedAt||old.stationId!=='verdan-resupply'||!old.queuedAt||!canReplotSerein(old))return null;
   // Correct the destination of the already-accepted Pegasus story run. The
   // repaired voyage is at Serein; don't make the pilot repeat carrier travel.
   const now=Date.now(),origin=state.supplyVoyage(old,now)?.pose??{sector:'reach',x:port.x,y:port.y};
   const planned=state.planSupply(port.id,origin,now);
   if(!planned)return null;
   const voyage={...planned,departAt:now-(planned.arrivesAt-planned.departAt),arrivesAt:now};
   return {...old,stationId:port.id,edge:'north',voyage};
  });
 }
 document.addEventListener('DOMContentLoaded',repairLegacyPegasusVerdanRoute,{once:true});
 window.addEventListener('pageshow',repairLegacyPegasusVerdanRoute);
 const supplyEnsureVoyage=()=>{const order=supplyGet();if(order?.stationId&&!order.voyage&&!order.victoryAt)supplyPlot(generation(),order.stationId,order.edge);};
 function supplyEta(order=supplyGet(),now=Date.now()){
  if(!order?.queuedAt||order.victoryAt)return null;
  const v=order.voyage,name=supplyVessel(order)==='bifrost'?'Bifrost':'Pegasus';
  if(!Number.isSafeInteger(v?.arrivesAt))return {arrived:false,text:name+' · Course pending'};
  const s=Math.max(0,Math.ceil((v.arrivesAt-now)/1000));
  return {arrived:s===0,text:s===0?name+' · Holding at destination':name+' arrival · '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
 }
 function supplyClock(){
  if(document.visibilityState==='hidden')return;
  const params=new URLSearchParams(window.location.search);
  if(params.has('flight-map')||params.has('transit')||params.has('multiplayer')||(params.has('vessel')&&params.get('vessel')!==supplyVessel(supplyGet())))return;
  const currentEta=supplyEta(),name=supplyVessel(supplyGet())==='bifrost'?'Bifrost':'Pegasus';
  const flying=document.querySelector('#arena-screen:not([hidden])')&&!document.querySelector('dialog[open][id*="hangar"]');
  const eta=flying&&currentEta?.arrived?null:currentEta;
  const loadout=document.querySelector('#hangar-loadout-screen[open] .loadout-nav');
  const hangar=document.querySelector('#hangar[open] .hangar-head');
  const map=document.getElementById('galaxy-viewport');
  const deck=document.querySelector('#carrier-deck-map > .carrier-header');
  const header=loadout??hangar??deck;
  const mode=loadout?'loadout':hangar?'hangar':deck?'deck':map?'map':'floating';
  let badge=document.getElementById('supply-eta-chip');
  if(eta&&!badge){
   badge=document.createElement('div');badge.id='supply-eta-chip';
   badge.style.cssText='box-sizing:border-box;z-index:80;display:flex;align-items:center;justify-content:space-between;gap:12px;max-width:calc(100% - 20px);padding:8px 12px;border-radius:8px;color:#e4f9ff;background:#102d40;border:1px solid #67b1c7;font:700 13px/1.2 system-ui;pointer-events:none;box-shadow:0 4px 14px #020b1466';
   const label=document.createElement('span');label.textContent='Pegasus arrival';badge.append(label);
   const readout=document.createElement('strong');readout.setAttribute('role','timer');readout.setAttribute('aria-label','Time until Pegasus arrives');
   readout.style.cssText='color:#b9fff0;font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap';badge.append(readout);
  }
  if(badge){
   badge.hidden=!eta;badge.style.display=eta?'flex':'none';
   if(eta){
    if(badge.dataset.location!==mode){
     badge.dataset.location=mode;badge.style.inset='auto';badge.style.transform='none';
     if(header){
      header.append(badge);
      if(getComputedStyle(header).position==='static')header.style.position='relative';
      badge.style.position='absolute';badge.style.left='50%';badge.style.top='50%';
      badge.style.transform='translate(-50%, -50%)';badge.style.width='max-content';badge.style.margin='0';
      badge.style.padding='5px 7px';badge.style.gap='5px';badge.style.fontSize='11px';badge.lastElementChild.style.fontSize='13px';
     }else{
      (map??document.body).append(badge);badge.style.position=map?'absolute':'fixed';
      badge.style.left='50%';badge.style.transform='translateX(-50%)';badge.style.width='max-content';badge.style.margin='0';
      badge.style.padding='8px 12px';badge.style.gap='12px';badge.style.fontSize='13px';badge.lastElementChild.style.fontSize='18px';
      if(map)badge.style.bottom='54px';else badge.style.top='max(64px, calc(env(safe-area-inset-top) + 50px))';
     }
    }
    const label=badge.firstElementChild,readout=badge.lastElementChild;
    const value=eta.arrived?'Arrived':eta.text.split(' · ')[1]??eta.text;
    const labelText=header?(eta.arrived?'':'ETA'):(eta.arrived?name+' at the spaceport':name+' arrival');
    if(label.textContent!==labelText)label.textContent=labelText;
    label.hidden=!labelText;
    if(readout.textContent!==value)readout.textContent=value;
    readout.setAttribute('aria-label',eta.arrived?name+' has arrived at the spaceport':'Time until '+name+' arrives');
   }
  }
  window.dispatchEvent(new Event('rift:supply-clock'));
 }
 window.addEventListener('pageshow',supplyClock);
 window.addEventListener('storage',supplyClock);
 document.addEventListener('visibilitychange',supplyClock);
 window.setInterval(supplyClock,500);
 const claimSupplyWaitCall=(expected,acceptedAt,now=Date.now())=>supplyUpdate(expected,old=>
  old&&old.acceptedAt===acceptedAt&&!old.victoryAt&&!old.waitCallAt&&timestamp(old.queuedAt)&&
  now-old.queuedAt>=(story?.supply?.waitCall?.waitMs??40000)&&old.voyage?.arrivesAt>now?{...old,waitCallAt:now}:null);
 const supplyEquip=expected=>supplyUpdate(expected,old=>!old?.queuedAt||old.victoryAt?null:old.equippedAt?old:{...old,equippedAt:Date.now()});
 const supplyLoad=(expected,id)=>supplyUpdate(expected,old=>!old?.equippedAt||old.stationId!==id||old.victoryAt?null:old.cargoAt?old:{...old,cargoAt:Date.now(),cargoManifest:supplyManifest});
 const supplyUnloadMs=240000;
 const supplyStartUnload=(expected,acceptedAt,now=Date.now())=>supplyUpdate(expected,old=>
  !old?.cargoAt||old.acceptedAt!==acceptedAt||old.victoryAt?null:timestamp(old.unloadStartedAt)?old:{...old,unloadStartedAt:now});
 const supplyDeliver=(expected,now=Date.now())=>supplyUpdate(expected,old=>
  !old?.cargoAt?null:old.victoryAt?old:!timestamp(old.unloadStartedAt)||now-old.unloadStartedAt<supplyUnloadMs?null:
   {...old,victoryAt:now,deliveredManifest:validSupplyManifest(old.cargoManifest)?old.cargoManifest:supplyManifest});
 const supplyLodge=expected=>supplyUpdate(expected,old=>!old?.victoryAt?null:old.lodgedAt?old:{...old,lodgedAt:Date.now()});
 const winInterceptForTurnIn=(g,stamp)=>updateMission('intercept',intercept.get,g,old=>!old||old.acceptedAt!==stamp?null:old.victoryAt?old:{...old,victoryAt:Date.now(),bishopBonus:'turn-in'});
 const qualifications=Object.freeze([
  {id:'wingman',rank:'Wingman',kills:20},
  {id:'ace',rank:'Ace',kills:50},
  {id:'flight-lead',rank:'Flight Lead',kills:100},
  {id:'veteran',rank:'Veteran',kills:150},
  {id:'vanguard',rank:'Vanguard',kills:300},
  {id:'rift-legend',rank:'Rift Legend',kills:600}
 ].map(Object.freeze));
 const careerRankLadder=Object.freeze([
  Object.freeze({id:'mechanic',rank:'Mechanic',kills:0}),
  Object.freeze({id:'cadet',rank:'Cadet',kills:10}),
  ...qualifications
 ]);
 function getCareerRank(){
  const count=window.RiftCredits?.getBuildState?.()?.kills;
  if(!Number.isSafeInteger(count)||count<0)return null;
  let index=0;while(index+1<careerRankLadder.length&&careerRankLadder[index+1].kills<=count)index++;
  const {id,rank}=careerRankLadder[index];
  return {id,rank,index,kills:count,next:careerRankLadder[index+1]??null};
 }
 const qualifiers=new Map();
 for(const [i,spec] of qualifications.entries()){
  const previous=qualifications[i-1]?.id;
  qualifiers.set(spec.id,mission(spec.id,()=>!!getStarter()&&
   (!previous||!!qualifiers.get(previous).get()?.lodgedAt)&&savedKillsMeet(spec.kills)));
 }
 const getQualification=id=>qualifiers.get(id)?.get()??null;
 const qualificationEligible=id=>qualifiers.get(id)?.eligible()??false;
 const acceptQualification=(id,expected)=>qualifiers.get(id)?.accept(expected)??null;
 const winQualification=(id,expected,acceptedAt)=>qualifiers.get(id)?.win(expected,acceptedAt)??null;
 const lodgeQualification=(id,expected,acceptedAt)=>qualifiers.get(id)?.lodge(expected,acceptedAt)??null;
 function getNewBriefings(){
  if(!getStarter())return [{id:'starter',title:story?.starter?.title??'Earn Your Rift-3'}];
  const fresh=[];
  if(!intercept.get())fresh.push({id:'intercept',title:story?.intercept?.title??'Repillian Intercept'});
  if(!supplyGet())fresh.push({id:'supply',title:story?.supply?.title??'Supply Run'});
  for(const {id,rank} of qualifications){
   if(!getQualification(id)&&qualificationEligible(id))fresh.push({id,title:(story?.qualification?.title??'{rank} Qualification').replace('{rank}',rank)});
  }
  return fresh;
 }
 // Stable keys are shared by the Storyboard and future NPC dialogue.
 const storyIds=Object.freeze(['starter','rendezvous','intercept','supply']);
 const condition=(id,done)=>({id,done:!!done});
 function storyMission(id){
  if(!storyIds.includes(id))return null;
  const starter=getStarter(),rec=id==='starter'?starter:id==='rendezvous'?window.RiftRendezvous?.get?.():id==='intercept'?intercept.get():supplyGet();
  const known=!!starter||id==='starter'||id==='rendezvous';
  const started=id==='starter'?(starterSummoned()||starterBriefed()||!!starter):!!rec?.acceptedAt;
  const completed=id==='starter'||id==='rendezvous'?!!rec?.completedAt:!!rec?.lodgedAt;
  const failure=!completed&&!rec?.victoryAt&&rec?.attempt?.state==='failed';
  const status=completed?'finished':failure?'failed':started?'ongoing':'not-yet';
  const conditions=id==='starter'?[condition('summoned',starter||starterSummoned()),condition('briefed',starter||starterBriefed()),condition('commissioned',starter)]:
   id==='rendezvous'?[condition('accepted',rec),condition('met-leena',rec?.met?.aya),condition('met-tomas',rec?.met?.ellis)]:
   id==='intercept'?[condition('accepted',rec),condition('scouts-cleared',rec?.victoryAt),condition('reported',rec?.lodgedAt)]:
   [condition('accepted',rec),condition('course-plotted',rec?.queuedAt),condition('pegasus-arrived',rec?.voyage&&rec.voyage.arrivesAt<=Date.now()||rec?.cargoAt),condition('equipped',rec?.equippedAt),condition('cargo-loaded',rec?.cargoAt),condition('delivered',rec?.victoryAt),condition('reported',rec?.lodgedAt)];
  const inProgress=conditions.find(item=>!item.done);
  return {id,status,available:known,conditions:conditions.map(item=>({id:item.id,status:item.done?'finished':item===inProgress&&started?(failure?'failed':'ongoing'):'not-yet'}))};
 }
 function recordStoryAttempt(id,expected,acceptedAt,state){
  const getter=id==='intercept'?intercept.get:id==='supply'?supplyGet:null;
  if(!getter||!['ongoing','failed'].includes(state))return null;
  return updateMission(id,getter,expected,old=>!old||old.acceptedAt!==acceptedAt||old.victoryAt?null:
   old.attempt?.state===state?old:{...old,attempt:{state,at:Date.now()}});
 }
 const assistKey='rift-runner.pilot-combat-assists.v1';
 function getCombatAssists(){
  try{
   const g=generation();if(g===undefined)return null;
   const saved=JSON.parse(window.localStorage.getItem(assistKey));
   return saved?.version===1&&saved.generation===g&&Number.isSafeInteger(saved.total)&&saved.total>=0?saved.total:0;
  }catch{return null;}
 }
 function recordEnemyAssist(expected){
  try{
   const g=generation();if(g===undefined||expected!==undefined&&expected!==g)return false;
   const storage=window.localStorage,before=storage.getItem(assistKey),count=getCombatAssists();
   if(count===null||count>=Number.MAX_SAFE_INTEGER||storage.getItem(assistKey)!==before||g!==generation())return false;
   const next=JSON.stringify({version:1,generation:g,total:count+1});
   storage.setItem(assistKey,next);
   return storage.getItem(assistKey)===next&&generation()===g;
  }catch{return false;}
 }
 const wingman=qualifiers.get('wingman'),ace=qualifiers.get('ace');
 window.RiftMissions=Object.freeze({generation,storyIds,storyMission,recordStoryAttempt,getCombatAssists,recordEnemyAssist,getStarter,lodgeStarter,starterObjective,starterBriefed,starterSummoned,markStarterBriefing,intercomCharacter,intercomEvent,triggerIntercomEvent,followIntercomEvent,getSquadronFormation,setSquadronFormation,getSquadronTestLayout,setSquadronTestLayout,
  getIntercept:intercept.get,acceptIntercept:intercept.accept,winIntercept:winInterceptForTurnIn,lodgeIntercept:intercept.lodge,
  getSupply:supplyGet,supplyVessel,claimSupplyWaitCall,supplyManifest,getSupplyDelivery,acceptSupply:supplyAccept,plotSupply:supplyPlot,canReplotSerein,replotSupplySerein,ensureSupplyVoyage:supplyEnsureVoyage,supplyEta,equipSupply:supplyEquip,loadSupply:supplyLoad,startSupplyUnload:supplyStartUnload,supplyUnloadMs,deliverSupply:supplyDeliver,lodgeSupply:supplyLodge,
  careerRankLadder,getCareerRank,qualifications,getQualification,getNewBriefings,qualificationEligible,acceptQualification,winQualification,lodgeQualification,
  getWingman:wingman.get,wingmanEligible:wingman.eligible,acceptWingman:wingman.accept,winWingman:wingman.win,lodgeWingman:wingman.lodge,
  getAce:ace.get,aceEligible:ace.eligible,acceptAce:ace.accept,winAce:ace.win,lodgeAce:ace.lodge
 });
})();
