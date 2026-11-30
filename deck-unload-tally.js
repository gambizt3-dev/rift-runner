'use strict';(()=>{
 const vessel='rift-carrier';
 let attempt;
 function finishPendingUnload(){
  if(document.hidden||window.RiftVessel?.id!==vessel)return;
  const mission=window.RiftMissions,current=mission?.getSupply?.(),generation=mission?.generation?.();
  const duration=mission?.supplyUnloadMs,now=Date.now();
  // Deck Map shows no stock overlay. Keep a previously started unload moving.
  if(generation===undefined||mission?.supplyVessel?.(current)!==vessel||!current?.cargoAt||!current.unloadStartedAt||
     current.victoryAt||!Number.isFinite(duration)||duration<=0||now-current.unloadStartedAt<duration)return;
  if(attempt?.stamp===current.acceptedAt&&attempt.generation===generation&&now<attempt.retryAt)return;
  attempt={stamp:current.acceptedAt,generation,retryAt:now+2000};
  mission.deliverSupply?.(generation,now);
 }
 window.addEventListener('pageshow',finishPendingUnload);
 window.addEventListener('storage',finishPendingUnload);
 document.addEventListener('visibilitychange',finishPendingUnload);
 window.setInterval(finishPendingUnload,500);finishPendingUnload();
})();
