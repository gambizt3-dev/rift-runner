'use strict';
(()=>{
 const scene=document.getElementById('bridge-scene');
 if(!scene||window.RiftVessel?.id==='bifrost')return;
 const speech=[...document.querySelectorAll('#captain-voice,#wing-briefing-voice,#bishop-completion-voice')];
 const soundKey='rift-runner.sound.v1';
 let ctx,bus,buffer,loading,loop,parked=false,resuming=false;
 const allowed=()=>{try{return localStorage.getItem(soundKey)!=='off';}catch{return true;}};
 const canPlay=()=>!parked&&!document.hidden&&allowed();
 function mix(){
  if(!ctx||!bus)return;
  const speaking=speech.some(a=>!a.paused&&!a.ended);
  bus.gain.setTargetAtTime(speaking ? 1.35 : 2.4,ctx.currentTime,speaking ? .09 : .22);
 }
 function stop(){
  if(!loop)return;
  const node=loop;loop=null;node.stop();node.disconnect();
 }
 function start(){
  if(!canPlay()||ctx?.state!=='running'||!buffer||loop)return;
  loop=ctx.createBufferSource();
  loop.buffer=buffer;loop.loop=true;loop.connect(bus);
  mix();loop.start();
 }
 function sync(gesture=false){
  if(!canPlay()){stop();return;}
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
   if(!ctx){ctx=new Audio();bus=ctx.createGain();bus.gain.value=0;bus.connect(ctx.destination);ctx.addEventListener('statechange',start);}
   if(!buffer&&!loading){
    loading=fetch('./pegasus-bridge-console.mp3?v=2').then(r=>{
     if(!r.ok)throw Error('Bridge sound unavailable');return r.arrayBuffer();
    }).then(a=>ctx.decodeAudioData(a)).then(b=>{buffer=b;start();}).catch(()=>{}).finally(()=>{loading=null;});
   }
   if(ctx.state!=='running'&&(!resuming||gesture)){
    resuming=true;ctx.resume().then(start,()=>{}).finally(()=>{resuming=false;});
   }
   start();
  }catch{}
 }
 for(const audio of speech)for(const ev of ['play','playing','pause','ended','emptied','error'])audio.addEventListener(ev,mix);
 for(const ev of ['pointerup','click','keydown'])document.addEventListener(ev,e=>{if(e.isTrusted)sync(true);},{passive:true,capture:true});
 document.addEventListener('visibilitychange',()=>sync());
 window.addEventListener('storage',e=>{if(!e.key||e.key===soundKey)sync();});
 window.addEventListener('pagehide',()=>{parked=true;stop();});
 window.addEventListener('pageshow',()=>{parked=false;sync();});
 sync();
})();
