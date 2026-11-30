'use strict';(()=>{
 const panel=document.getElementById('deck-unload-tally');
 if(!panel)return;
 const state=document.getElementById('deck-unload-status'),progress=document.getElementById('deck-unload-progress');
 const rows=[...panel.querySelectorAll('[data-resource]')].map(row=>({key:row.dataset.resource,total:row.querySelector('strong'),delta:row.querySelector('small')}));
 const valid=n=>Number.isSafeInteger(n)&&n>=0,format=new Intl.NumberFormat('en-US');
 const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text;};
 const vessel='rift-carrier';
 let display;
 function refresh(){
  if(document.hidden)return;
  const mission=window.RiftMissions,current=mission?.getSupply?.(),generation=mission?.generation?.();
  const duration=mission?.supplyUnloadMs;
  if(window.RiftVessel?.id!==vessel||mission?.supplyVessel?.(current)!==vessel||generation===undefined||
     !current?.cargoAt||!current.unloadStartedAt||!Number.isFinite(duration)||duration<=0){
   panel.hidden=true;display=undefined;return;
  }
  const now=Date.now();
  if(display?.stamp!==current.acceptedAt||display?.generation!==generation){
   const job=display={stamp:current.acceptedAt,generation,stock:null,retryAt:0};
   const endpoint=(window.location.hostname==='rift-runner.boundlessghost16.chatgpt.site'?'https://rift-runner.gambizt3.workers.dev':'')+'/api/multicrew/vessels/'+vessel+'/stats';
   fetch(endpoint,{credentials:'omit',cache:'no-store',redirect:'error'}).then(r=>r.ok?r.json():null).then(result=>{
    if(display===job&&result?.version===1&&result.vesselId===vessel){job.stock=result.capitalResources;refresh();}
   }).catch(()=>{});
  }
  const elapsed=Math.max(0,now-current.unloadStartedAt);
  let done=!!current.victoryAt;
  // Finish only an already-started unload, using the same generation-guarded mission update as the Hangar.
  if(!done&&elapsed>=duration&&now>=display.retryAt){
   display.retryAt=now+2000;done=!!mission.deliverSupply?.(generation,now)?.victoryAt;
  }
  const delivery=done?mission.getSupplyDelivery?.():null;
  const seconds=Math.ceil(Math.max(0,duration-elapsed)/1000);
  const clock=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  setText(state,done?'Cargo transferred':elapsed>=duration?'Saving cargo…':'Unloading · '+clock);
  progress.hidden=done;
  progress.max=duration/1000;progress.value=Math.min(elapsed,duration)/1000;
  for(const {key,total,delta} of rows){
   const base=display.stock?.[key],gain=valid(delivery?.[key])?delivery[key]:0;
   setText(total,valid(base)?format.format(base+gain):'—');
   setText(delta,'+'+format.format(gain));
  }
  panel.hidden=false;
 }
 window.addEventListener('pageshow',refresh);window.addEventListener('storage',refresh);
 document.addEventListener('visibilitychange',refresh);
 window.setInterval(refresh,500);refresh();
})();
