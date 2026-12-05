(() => {
 'use strict';
 const repairSeconds=240, breakSeconds=8, deadline=Number.MAX_SAFE_INTEGER;
 const hulls=Object.freeze([{key:'rift',name:'Rift-3'},{key:'bison',name:'Bison',id:'stocky-light-fighter'},{key:'swift',name:'Swift',id:'bastion-9'}].map(Object.freeze));
 const tactics=['Patrol intercept','Crossing sweep','Flanking pairs','Perimeter screen','Sector rush'];
 function wave(number){
  const n=Math.max(1,number);
  return {count:Math.min(13,3+Math.floor(n*.76)),hp:Math.min(2.6,1+Math.log2(n)*.19),
   spacing:Math.max(.32,1.15-Math.log2(n)*.10),name:tactics[(n-1)%tactics.length]};
 }
 function create(){
  return {wave:1,cleared:0,until:5,time:0,phase:'break',active:'rift',
   berths:Object.fromEntries(hulls.map(h=>[h.key,0])),docked:false};
 }
 const remaining=(run,key)=>Math.max(0,Math.ceil(run.berths[key]-run.time-1e-7));
 const nextSpare=(run)=>Math.min(...hulls.filter(h=>h.key!==run.active).map(h=>remaining(run,h.key)));
 const clock=(seconds)=>Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
 function dock(run,missingHull){
  if(run.docked||run.phase==='ended'||nextSpare(run)>0||!Number.isFinite(missingHull))return false;
  const seconds=Math.min(1,Math.max(0,missingHull))*repairSeconds;
  run.berths[run.active]=seconds?run.time+seconds:0;
  run.docked=true;return true;
 }
 function launch(run,key){
  if(!run.docked||run.phase==='ended'||!Object.hasOwn(run.berths,key)||remaining(run,key))return false;
  run.berths[key]=0;run.active=key;run.docked=false;return true;
 }
 function tick(run,dt,threats){
  if(run.phase==='ended')return null;
  run.time+=dt;
  if(run.phase==='break'){
   run.until=Math.max(0,run.until-dt);
   if(run.until<=1e-7){run.phase='combat';return 'incoming';}
  }else if(threats===0){
   run.cleared=run.wave;run.wave=Math.min(deadline,run.wave+1);
   run.phase='break';run.until=breakSeconds;return 'clear';
  }
  return null;
 }
 const api={hulls,repairSeconds,breakSeconds,wave,create,dock,remaining,nextSpare,clock,launch,tick};
 if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
 window.RiftHoldLine=api;
 const board=document.getElementById('hold-line-board');
 const records=board.querySelector('ol'), status=board.querySelector('[role=status]');
 const form=board.querySelector('form'),submit=form.querySelector('button'),callsign=form.querySelector('input'),result=board.querySelector('output');
 const key='rift-runner.hold-line.v1',url='./api/hold-line';
 let last=null,seq=0;
 function local(){try{return JSON.parse(localStorage.getItem(key))||{};}catch{return {};}}
 function save(score){try{const l=local();l.best=Math.max(l.best||0,score);localStorage.setItem(key,JSON.stringify(l));}catch{}}
 function open(score=null){
  last=score;form.hidden=!(score>0);submit.disabled=false;callsign.value=local().name??'';
  result.textContent=(score===null?'':'This run: wave '+score+' cleared · ')+'Personal best: '+(local().best||0);
  if(!board.open)board.showModal();
  void refresh();
 }
 async function refresh(){
  const request=++seq;records.replaceChildren();status.textContent='Loading leaderboard…';
  try{
   const response=await fetch(url,{cache:'no-store'});
   if(!response.ok)throw Error();
   const {scores}=await response.json();
   if(request!==seq)return;
   for(const row of scores){
    const item=document.createElement('li'),name=document.createElement('span'),wave=document.createElement('strong');
    name.textContent=row.name;wave.textContent='Wave '+row.wave;item.append(name,wave);records.append(item);
   }
   status.textContent=scores.length?'Ranked by highest wave cleared.':'No scores posted yet.';
  }catch{if(request===seq)status.textContent='Leaderboard unavailable. Your best is still saved on this device.';}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(!last||submit.disabled)return;
  submit.disabled=true;const name=callsign.value.trim(), request=++seq;
  try{
   const l=local();l.id??=Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>b.toString(16).padStart(2,'0')).join('');
   l.name=name;localStorage.setItem(key,JSON.stringify(l));
   const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:l.id,name,wave:last})});
   if(request!==seq)return;
   if(!response.ok){const body=await response.json();throw Error(body.error||'Could not post. Try again.');}
   form.hidden=true;await refresh();
  }catch(e){if(request===seq){status.textContent=e.message||'Could not post. Try again.';submit.disabled=false;}}
 });
 board.querySelector('[data-board-close]').addEventListener('click',()=>board.close());
 board.addEventListener('close',()=>{seq++;});
 document.querySelector('[data-hold-line-board]').addEventListener('click',()=>open());
 api.save=save;api.board=open;
})();
