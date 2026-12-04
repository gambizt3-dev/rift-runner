'use strict';
(()=>{
const $=id=>document.getElementById(id);
const data=window.RiftAudioArchive, floor=$('floor'), sprite=$('walker'), panel=$('samples'), audio=$('preview'), list=$('clips'), search=$('search'), now=$('now');
const stations=[...floor.querySelectorAll('[data-station]')].map(b=>({b,id:b.dataset.station,x:parseFloat(b.style.getPropertyValue('--x'))+0,y:parseFloat(b.style.getPropertyValue('--y'))+13}));
const reduce=matchMedia('(prefers-reduced-motion: reduce)'),keys=new Set(),vectors={ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0],ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1]};
let x=50,y=84,target=null,station=null,selected=null,pose=2,stride=0,previous=null,returnFocus=null;
const distance=(a,b)=>Math.hypot((a-x)*floor.clientWidth/100,(b-y)*floor.clientHeight/100);
const near=()=>stations.find(s=>distance(s.x,s.y)<=Math.max(32,floor.clientWidth*.05));
function showStation(s,trigger=floor){
 if(!s||panel.open)return;
 target=null;keys.clear();station=s.id;selected=null;returnFocus=trigger;
 $('station-name').textContent=s.b.querySelector('span').textContent;
 const note=$('collection-note');
 note.hidden=station!=='arcade';
 note.textContent=note.hidden?'':data.some(c=>c.collection==='arcade'&&c.category==='voices')?
  'Arcade voice acting, music and sound effects.':'Arcade voice acting hasn’t been added yet. Music and sound effects are available below.';
 now.textContent='Choose a recording to sample.';search.value='';
 render();panel.showModal();$('close').focus();
}
for(const s of stations)s.b.addEventListener('click',()=>{
 if(reduce.matches||distance(s.x,s.y)<6){x=s.x;y=s.y;showStation(s);}
 else{target={x:s.x,y:s.y,station:s};floor.focus({preventScroll:true});}
});
const arcadeTab=$('arcade-tab');
arcadeTab.addEventListener('click',()=>showStation(stations.find(s=>s.id==='arcade'),arcadeTab));
floor.addEventListener('click',e=>{
 if(e.target.closest('button')||panel.open)return;
 const r=floor.getBoundingClientRect();
 target={x:Math.max(9,Math.min(91,(e.clientX-r.left)/r.width*100)),y:Math.max(11,Math.min(93,(e.clientY-r.top)/r.height*100))};
 if(reduce.matches){({x,y}=target);target=null;}
 floor.focus({preventScroll:true});
});
floor.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||panel.open)return;
 if(e.key==='e'||e.key==='E'||e.key==='Enter'&&e.target===floor){e.preventDefault();showStation(near());return;}
 const key=e.key.length===1?e.key.toLowerCase():e.key;
 if(Object.hasOwn(vectors,key)){e.preventDefault();keys.add(key);target=null;}
});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());
function tick(t){
 const dt=previous===null?0:Math.min(.07,(t-previous)/1000);previous=t;
 let vx=0,vy=0;
 if(!panel.open){
  if(target){
   const w=floor.clientWidth/100,h=floor.clientHeight/100,d=distance(target.x,target.y);
   if(d<=Math.max(1,dt*185)){const end=target;target=null;x=end.x;y=end.y;if(end.station)showStation(end.station);}
   else{vx=(target.x-x)*w/d;vy=(target.y-y)*h/d;}
  }else for(const k of keys){vx+=vectors[k][0];vy+=vectors[k][1];}
 }
 if(vx||vy){
  const len=Math.hypot(vx,vy);pose=Math.abs(vx)>Math.abs(vy)?vx<0?1:2:vy<0?3:0;
  x=Math.max(9,Math.min(91,x+vx/len*dt*185*100/floor.clientWidth));y=Math.max(11,Math.min(93,y+vy/len*dt*185*100/floor.clientHeight));stride+=dt*185;
 }
 sprite.style.left=x.toFixed(2)+'%';sprite.style.top=y.toFixed(2)+'%';
 sprite.style.backgroundPosition=(-36*((vx||vy)&&!reduce.matches?[0,1,0,2][Math.floor(stride/14)%4]:0))+'px '+(-52*pose)+'px';
 const close=near();for(const s of stations)s.b.toggleAttribute('data-near',close===s);
 requestAnimationFrame(tick);
}
function choose(clip,button){
 for(const b of list.querySelectorAll('button[aria-pressed="true"]'))b.setAttribute('aria-pressed','false');
 button.setAttribute('aria-pressed','true');selected=clip;
 audio.pause();audio.src='./'+clip.file.split('/').map(encodeURIComponent).join('/');
 now.textContent=clip.title;
 const pending=audio.play();if(pending)pending.catch(()=>{if(selected===clip&&audio.paused&&!audio.error)now.textContent=clip.title+' · Use the player to start.';});
}
function render(){
 const q=search.value.toLowerCase().trim();
 const found=data.filter(c=>(station==='arcade'?c.collection==='arcade':c.category===station)
  &&[c.id,c.title,c.file,c.note].some(s=>s?.toLowerCase().includes(q)));
 if(station==='arcade')found.sort((a,b)=>Number(b.category==='voices')-Number(a.category==='voices'));
 list.replaceChildren();$('results').textContent=found.length?found.length+' recording'+(found.length===1?'':'s'):'No recordings match.';
 for(const clip of found){
  const li=document.createElement('li'),button=document.createElement('button'),icon=document.createElement('span'),copy=document.createElement('span'),title=document.createElement('strong'),file=document.createElement('small');
  button.type='button';button.setAttribute('aria-pressed',String(clip===selected));icon.textContent='▷';icon.setAttribute('aria-hidden','true');
  title.textContent=clip.title;li.dataset.assetId=clip.id;
  const type={voices:'Voice acting',music:'Music',effects:'Sound effect',ambience:'Ambience'}[clip.category];
  file.textContent=clip.id+' · '+(station==='arcade'?type+' · ':'')+clip.file+(clip.note?' · '+clip.note:'');
  copy.append(title,file);button.append(icon,copy);li.append(button);list.append(li);button.addEventListener('click',()=>choose(clip,button));
 }
}
audio.addEventListener('error',()=>{if(selected)now.textContent=selected.title+' · Recording could not load.';});
search.addEventListener('input',render);$('close').addEventListener('click',()=>panel.close());
panel.addEventListener('close',()=>{selected=null;audio.pause();audio.removeAttribute('src');audio.load();(returnFocus??floor).focus({preventScroll:true});returnFocus=null;});
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();audio.pause();}});
requestAnimationFrame(tick);
})();
