// Session-only cargo recovery. Flight and the HUD remain owned by the game.
(function(root,factory){
 'use strict';
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;else root.RiftCargoRecovery=api;
})(typeof globalThis==='object'?globalThis:this,()=>{
 'use strict';
 const POD_COUNT=3,TIME_LIMIT=120,CAPTURE_SPEED=85,HANDOFF_SPEED=75,CAPTURE_TIME=.65,HANDOFF_TIME=.85;
 const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
 const getRange=(x,y,point)=>Math.hypot(x-point.x,y-point.y);
 function make(bounds,launch){
  const {left,right,top,bottom}=bounds;
  const at=(x,y)=>({x:left+(right-left)*x,y:top+(bottom-top)*y});
  const beacon={x:launch.x,y:launch.y,r:68};
  const pods=[[.27,.55,1],[.74,.39,2],[.44,.19,3]].map(([x,y,id])=>{
   const a=at(x,y);
   return {id,originX:a.x,originY:a.y,x:a.x,y:a.y,vx:0,vy:0,r:54,secured:false};
  });
  return {phase:'recover',elapsed:0,hold:0,activeId:null,count:0,beacon,pods,notice:'Approach a pod slowly and hold position to secure it.'};
 }
 function nearest(s,x,y){
  return s.pods.reduce((best,pod)=>pod.secured||best&&getRange(x,y,best)<=getRange(x,y,pod)?best:pod,null);
 }
 function update(s,dt,ship){
  if(!s||!['recover','return'].includes(s.phase)||!Number.isFinite(dt)||dt<=0||!ship)return null;
  const step=Math.min(.07,dt);
  s.elapsed=Math.min(TIME_LIMIT,s.elapsed+step);
  if(ship.hp<=0){s.phase='failed';s.notice='Your fighter was disabled.';return 'failed';}
  if(s.elapsed>=TIME_LIMIT-1e-7){s.phase='failed';s.notice='The cargo beacon signal expired.';return 'failed';}
  for(const pod of s.pods)if(!pod.secured){
   // Smooth bounded drift; no random teleporting or drifting out of the field.
   const ax=.28+pod.id*.035,ay=.38+pod.id*.03,px=s.elapsed*ax,py=s.elapsed*ay;
   pod.x=pod.originX+23*Math.sin(px);pod.y=pod.originY+17*Math.sin(py);
   pod.vx=23*ax*Math.cos(px);pod.vy=17*ay*Math.cos(py);
  }
  const returning=s.phase==='return', point=returning?s.beacon:nearest(s,ship.x,ship.y);
  if(!point)return null;
  const targetId=returning?'beacon':point.id;
  const near=getRange(ship.x,ship.y,point)<=point.r;
  const limit=returning?HANDOFF_SPEED:CAPTURE_SPEED;
  const speed=Math.hypot(ship.vx-(point.vx??0),ship.vy-(point.vy??0));
  if(targetId!==s.activeId||!near||speed>limit)s.hold=0;
  s.activeId=targetId;
  if(!near){s.notice=returning?'Fly back to the hand-off beacon.':'Follow a cargo marker.';return null;}
  if(speed>limit){s.notice=returning?'Slow down inside the beacon.':'Slow down inside the pickup ring.';return null;}
  const goal=returning?HANDOFF_TIME:CAPTURE_TIME;
  s.hold+=step;
  s.notice=(returning?'Transferring cargo… ':'Securing cargo… ')+Math.min(100,Math.floor(s.hold/goal*100))+'%';
  if(s.hold+1e-9<goal)return null;
  s.hold=0;s.activeId=null;
  if(returning){s.phase='complete';s.notice='All cargo delivered.';return 'complete';}
  point.secured=true;s.count+=1;
  if(s.count===POD_COUNT){s.phase='return';s.notice='All pods aboard. Return to the hand-off beacon.';}
  else s.notice='Pod secured. Continue to the next cargo marker.';
  return 'secured';
 }
 const secondsLeft=s=>Math.max(0,Math.ceil(TIME_LIMIT-s.elapsed));
 function hud(s){
  const title={return:'Return to hand-off beacon',recover:'Recover drifting cargo',complete:'Cargo delivered',failed:'Recovery failed'}[s.phase];
  const finished=s.phase==='complete'||s.phase==='failed';
  const status=s.count+'/'+POD_COUNT+' aboard · '+(finished?s.notice+' No career progress saved.':secondsLeft(s)+'s · '+s.notice);
  return {title,status,finished};
 }
 function paint(ctx,s,camera,ship){
  if(!s||!ship||!['recover','return'].includes(s.phase))return;
  const returning=s.phase==='return', target=returning?s.beacon:nearest(s,ship.x,ship.y);
  const color=returning?'#8ee9ba':'#f7ca75', label=returning?'HAND-OFF':'CARGO';
  const safe={l:camera.x+24,r:camera.x+camera.w-24,t:camera.y+42,b:camera.y+camera.h-28};
  const spots=returning?[s.beacon]:s.pods.filter(p=>!p.secured);
  ctx.save();
  for(const p of spots){
   if(p.x<safe.l||p.x>safe.r||p.y<safe.t||p.y>safe.b)continue;
   ctx.fillStyle=returning?'#2e5e4c33':'#81522940';ctx.strokeStyle=color;ctx.lineWidth=p===target?3:1.6;ctx.setLineDash([8,5]);
   ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([]);
   ctx.fillStyle=color;ctx.textAlign='center';ctx.font='700 12px system-ui';ctx.fillText(returning?label:label+' '+p.id,p.x,p.y-p.r-7);
   ctx.beginPath();ctx.moveTo(p.x,p.y-13);ctx.lineTo(p.x+13,p.y);ctx.lineTo(p.x,p.y+13);ctx.lineTo(p.x-13,p.y);ctx.closePath();ctx.stroke();
   ctx.fillStyle='#141e28';ctx.fillRect(p.x-5,p.y-5,10,10);ctx.strokeRect(p.x-5,p.y-5,10,10);
   if(p===target&&s.hold>0){
    ctx.beginPath();ctx.arc(p.x,p.y,p.r+5,-Math.PI/2,-Math.PI/2+2*Math.PI*clamp(s.hold/(returning?HANDOFF_TIME:CAPTURE_TIME),0,1));ctx.stroke();
   }
  }
  if(target&&(target.x<safe.l||target.x>safe.r||target.y<safe.t||target.y>safe.b)){
   const x=clamp(target.x,safe.l+10,safe.r-10),y=clamp(target.y,safe.t+10,safe.b-10),a=Math.atan2(target.y-y,target.x-x);
   ctx.fillStyle='#121e27f0';ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();ctx.stroke();
   ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(-5,-6);ctx.lineTo(-5,6);ctx.closePath();ctx.fill();ctx.restore();
   ctx.fillStyle=color;ctx.textAlign='center';ctx.font='700 12px system-ui';ctx.fillText(Math.round(getRange(ship.x,ship.y,target))+' m',x,y+31);
  }
  ctx.restore();
 }
 return Object.freeze({make,update,hud,paint,TIME_LIMIT,POD_COUNT});
});
