'use strict';
(()=>{
 function resolve({vessel,identified,starter,parked,supply,intercept}){
  if(!identified||!['rift-carrier','bifrost'].includes(vessel))return null;
  const ship=vessel==='bifrost'?'Bifrost':'Pegasus', admiral=vessel==='bifrost'?'Adaline':'Bishop';
  const bridge=order=>'./carrier-bridge.html?vessel='+vessel+(order?'&order='+order:'');
  const hangar=(id=vessel,order)=>'./index.html?hangar=carrier&vessel='+id+(order?'&order='+order:'');
  const go=(label,href)=>({label,href});
  const awaiting=order=>order?.acceptedAt&&!order.lodgedAt;
  if(starter!=='complete'){
   const other=['rift-carrier','bifrost'].includes(parked)?parked:vessel,otherName=other==='bifrost'?'Bifrost':'Pegasus';
   if(starter==='awaitCall'&&vessel==='rift-carrier')return go('Await Bishop’s call',null);
   if(['awaitCall','meet','fallback'].includes(starter))return go('Meet Admiral '+admiral,bridge('starter'));
   if(starter==='turnIn')return go('Report to Admiral '+admiral,bridge('starter'));
   if(['claim','repair','repairing','fit','shop'].includes(starter)&&other!==vessel)return go('Go to '+otherName+' Hangar',hangar(other));
   if(starter==='shop')return go('Get fighter parts from the Shop','./carrier-shop.html?vessel='+vessel);
   if(starter==='claim')return go('Claim your fighter in the Hangar',hangar());
   if(starter==='repair')return go('Start repairs in the Hangar',hangar());
   if(starter==='repairing')return go('Check repairs in the Hangar',hangar());
   if(starter==='fit')return go('Fit your fighter in the Hangar',hangar());
   return null;
  }
  if(awaiting(intercept)&&intercept.victoryAt)return go('Turn in Repillian Intercept',bridge('intercept'));
  if(awaiting(supply)&&supply.victoryAt)return go('Turn in Supply Run',bridge('supply'));
  const turn=(awaiting(intercept)?intercept.acceptedAt:0)>=(awaiting(supply)?supply.acceptedAt:0)?'intercept':'supply';
  if(turn==='intercept'&&awaiting(intercept))return go('Stage Repillian Intercept in the Hangar',hangar(vessel,'intercept'));
  if(turn==='supply'&&awaiting(supply)){
   const assigned=supply.vessel==='bifrost'?'bifrost':'rift-carrier',name=assigned==='bifrost'?'Bifrost':'Pegasus';
   return go(assigned!==vessel?'Continue Supply Run from '+name:supply.queuedAt?'Check the Supply Run route':'Plot the Supply Run route','./galaxy-map.html?vessel='+assigned+'&mission=supply');
  }
  return !supply?.lodgedAt||!intercept?.lodgedAt?go('View mission briefings',bridge()):null;
 }
 if(typeof module!=='undefined'){module.exports=resolve;return;}
 const link=document.getElementById('deck-next-step'),label=link?.querySelector('strong');
 if(!link||!label)return;
 const refresh=()=>{
  const m=window.RiftMissions,vessel=window.RiftVessel?.id;
  const next=m&&resolve({vessel,identified:m.intercomCharacter?.(),starter:m.starterObjective?.()?.id,parked:window.RiftFighterParking?.get?.('rift-fighter'),supply:m.getSupply?.(),intercept:m.getIntercept?.()});
  link.hidden=!next?.href;
  if(!next?.href)return;
  if(label.textContent!==next.label)label.textContent=next.label;
  if(link.getAttribute('href')!==next.href)link.setAttribute('href',next.href);
 };
 for(const event of ['pageshow','focus','storage','rift:walletchange','rift:intercomevent'])window.addEventListener(event,refresh);
 document.addEventListener('visibilitychange',refresh);
 const id=window.setInterval(()=>{if(!document.hidden)refresh();},500);
 window.addEventListener('pagehide',e=>{if(!e.persisted)window.clearInterval(id);});
 link.addEventListener('click',()=>{
  const call=window.RiftStoryBook?.chapters?.starter?.call,m=window.RiftMissions;
  if(call?.vessel===window.RiftVessel?.id&&m?.starterObjective?.()?.id==='meet')m.followIntercomEvent?.(call.eventId,m.intercomCharacter?.());
 });
 refresh();
})();
