'use strict';
(() => {
 function promotion(previous,current){
  return !!previous&&!!current&&current.index>previous.index&&current.kills>previous.kills;
 }
 function progressCopy(career, format=String){
  if(!career)return '';
  if(!career.next)return 'Highest career rank reached.';
  const remaining=Math.max(0,career.next.kills-career.kills);
  return format(remaining)+' more career '+(remaining===1?'kill':'kills')+' to '+career.next.rank+'.';
 }
 function availableBadge(missions){
  for(const q of missions?.qualifications??[]){
   const status=missions.getQualification(q.id);
   if(status?.lodgedAt)continue;
   if(status?.victoryAt)return q.rank+' badge ready to turn in at the Bridge.';
   if(status)return q.rank+' badge qualification in progress.';
   return missions.qualificationEligible(q.id)?q.rank+' badge qualification available from Bishop.':'';
  }
  return '';
 }
 const api=Object.freeze({promotion,progressCopy,availableBadge});
 if(typeof module!=='undefined'){module.exports=api;return;}
 window.RiftCareerProgress=api;
 const box=document.getElementById('career-promotion'),title=document.getElementById('career-promotion-title'),detail=document.getElementById('career-promotion-detail');
 if(!box||!title||!detail)return;
 const missions=window.RiftMissions;
 let pilot=missions?.generation(),previous=missions?.getCareerRank(),hideTimer=0;
 function reset(){
  clearTimeout(hideTimer);box.hidden=true;title.textContent='';detail.textContent='';
  pilot=missions?.generation();previous=missions?.getCareerRank();
 }
 window.addEventListener('pageshow',reset);
 window.addEventListener('rift:walletchange',()=>{
  const nextPilot=missions?.generation(),current=missions?.getCareerRank();
  const promoted=nextPilot!==undefined&&nextPilot===pilot&&promotion(previous,current);
  if(nextPilot!==pilot){reset();return;}
  previous=current;
  if(!promoted||document.hidden)return;
  const field=document.getElementById('arena-screen');
  if(!field||field.hidden)return;
  title.textContent='Promoted to '+current.rank;
  detail.textContent=availableBadge(missions)||progressCopy(current,n=>n.toLocaleString('en-US'));
  clearTimeout(hideTimer);box.hidden=false;
  hideTimer=setTimeout(()=>{box.hidden=true;title.textContent='';detail.textContent='';},5600);
 });
})();
