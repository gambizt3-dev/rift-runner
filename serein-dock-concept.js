'use strict';
(() => {
const W=1174,H=1339,R=7,STEP=8,SPEED=127,SCENE_ZOOM=1.21,PLATFORM_SCALE=1.10;
const cargoMission=window.parent!==window&&new URLSearchParams(location.search).get('cargo-bay')==='1'&&/^[0-9a-f-]{36}$/.test(location.hash.slice(1));
if(cargoMission)document.body?.setAttribute("data-worker-scene","");
const cargoSignal=(serein,extra={})=>{if(cargoMission)window.parent.postMessage({serein,token:location.hash.slice(1),...extra},location.origin);};
let cargoSceneSuspended=false,awaitingCargoApproval=false;
const canvas=document.querySelector('#deck'),ctx=canvas.getContext('2d'),status=document.querySelector('#status');
const boundary=[[47,427],[94,325],[232,219],[346,172],[405,301],[483,366],[479,552],[443,601],[317,711],[205,809],[171,868],[150,955],[78,1028],[34,1080],[34,938],[42,797],[36,666],[41,528]];
function inside(x,y){if(x>=223&&x<=300&&y>=174&&y<=250)return true;let yes=false;for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){const [a,b]=boundary[i],[c,d]=boundary[j];if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)yes=!yes;}return yes;}
const asset=url=>{const image=new Image();image.src=url;return image;};
// Serein's mission lighting is a render treatment, not a replacement asset.
const cargoPropTones=new WeakMap();
function gradeCargoProp(data){
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const r=data[i],g=data[i+1],b=data[i+2],y=.213*r+.715*g+.072*b;
  const emitter=g>170&&b>178&&g-r>55&&b-r>61&&g>b*.71;
  if(emitter)continue;
  const warmWhite=y>165&&b>145&&r>=g&&g>=b&&r-b>5;
  const ochre=!warmWhite&&r>120&&r-b>34&&g-b>23&&g>r*.48;
  const blue=b>r+23&&b>g+10;
  const keep=ochre?.46:blue?.38:warmWhite?.20:.57;
  const light=ochre?y*.88:warmWhite?y*.91:blue?y*.96:y;
  data[i]=light+(r-y)*keep-(warmWhite?5:0);
  data[i+1]=light+(g-y)*keep+(warmWhite?1:0);
  data[i+2]=light+(b-y)*keep+(warmWhite?7:blue?4:0);
 }
}
function cargoPropImage(image){
 if(!cargoMission||!image)return image;
 if(cargoPropTones.has(image))return cargoPropTones.get(image);
 const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
 if(!w||!h)return image;
 try{
  const plate=document.createElement('canvas');plate.width=w;plate.height=h;
  const tone=plate.getContext('2d',{willReadFrequently:true});if(!tone)return image;
  tone.drawImage(image,0,0);const frame=tone.getImageData(0,0,w,h);
  gradeCargoProp(frame.data);tone.putImageData(frame,0,0);cargoPropTones.set(image,plate);
  return plate;
 }catch{
  // Leave the scene playable if the browser disallows pixel reads.
  cargoPropTones.set(image,image);return image;
 }
}
const floor=asset('./serein-deck-lit-fixtures.webp'),ring=asset('./serein-ring-opening-selected.webp'),walker=asset('./mechanic-training-v3-npc16-walk.webp'),pass=asset('./mechanic-training-v3-npc16-pass-unified.webp'),idle=asset('./npc-storage-pilot-crew-aligned.webp');
let avatarIdx=-1;try{const v=JSON.parse(localStorage.getItem('rift-runner.pilot-profile.v1'));avatarIdx=['aya','ellis','nia'].indexOf(v?.avatar);if(avatarIdx<0)avatarIdx=['npc17','npc18','npc19'].indexOf(v?.npcId);}catch{}
const grip=asset('./serein-mechanic-grip.webp'),frontPush=asset('./serein-mechanic-front-push.webp');
const alt=avatarIdx>=0?asset('./mechanic-training-v3-npc17-19-walk.webp'):null;
const props=window.SereinAssets.props.map(p=>({...p,x:p.home[0],y:p.home[1],image:asset(p.path)}));
let blocks=[],bare=false,selected=null,held=null,approach=null,driving=null,boarding=null,inCockpit=false,cockpitPhase=null,cockpitFace=2,cockpitOpacity=1;
function free(x,y){if(driving)return vehicleFits(x,y,driving.face);return (!held||fitsCargo(held.prop,x,y,held.ox,held.oy))&&inside(x,y)&&inside(x-R,y)&&inside(x+R,y)&&inside(x,y-R)&&inside(x,y+R)&&!blocks.some(([l,t,w,h])=>{const dx=x-Math.max(l,Math.min(x,l+w)),dy=y-Math.max(t,Math.min(y,t+h));return dx*dx+dy*dy<R*R;});}
function clear(x,y,a,b){const n=Math.ceil(Math.hypot(a-x,b-y)/5);for(let i=1;i<=n;i++)if(!free(x+(a-x)*i/n,y+(b-y)*i/n))return false;return true;}
const cols=Math.floor(W/STEP),rows=Math.floor(H/STEP),cellPos=i=>[(i%cols)*STEP+STEP/2,Math.floor(i/cols)*STEP+STEP/2],count=cols*rows;
const walkable=new Uint8Array(count);
function orthogonal(x,y,a,b){
 if(!free(a,b))return null;
 if(x===a||y===b)return clear(x,y,a,b)?[[a,b]]:null;
 for(const [u,v] of Math.abs(a-x)>=Math.abs(b-y)?[[a,y],[x,b]]:[[x,b],[a,y]]){
  if(clear(x,y,u,v)&&clear(u,v,a,b))return [[u,v],[a,b]];
 }
 return null;
}
function nearest(x,y,origin){
 const cx=Math.floor(x/STEP),cy=Math.floor(y/STEP);let best=-1,cost=Infinity;
 for(let j=cy-10;j<=cy+10;j++)for(let k=cx-10;k<=cx+10;k++){
  if(k<0||j<0||k>=cols||j>=rows)continue;
  const id=j*cols+k;if(!walkable[id])continue;
  const [a,b]=cellPos(id),d=(a-x)**2+(b-y)**2;
  if(d<cost&&(!origin||orthogonal(x,y,a,b))){best=id;cost=d;}
 }
 return best;
}
function route(x,y,a,b){
 const direct=orthogonal(x,y,a,b);if(direct)return direct;
 const start=nearest(x,y,true),end=nearest(a,b,false);if(start<0||end<0)return [];
 const prev=new Int32Array(count).fill(-1),q=new Int32Array(count);let head=0,tail=1;prev[start]=start;q[0]=start;
 while(head<tail&&prev[end]<0){const i=q[head++], col=i%cols;for(const j of [col?i-1:-1,col+1<cols?i+1:-1,i-cols,i+cols]){if(j<0||j>=count||!walkable[j]||prev[j]>=0||!clear(...cellPos(i),...cellPos(j)))continue;prev[j]=i;q[tail++]=j;}}
 if(prev[end]<0)return [];
 const raw=[];for(let i=end;i!==start;i=prev[i])raw.push(cellPos(i));raw.reverse();
 const path=[[x,y]];
 const candidates=[...orthogonal(x,y,...cellPos(start)),...raw,...(orthogonal(...cellPos(end),a,b)??[])];
 for(const k of candidates){
  const last=path.at(-1),before=path.at(-2);
  if(last[0]===k[0]&&last[1]===k[1])continue;
  if(before&&((before[0]===last[0]&&last[0]===k[0])||(before[1]===last[1]&&last[1]===k[1])))path[path.length-1]=k;
  else path.push(k);
 }
 return path.slice(1);
}
const motion={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
const direction=keys=>motion[[...keys].at(-1)]??[0,0];
const pilotFacing=(vx,vy)=>vx<0?1:vx>0?2:vy<0?3:0;
// NPC Interaction: route to a clear spot on the NPC’s front side.
const roomSoundKey='rift-runner.sound.v1';
let bootAudio=null,bootBuffers=[],bootVoice=0,lastBootAt=-Infinity,cargoAudioSkipped=false;
function roomSoundOn(){
 if(cargoSceneSuspended||cargoAudioSkipped)return false;
 try{return localStorage.getItem(roomSoundKey)!=='off';}catch{return true;}
}
function makeBootStep(context,variant){
 const rate=context.sampleRate,duration=.105+variant*.006;
 const buffer=context.createBuffer(1,Math.round(rate*duration),rate),wave=buffer.getChannelData(0);
 let seed=0x51ed0c19+variant*0x4e67,bodyNoise=0,clickNoise=0;
 for(let i=0;i<wave.length;i++){
  const t=i/rate,attack=Math.min(1,t*1000);
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const n=(seed/0x80000000)-1;
  bodyNoise+=.046*(n-bodyNoise);
  clickNoise+=.28*(n-clickNoise);
  const weight=.29*Math.sin(2*Math.PI*((98+variant*7)*t-215*t*t))*Math.exp(-t*55);
  const sole=.43*bodyNoise*Math.exp(-t*90)+.24*(clickNoise-bodyNoise)*Math.exp(-t*155);
  const deck=(.092*Math.sin(2*Math.PI*(362+variant*23)*t)+.028*Math.sin(2*Math.PI*(711+variant*19)*t))*Math.exp(-t*48);
  wave[i]=attack*(weight+sole+deck)*Math.min(1,(duration-t)*360);
 }
 return buffer;
}
function unlockBootSteps(e){
 if(!e.isTrusted||document.hidden||!roomSoundOn())return;
 if(cargoMission)try{
  if(localStorage.getItem('rift-runner.iphone-audio.v1')==='on'&&navigator.audioSession)
   navigator.audioSession.type='playback';
 }catch{}
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{
  if(!bootAudio||bootAudio.state==='closed'){bootAudio=new Audio();bootBuffers=[];lastBootAt=-Infinity;}
  if(bootAudio.state!=='running')bootAudio.resume().catch(()=>{});
 }catch{}
}
// A talk click can lose its gesture before the character finishes walking.
async function waitDockSound(context){
 if(!context||context!==bootAudio||!roomSoundOn()||document.hidden)return false;
 if(context.state!=='running'){
  let timer;
  try{await Promise.race([context.resume(),new Promise(resolve=>{timer=setTimeout(resolve,900);})]);}catch{}
  finally{clearTimeout(timer);}
 }
 return context===bootAudio&&context.state==='running'&&roomSoundOn()&&!document.hidden;
}
const dockSoundButton=document.getElementById('dock-sound');
function updateDockSoundButton(){
 if(!dockSoundButton)return;
 let muted=false;try{muted=localStorage.getItem(roomSoundKey)==='off';}catch{}
 dockSoundButton.hidden=!cargoMission||cargoSceneSuspended||muted||Boolean(document.querySelector('dialog.rift-story-wake[open]'))||(!cargoAudioSkipped&&bootAudio?.state==='running');
}
dockSoundButton?.addEventListener('click',e=>{
 if(!e.isTrusted||document.hidden||cargoSceneSuspended)return;
 cargoAudioSkipped=false;unlockBootSteps(e);
 if(workerVoicePending&&talkingToWorker(last))tryWorkerInstruction(last,true);
 updateDockSoundButton();
});
let dockEngine=null;
function startDockEngine(context){
 const span=3,rate=context.sampleRate,frames=Math.floor(span*rate);
 const buffer=context.createBuffer(1,frames,rate),data=buffer.getChannelData(0);
 let seed=0xc1f7d3,low=0,body=0;
 for(let i=0;i<frames+512;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1;
  low+=(noise-low)*.043;body+=(noise-body)*.16;
  if(i<512)continue;
  const j=i-512,t=j/rate,a=2*Math.PI*t;
  const mod=.86+.09*Math.sin(a*2)+.05*Math.cos(a*11/3);
  data[j]=mod*(.36*Math.sin(a*47)+.18*Math.sin(a*71)+.093*Math.sin(a*122)+.047*Math.sin(a*173))+
   (.78*low+.24*(body-low))*Math.min(1,j/260,(frames-1-j)/260);
 }
 const source=context.createBufferSource(),tone=context.createBiquadFilter(),level=context.createGain();
 source.buffer=buffer;source.loop=true;source.playbackRate.value=.75;
 tone.type='lowpass';tone.frequency.value=230;tone.Q.value=.38;level.gain.value=0;
 source.connect(tone);tone.connect(level);level.connect(context.destination);source.start();
 return {context,source,tone,level,lastAt:-Infinity};
}
function dockEngineTargets(t){
 if(!inCockpit||document.hidden||!roomSoundOn())return [0,.75,230];
 if(!launchState)return [.16,.75,235];
 const age=t-launchState.at;
 if(launchState.mode==='hold')return [.125,.80,270];
 if(launchState.mode==='in')return age<(motionPreference.matches?300:6800)?[.215,.93,455]:[.165,.80,275];
 const liftMs=motionPreference.matches?150:900;
 if(age<liftMs)return [.38,1.18,1050];
 const v=Math.max(0,1-(age-liftMs)/5800);
 return [.19+v*.055,.91+v*.095,455+v*115];
}
function syncDockEngine(t,force=false){
 const context=bootAudio;
 if(!context||context.state!=='running')return;
 const [gain,speed,hz]=dockEngineTargets(t);
 if(dockEngine?.context!==context){if(!gain)return;dockEngine=startDockEngine(context);}
 if(!force&&t-dockEngine.lastAt<64)return;
 if(dockEngine.gain===gain&&dockEngine.speed===speed&&dockEngine.hz===hz)return;
 const now=context.currentTime;
 const ramp=(param,to,fade)=>{param.cancelScheduledValues(now);param.setTargetAtTime(to,now,fade);};
 ramp(dockEngine.level.gain,gain,gain===0?.10:.21);ramp(dockEngine.source.playbackRate,speed,.23);ramp(dockEngine.tone.frequency,hz,.19);
 Object.assign(dockEngine,{lastAt:t,gain,speed,hz});
}
document.addEventListener('visibilitychange',()=>syncDockEngine(performance.now(),true));
window.addEventListener('storage',e=>{if(e.key===roomSoundKey)syncDockEngine(performance.now(),true);});
window.addEventListener('pagehide',()=>{if(dockEngine){dockEngine.source.stop();dockEngine=null;}});
let dockMusic=null,dockMusicBuffer=null,dockMusicPending=null,dockMusicRetryAt=0;
const bayClips=new Map(),bayFoley=new Set();
function bayClip(url){
 let promise=bayClips.get(url);
 if(!promise){
  promise=fetch(url).then(r=>{if(!r.ok)throw Error('Bay audio unavailable');return r.arrayBuffer();});
  promise.catch(()=>{if(bayClips.get(url)===promise)bayClips.delete(url);});
  bayClips.set(url,promise);
 }
 return promise;
}
function warmBayAudio(){
 if(!cargoMission)return;
 for(const url of ['./Serein-Dock-Night-Shift.mp3','./rr-sfx-metal-hammer-bass-1.mp3','./rr-sfx-dock-1.mp3'])bayClip(url).catch(()=>{});
}
function stopBayFoley(){
 for(const source of bayFoley){try{source.stop();}catch{}}
 bayFoley.clear();
}
const bayDecoded=new Map();
async function playBayFoley(url,volume,rate){
 const audio=bootAudio;
 if(!cargoMission||!audio||audio.state!=='running'||!roomSoundOn()||document.hidden)return;
 try{
  let buffer=bayDecoded.get(url);
  if(!buffer){buffer=(await audio.decodeAudioData((await bayClip(url)).slice(0)));bayDecoded.set(url,buffer);}
  if(!roomSoundOn()||document.hidden||bootAudio!==audio||audio.state!=='running')return;
  const source=audio.createBufferSource(),level=audio.createGain(),tone=audio.createBiquadFilter();
  source.buffer=buffer;source.playbackRate.value=rate;level.gain.value=volume;tone.type='lowpass';tone.frequency.value=1650;
  source.connect(tone);tone.connect(level);level.connect(audio.destination);bayFoley.add(source);
  source.onended=()=>{bayFoley.delete(source);source.disconnect();tone.disconnect();level.disconnect();};
  source.start();
 }catch{}
}
warmBayAudio();
function syncDockMusic(){
 const audio=bootAudio,enabled=roomSoundOn()&&!document.hidden;
 if(!audio||audio.state!=='running')return;
 if(dockMusic?.audio!==audio){
  if(!enabled)return;
  if(!dockMusicBuffer){
   if(!dockMusicPending&&Date.now()>=dockMusicRetryAt){
    dockMusicPending=bayClip('./Serein-Dock-Night-Shift.mp3').then(bytes=>audio.decodeAudioData(bytes.slice(0))).then(b=>{dockMusicBuffer=b;}).catch(()=>{dockMusicRetryAt=Date.now()+15000;}).finally(()=>{dockMusicPending=null;});
   }
   return;
  }
  const source=audio.createBufferSource(),level=audio.createGain();
  source.buffer=dockMusicBuffer;source.loop=true;source.loopEnd=dockMusicBuffer.duration;level.gain.value=0;
  source.connect(level);level.connect(audio.destination);
  dockMusic={audio,source,level,target:-1};source.start();
 }
 const target=!enabled?0:talkingToWorker(last)?.075:launchState?.mode==='hold'?.14:cargoMission?.27:.235;
 if(target===dockMusic.target)return;
 const now=audio.currentTime;
 dockMusic.level.gain.cancelScheduledValues(now);
 dockMusic.level.gain.setTargetAtTime(target,now,target===0?.10:target<dockMusic.target?.19:.46);
 dockMusic.target=target;
}
let dockAudioReturning=false,dockReturnWake=null;
document.addEventListener('visibilitychange',()=>{
 syncDockMusic();
 if(document.hidden){
  stopBayFoley();
  dockReturnWake?.();dockReturnWake=null;
  if(!cargoMission||!bootAudio||!roomSoundOn())return;
  dockAudioReturning=true;
  if(dockMusic){try{dockMusic.source.stop();}catch{}dockMusic=null;}
  if(dockEngine){try{dockEngine.source.stop();}catch{}dockEngine=null;}
  stopWorkerVoice();stopWorkerTaunt();
  try{bootAudio.close()?.catch(()=>{});}catch{}
  bootAudio=null;
 }else if(dockAudioReturning&&roomSoundOn()){
  dockAudioReturning=false;
  dockReturnWake=window.RiftStoryWake?.({
   title:'Resume loading bay sound',detail:'Continue to restore the dock audio.',
   wake:event=>{dockReturnWake=null;unlockBootSteps(event);canvas.focus({preventScroll:true});},
   skip:()=>{dockReturnWake=null;cargoAudioSkipped=true;canvas.focus({preventScroll:true});}
  });
 }
});
window.addEventListener('storage',e=>{if(e.key===roomSoundKey){syncDockMusic();if(!roomSoundOn())stopBayFoley();}});
window.addEventListener('pagehide',()=>{if(dockMusic){try{dockMusic.source.stop();}catch{}dockMusic=null;}});
function playBootStep(){
 const context=bootAudio;
 if(!context||context.state!=='running'||document.hidden||!roomSoundOn()||context.currentTime-lastBootAt<.14)return;
 try{
  if(!bootBuffers.length)bootBuffers=[0,1,2].map(i=>makeBootStep(context,i));
  const source=context.createBufferSource(),level=context.createGain();
  source.buffer=bootBuffers[bootVoice++%bootBuffers.length];
  level.gain.value=.27;source.connect(level);level.connect(context.destination);
  source.onended=()=>{source.disconnect();level.disconnect();};
  source.start();lastBootAt=context.currentTime;
 }catch{}
}
// The cargo bay owns an iframe audio context; the preceding cockpit tap
// cannot reliably unlock it on iPhone. Start its existing mix in this frame.
if(cargoMission&&roomSoundOn())window.RiftStoryWake?.({
 title:'Serein Dock',detail:'Tap once to start the loading bay’s music and sound.',
 wake:event=>{unlockBootSteps(event);canvas.focus({preventScroll:true});},
 skip:()=>{cargoAudioSkipped=true;canvas.focus({preventScroll:true});}
});
canvas.addEventListener('pointerdown',unlockBootSteps,{passive:true});
canvas.addEventListener('pointerup',unlockBootSteps,{passive:true});
window.addEventListener('keydown',e=>{if(Object.hasOwn(motion,e.key)||Object.hasOwn(motion,e.key.toLowerCase()))unlockBootSteps(e);});
const strideFrame=travel=>[1,0,2,0][Math.floor(travel/17)%4];
const bootContactStart=7,bootContactGap=34;
const crossedBootContact=(before,after)=>Math.floor((after-bootContactStart)/bootContactGap)>Math.floor((before-bootContactStart)/bootContactGap);
const keys=new Set(),hint='Walk into the open bay for supplies · carry cargo behind the freighter';
let x=219,y=628,path=[],last=0,walked=0,facing=2,idleAt=null,diagonal=1,ready=false;
const view={w:1,h:1,s:1,drawScale:1,ox:0,oy:0,dpr:1,tilt:0};
function projectDockPoint(x,y){
 const cx=view.w*.5,cy=view.h*.55,dx=view.ox+x*view.drawScale-cx,dy=view.oy+y*view.drawScale-cy,c=Math.cos(view.tilt),s=Math.sin(view.tilt);
 return [cx+dx*c-dy*s,cy+dx*s+dy*c];
}
function unprojectDockPoint(x,y){
 const cx=view.w*.5,cy=view.h*.55,dx=x-cx,dy=y-cy,c=Math.cos(view.tilt),s=Math.sin(view.tilt);
 return [(cx+dx*c+dy*s-view.ox)/view.drawScale,(cy-dx*s+dy*c-view.oy)/view.drawScale];
}
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const feet=o=>o.y+o.feet[1]-o.rect[1], propScale=p=>p.id==='freighter'?(p.scale??1):1/PLATFORM_SCALE;
const artRect=(p,dx=0,dy=0)=>{const k=propScale(p);return [p.x+(p.feet[0]-p.rect[0])*(1-k)+dx,p.y+(p.feet[1]-p.rect[1])*(1-k)+dy,p.rect[2]*k,p.rect[3]*k];};
const box=(p,dx=0,dy=0)=>{const [x,y]=artRect(p,dx,dy),k=propScale(p);return [x+p.hit[0]*k,y+(p.rect[3]-p.hit[3]-p.hit[1])*k,p.hit[2]*k,p.hit[3]*k];};
const hitsArt=(p,x,y)=>{const [l,t,w,h]=artRect(p);return x>=l&&x<l+w&&y>=t&&y<t+h;};
function refresh(){blocks=bare?[]:props.filter(p=>p!==held?.prop&&(!driving||p!==forklift&&p!==driving.load)).map(p=>box(p));for(let i=0;i<count;i++)walkable[i]=Number(free(...cellPos(i)));path=[];}
const covers=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];
const drop=document.querySelector('#drop'),loadHeld=document.querySelector('#load-held');
function fitsCargo(p,a,b,ox,oy){const next=box(p,a+ox-p.x,b+oy-p.y),[l,t,w,h]=next;
 return [[l,t],[l+w,t],[l,t+h],[l+w,t+h]].every(([i,j])=>inside(i,j))&&!props.some(q=>q!==p&&covers(box(q),next));
}
function cargoApproach(ax,ay,p){const [,t,,h]=box(p),b=t+h*.5,bootClearance=14/PLATFORM_SCALE,[l,top,w,artH]=artRect(p),cx=l+w*.5;
 const pushFeet=Math.min(t-R-2,top+Math.min(36/PLATFORM_SCALE,artH*.72)),fromBehind=ay<t-1&&Math.abs(ax-cx)<w*.65;
 return [[l-bootClearance,b,2],[l+w+bootClearance,b,1],[cx,pushFeet,0]].map(([a,b,face])=>({a,b,face,route:free(a,b)?route(ax,ay,a,b):[]})).filter(o=>Math.hypot(ax-o.a,ay-o.b)<1||o.route.at(-1)?.[0]===o.a&&o.route.at(-1)?.[1]===o.b).sort((a,b)=>{if(fromBehind&&(a.face===0)!==(b.face===0))return a.face===0?-1:1;const cost=o=>o.route.reduce((d,q,i)=>{const z=o.route[i-1]??[ax,ay];return d+Math.hypot(q[0]-z[0],q[1]-z[1]);},0);return cost(a)-cost(b);})[0];
}
function releaseCargo(){held=null;approach=null;selected=null;drop.hidden=true;if(loadHeld)loadHeld.hidden=true;delete canvas.dataset.grabbed;delete canvas.dataset.gripFace;refresh();status.textContent=hint;}
function finishGrip(){if(!approach||Math.hypot(x-approach.a,y-approach.b)>1)return;void playBayFoley('./rr-sfx-metal-hammer-bass-1.mp3',.14,1.08);const p=selected;held={prop:p,ox:p.x-x,oy:p.y-y,face:approach.face};approach=null;canvas.dataset.grabbed=p.id;canvas.dataset.gripFace=String(held.face);drop.hidden=false;if(loadHeld)loadHeld.hidden=!cargoMission||!!p.staysOnDeck;refresh();
 status.textContent=cargoMission&&!p.staysOnDeck?'Tap the blue loading zone or choose Load held crate.':'Holding cargo · walk to move it · Release to let go';}
function startGrip(p){const a=cargoApproach(x,y,p);if(!a){status.textContent='No clear path to grab that cargo.';return;}selected=p;approach=a;path=a.route.slice();status.textContent='Walking to the cargo…';finishGrip();}
drop.onclick=releaseCargo;
const forklift=props.find(p=>p.id==='forklift'),driveExit=document.querySelector('#drive-exit'),liftButton=document.querySelector('#drive-lift');
const forkViews=window.SereinAssets.forkViews.map(v=>asset(v.path));
const faceVectors=[[0,1],[-1,0],[1,0],[0,-1]],driveHint='Drive with arrows, WASD or a floor tap. E lifts or lowers cargo.';
function forkAnchor(){return [forklift.x+forklift.feet[0]-forklift.rect[0],feet(forklift)];}
function forkBoxes(a,b,face){
 const chassis=[a-19,b-12,38,24];
 const forks=[[a-12,b+9,24,36],[a-48,b-9,33,18],[a+15,b-9,33,18],[a-12,b-45,24,36]][face];
 return [chassis,forks];
}
function carriedAt(p,a,b,face){const [dx,dy]=faceVectors[face],q=box(p),d=(dx?36:37)+(dx?q[2]:q[3])*.5;return [a+dx*d-(p.feet[0]-p.rect[0]),b+dy*d-(p.feet[1]-p.rect[1])];}
function vehicleFits(a,b,face,load=driving?.load){
 const zones=forkBoxes(a,b,face),dock=load?carriedAt(load,a,b,face):null;
 if(load)zones.push(box(load,dock[0]-load.x,dock[1]-load.y));
 return zones.every(z=>{const [l,t,w,h]=z;return [[l,t],[l+w,t],[l,t+h],[l+w,t+h]].every(pt=>inside(...pt))&&!props.some(p=>p!==forklift&&p!==load&&!p.loading&&covers(box(p),z));});
}
function drawForkWheels(face,img,x0,y0,w,h,travel){
 if(motionPreference.matches||!travel)return;
 // Side-view hubs measured in the source artwork, not the tire bounding box.
 const sides={1:[[146,182],[229,182]],2:[[54,182],[141,182]]};
 if(sides[face]){
  const angle=travel/8.7*(face===1?-1:1),sx=w/282,sy=h/216;
  for(const [ax,ay] of sides[face]){
   ctx.save();ctx.translate(x0+ax*sx,y0+ay*sy);ctx.scale(sx,sy);
   // Keep the hub bolt and silhouette stationary; revolve the inner rim around the axle.
   ctx.save();ctx.beginPath();ctx.arc(0,0,16.5,0,2*Math.PI);ctx.moveTo(5,0);ctx.arc(0,0,5,0,2*Math.PI);ctx.clip('evenodd');
   ctx.rotate(angle);ctx.drawImage(img,-ax,-ay,282,216);ctx.restore();
   ctx.rotate(angle);ctx.strokeStyle='#a3b9ce56';ctx.lineWidth=.85;
   for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*22,Math.sin(a)*22);ctx.lineTo(Math.cos(a+.09)*27,Math.sin(a+.09)*27);ctx.stroke();}
   ctx.restore();
  }
 }else{
  const sw=156,sh=face===0?257:216,top=face===0?158:155,length=face===0?46:51;
  const shift=(travel*2*(face===0?1:-1)%16+16)%16;
  for(const a of [7,136]){
   ctx.save();ctx.beginPath();ctx.rect(x0+a/sw*w,y0+top/sh*h,12/sw*w,length/sh*h);ctx.clip();
   ctx.strokeStyle='#a3bbcc55';ctx.lineWidth=.65;
   for(let i=-1;i<5;i++){const u=top+i*16+shift;ctx.beginPath();ctx.moveTo(x0+a/sw*w,y0+u/sh*h);ctx.lineTo(x0+(a+12)/sw*w,y0+(u+4)/sh*h);ctx.stroke();}
   ctx.restore();
  }
 }
}
function drivePaint(p){
 const face=p.driveFace??2,img=forkViews[face];
 if(!img.naturalWidth){ctx.drawImage(cargoPropImage(p.image),...artRect(p));return;}
 const [a,b]=forkAnchor(),k=1/PLATFORM_SCALE;
 const [ox,oy,w,h]=[[-27,-59,54,88],[-58,-67,94,72],[-36,-67,94,72],[-27,-67,54,72]][face];
 const sceneImage=cargoPropImage(img);
 ctx.drawImage(sceneImage,a+ox*k,b+oy*k,w*k,h*k);
 drawForkWheels(face,sceneImage,a+ox*k,b+oy*k,w*k,h*k,p.rollDistance??0);
 localLamp(a+(ox+w*[.50,.69,.33,.50][face])*k,b+(oy+6)*k,15,'255,176,62',.52);
}
function beginBoard(){
 if(cargoMission){status.textContent='Load these supplies by hand. Tap a crate to grab it.';return;}
 const a=cargoApproach(x,y,forklift);
 if(!a){status.textContent='No clear route to the forklift cab.';return;}
 boarding=a;path=a.route.slice();status.textContent='Walking to the forklift…';finishBoard();
}
function finishBoard(){
 if(!boarding||Math.hypot(x-boarding.a,y-boarding.b)>1)return;
 boarding=null;driving={face:forklift.driveFace??2,load:null,entry:[x,y]};[x,y]=forkAnchor();
 canvas.dataset.driving='true';canvas.dataset.forkFace=String(driving.face);driveExit.hidden=liftButton.hidden=false;
 refresh();status.textContent=driveHint;
}
function updateLiftLabel(){liftButton.textContent=driving?.load?'Lower cargo':'Lift cargo';}
function endDrive(force=false){
 if(!driving)return true;
 const [a,b]=forkAnchor();
 if(!force){
  const D=driving;driving=null;refresh();
  const covered=forkBoxes(a,b,D.face),safe=(u,v)=>free(u,v)&&!covered.some(z=>covers([u-R,v-R,2*R,2*R],z));
  const candidates=[[a+53,b],[a-53,b],[a,b-32],[a,b+32],[a+42,b-25],[a+42,b+25]];
  for(const d of [34,48,63,80,100])for(let i=0;i<16;i++){const r=i*Math.PI/8;candidates.push([a+Math.cos(r)*d,b+Math.sin(r)*d]);}
  const spot=candidates.find(p=>safe(...p))??[D.entry,[219,628]].find(p=>p&&safe(...p));
  if(!spot){driving=D;refresh();status.textContent='No clear place to step out here.';return false;}[x,y]=spot;
 }
 driving=null;delete canvas.dataset.driving;delete canvas.dataset.forkFace;delete canvas.dataset.lifted;
 driveExit.hidden=liftButton.hidden=true;updateLiftLabel();refresh();status.textContent=hint;return true;
}
function stepDrive(a,b){
 if(a===x&&b===y)return false;
 let face=pilotFacing(a-x,b-y),reverse=false;
 if(!vehicleFits(a,b,face)){
  const [u,v]=faceVectors[face],[p,q]=faceVectors[driving.face];
  if(u*p+v*q!==-1||!vehicleFits(a,b,driving.face))return false;
  face=driving.face;reverse=true;
 }
 forklift.rollDistance=(forklift.rollDistance??0)+(reverse?-1:1)*Math.hypot(a-x,b-y);x=a;y=b;driving.face=face;forklift.driveFace=face;
 forklift.x=x-(forklift.feet[0]-forklift.rect[0]);forklift.y=y-(forklift.feet[1]-forklift.rect[1]);
 canvas.dataset.forkFace=String(face);canvas.dataset.moved=forklift.id;
 if(driving.load)[driving.load.x,driving.load.y]=carriedAt(driving.load,x,y,face);
 return true;
}
function operateLift(target){
 if(!driving)return;
 if(driving.load){const p=driving.load;driving.load=null;delete canvas.dataset.lifted;updateLiftLabel();refresh();status.textContent='Cargo lowered. '+driveHint;return;}
 const [dx,dy]=faceVectors[driving.face],list=props.filter(p=>p.movable&&!p.staysOnDeck&&!p.loading).map(p=>{const [l,t,w,h]=box(p),a=l+w/2-x,b=t+h/2-y;const forward=a*dx+b*dy,near=forward-(dx?w:h)*.5;return {p,forward,near,side:Math.abs(a*dy-b*dx)};}).filter(o=>(!target||o.p===target)&&o.forward>=17&&o.near>=8&&o.near<=(dx?72:63)&&o.side<=27).sort((a,b)=>a.near-b.near||a.side-b.side);
 const p=list.find(o=>vehicleFits(x,y,driving.face,o.p))?.p;
 if(!p){status.textContent='Line the forks up with a nearby crate, then try Lift cargo.';return;}
 driving.load=p;[p.x,p.y]=carriedAt(p,x,y,driving.face);canvas.dataset.lifted=p.id;updateLiftLabel();refresh();status.textContent='Cargo on forks. Drive behind the freighter to load it, or lower it onto the deck.';
}
driveExit.onclick=()=>endDrive();
liftButton.onclick=()=>operateLift();
const cockpitExit=document.querySelector('#cockpit-exit');
function canopyHit(tx,ty){const [l,t,w,h]=artRect(props[0]);return tx>=l+w*.035&&tx<=l+w*.31&&ty>=t+h*.20&&ty<=t+h*.68;}
function canBoardCockpit(){const [l,t,w,h]=artRect(props[0]);return [[l-9,t+h*.61],[l+w*.16,t+h+10],[l+w*.17,t+h*.18]].some(([a,b])=>Math.hypot(x-a,y-b)<=36);}
const takeoff=document.querySelector('#takeoff'),dockAgain=document.querySelector('#dock-again');
const cargoTarget=3,holdDistance=954,holdLift=36;
const continueFlight=document.querySelector('#continue-flight');
if(cargoMission){
 document.title='Serein Cargo Bay · Rift Runner';
 document.querySelector('header small').textContent='Supply Run · Load three crates by hand';
 canvas.setAttribute('aria-label','Serein cargo bay. Tap a crate to grab it, then move behind the freighter.');
 document.querySelector('header a:last-child').hidden=true;
 document.querySelector('#reset').hidden=true;document.querySelector('#show').hidden=true;
 const back=document.querySelector('#back');back.textContent='‹ Cockpit';back.removeAttribute('href');back.setAttribute('role','button');back.tabIndex=0;
 const goBack=e=>{e.preventDefault();if(e.isTrusted)cargoSignal('cockpit');};
 back.onclick=goBack;back.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')goBack(e);};
}
continueFlight.onclick=e=>{if(e.isTrusted&&launchState?.mode==='hold')cargoSignal('depart');};
window.addEventListener('message',e=>{
 if(!cargoMission||e.origin!==location.origin||e.source!==window.parent||e.data?.token!==location.hash.slice(1))return;
 if(e.data.serein==='suspend'){cargoSceneSuspended=true;keys.clear();syncDockEngine(last);syncDockMusic();stopWorkerVoice();stopWorkerTaunt();stopBayFoley();}
 if(e.data.serein==='resume'){
  cargoSceneSuspended=false;
  if(Number.isSafeInteger(e.data.loaded)&&e.data.loaded>loaded){loaded=e.data.loaded;updateLoadCount();}
  canvas.focus({preventScroll:true});
 }
 if(e.data.serein==='not-saved'){awaitingCargoApproval=false;updateTakeoffButton();status.textContent='Cargo not saved. Try Take off again.';}
 if(e.data.serein==='launch'&&awaitingCargoApproval){awaitingCargoApproval=false;beginDockLaunch();}
});

const strutVaporMs=10000;
let launchState=null,touchdownAt=-Infinity,strutVaporAt=-Infinity;
function updateTakeoffButton(){
 takeoff.hidden=!inCockpit||!!launchState;
 takeoff.disabled=loaded<cargoTarget||awaitingCargoApproval;
 takeoff.textContent=awaitingCargoApproval?'Saving cargo…':loaded<cargoTarget?'Take off · '+loaded+'/'+cargoTarget:'Take off';
}
takeoff.onclick=e=>{
 if(!inCockpit||launchState||awaitingCargoApproval||loaded<cargoTarget)return;
 unlockBootSteps(e);
 if(cargoMission){if(!e.isTrusted)return;awaitingCargoApproval=true;updateTakeoffButton();cargoSignal('takeoff');return;}
 beginDockLaunch();
};
function beginDockLaunch(){
 if(!inCockpit||launchState||loaded<cargoTarget)return;
 touchdownAt=-Infinity;
 launchState={at:last,dx:0,dy:0,mode:'out'};
 keys.clear();path=[];cockpitExit.hidden=true;updateTakeoffButton();
 canvas.dataset.launch='lifting';status.textContent='Lifting off…';
}
dockAgain.onclick=()=>{
 if(launchState?.mode!=='hold')return;
 continueFlight.hidden=true;cargoSignal('redock');
 launchState.returnBob=holdingBob(last);launchState.mode='in';launchState.at=last;dockAgain.hidden=true;canvas.dataset.launch='returning';
 status.textContent='Returning to the landing pad…';
};
const easeLaunch=u=>u*u*(3-2*u);
function holdingBob(t){if(launchState?.mode!=='hold'||motionPreference.matches)return 0;const age=t-launchState.holdAt;return Math.sin(age*Math.PI/1640)*3.5*Math.min(1,age/500);}
function tickLaunch(t){
 if(!launchState||launchState.mode==='hold')return;
 const reduced=motionPreference.matches,upTime=reduced?150:900,slideTime=reduced?300:6800,elapsed=t-launchState.at;
 const frac=(a,b)=>Math.max(0,Math.min(1,a/b));
 if(launchState.mode==='in'){
  const slide=frac(elapsed,slideTime),lower=frac(elapsed-slideTime,upTime);
  launchState.dx=holdDistance*(1-easeLaunch(slide));launchState.dy=-holdLift*(1-easeLaunch(lower))+(launchState.returnBob??0)*(1-frac(elapsed,500));
  if(lower>=1){clearLaunch();touchdownAt=strutVaporAt=t;cockpitExit.hidden=false;updateTakeoffButton();status.textContent='Docked. Cargo is still aboard.';}
  else if(slide>=1){canvas.dataset.launch='settling';status.textContent='Settling onto the landing pad…';}
  return;
 }
 const u=frac(elapsed,upTime),v=frac(elapsed-upTime,slideTime);
 launchState.dy=-holdLift*easeLaunch(u);launchState.dx=holdDistance*easeLaunch(v);
 if(v>=1){launchState.mode='hold';launchState.holdAt=t;canvas.dataset.launch='holding';dockAgain.hidden=false;continueFlight.hidden=!cargoMission;cargoSignal('holding');status.textContent=cargoMission?'Clear of the pad. Head to the airlock or dock again.':'Holding out by the stars.';}
 else if(elapsed>=upTime){canvas.dataset.launch='sliding';status.textContent='Reversing clear of the ring…';}
}
const smokeStamps=[];
function deckSmokeStamp(n){
 if(smokeStamps[n])return smokeStamps[n];
 const c=document.createElement('canvas');c.width=c.height=96;
 const g=c.getContext('2d');
 for(let i=0;i<13;i++){
  const a=i*2.399+n*.86,r=i===0?0:9+(i%4)*5,x=48+Math.cos(a)*r,y=48+Math.sin(a)*r*.72,rad=17+(i%5)*2;
  const f=g.createRadialGradient(x,y,0,x,y,rad);
  f.addColorStop(0,'rgba(193,216,227,.30)');f.addColorStop(.45,'rgba(152,178,193,.19)');f.addColorStop(1,'rgba(124,150,166,0)');
  g.fillStyle=f;g.fillRect(x-rad,y-rad,rad*2,rad*2);
 }
 return smokeStamps[n]=c;
}
function paintPadWash(t){
 if(motionPreference.matches)return;
 const lifting=launchState?.mode==='out',landed=!launchState&&t-touchdownAt<1950;
 if(!lifting&&!landed)return;
 const age=t-(landed?touchdownAt:launchState.at);
 if(age>(landed?1950:2850))return;
 const [l,y,w,h]=artRect(props[0]);
 const footprint=landed?0:Math.max(0,1-age/1350);
 ctx.save();ctx.beginPath();
 boundary.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
 for(const f of [.65,.85]){
  const x=l+w*f,b=y+h*(f===.65?.62:.78);
  if(footprint>0)localLamp(x,b,40,'83,171,212',footprint*.28,.48);
  for(let i=0;i<11;i++){
   const start=i*(landed?34:76)+(f>.8?48:0),life=(landed?1080:1470)+i%3*180,u=(age-start)/life;
   if(u<=0||u>=1)continue;
   const a=i*2.399+f*4,r=u*(42+(i%4)*17),size=28+77*u+(i%3)*11;
   const sx=x+Math.cos(a)*r+u*10,sy=b+Math.sin(a)*r*.48+8*u+(landed?8:0);
   ctx.globalAlpha=(landed?.57:.65)*Math.min(1,u*8)*Math.pow(1-u,1.35);
   ctx.drawImage(deckSmokeStamp(i%4),sx-size/2,sy-size*.27,size,size*.54);
  }
 }
 ctx.restore();
}
function paintLaunchThrusters(t,l,y,w,h){
 const mode=launchState.mode,age=t-launchState.at;
 const fade=Math.min(1,age/170);
 const flicker=motionPreference.matches?1:.91+.09*Math.cos(t/144);
 const power=(mode==='hold'?.15:mode==='in'?.35:age<900?.71:.34)*fade*flicker;
 for(const [fx,fy,dim] of [[.974,.246,.71],[.985,.586,1]]){
  const x=l+w*fx,b=y+h*fy,a=power*dim;
  localLamp(x+7,b,34,'55,155,239',a*.95,.68);
  localLamp(x+9,b,31,'65,204,255',a*.76,.22);
  localLamp(x+1,b,14,'98,211,255',Math.min(1,a*1.55),.78);
  localLamp(x,b,6,'177,236,255',Math.min(1,a*1.7),.91);
 }
}
let freighterLayers=null;
function landingDeflection(t){
 const age=t-touchdownAt;
 if(motionPreference.matches||age<0||age>=1340)return 0;
 if(age<510)return 3.8*easeLaunch(age/510);
 if(age<1000)return 3.8-4.85*easeLaunch((age-510)/490);
 return -1.05*(1-easeLaunch((age-1000)/340));
}
function paintFreighter(rect,extension=1,compression=0){
 const f=freighterLayers;
 if(!f){ctx.drawImage(cargoPropImage(props[0].image),...rect);return;}
 const [x,y,w,h]=rect,kx=w/f.w,ky=h/f.h;
 if(extension>0)for(const {sprite,x:sx,y:sy,sw,sh} of f.gear){
  const height=Math.max(ky,sh*extension*ky-compression);
  const visible=Math.min(sh,height/ky);
  ctx.drawImage(cargoPropImage(sprite),0,sh-visible,sw,visible,x+sx*kx,y+sy*ky,sw*kx,height);
 }
 ctx.drawImage(cargoPropImage(f.body),...rect);
}
function paintStrutAir(t,rect){
 const age=t-strutVaporAt,f=freighterLayers;
 if(!f||motionPreference.matches||age<0||age>=strutVaporMs)return;
 const [l,y,w,h]=rect,kx=w/f.w,ky=h/f.h;
 const tail=1-easeLaunch(Math.max(0,Math.min(1,(age-6600)/(strutVaporMs-6600))));
 for(const [i,{x:sx,y:sy,sw}] of f.gear.entries()){
  const side=i===0?-1:1,x=l+(sx+sw*(i===0?.28:.72))*kx,b=y+(sy+2)*ky;
  for(let n=0;n<12;n++){
   const start=25+n*43+i*28,span=strutVaporMs-start,elapsed=age-start,u=elapsed/span;
   if(u<=0||u>=1)continue;
   const into=elapsed/1000,early=1-Math.exp(-into*6.2),airflow=Math.sin(n*2.13+u*4.3);
   const drift=side*(6*early+u*(12+(n%4)*3))+37*u+airflow*(.8+8*u);
   const ax=x+drift,ay=b-(8*early+(34+(n%5)*4)*Math.pow(u,.73));
   const size=6+(n%4)*1.8+10*early+34*Math.pow(u,.82);
   const a=.47*(.72+(n%4)*.08)*Math.min(1,into*8)*Math.pow(1-u,.62)*tail;
   ctx.save();ctx.globalAlpha=a;
   ctx.drawImage(deckSmokeStamp(n%4),ax-size*.5,ay-size*.47,size,size*.94);ctx.restore();
  }
 }
}
function paintLaunchedShip(t){
 if(!launchState)return;
 const ship=props[0];
 const dy=launchState.dy+holdingBob(t);
 const [l,top,w,h]=artRect(ship,launchState.dx,dy);
 const liftProgress=Math.max(0,Math.min(1,-launchState.dy/holdLift));
 const growth=.05*liftProgress;
 const rect=[l-w*growth/2,top-h*growth/2,w*(1+growth),h*(1+growth)];
 const tuckedFeet=.35;
 const gear=1-(1-tuckedFeet)*easeLaunch(Math.max(0,Math.min(1,(liftProgress-.13)/.76)));
 paintFreighter(rect,gear);paintPropLights(ship,launchState.dx,dy,rect);paintLaunchThrusters(t,...rect);
 canvas.dataset.launchX=Math.round(launchState.dx);canvas.dataset.launchY=Math.round(launchState.dy);
}
function clearLaunch(){launchState=null;delete canvas.dataset.launch;delete canvas.dataset.launchX;delete canvas.dataset.launchY;takeoff.hidden=dockAgain.hidden=continueFlight.hidden=true;}
function enterCockpit(tx,ty){
 if(!canBoardCockpit()){status.textContent='Walk beside the blue canopy to board.';return;}
 if(approach)releaseCargo();boarding=null;path=[];keys.clear();
 const a=tx-x,b=ty-y;cockpitFace=Math.abs(a)>=Math.abs(b)?pilotFacing(a,0):pilotFacing(0,b);
 cockpitOpacity=1;cockpitPhase={mode:'enter',at:last};canvas.dataset.cockpitPhase='enter';
 status.textContent='Boarding the freighter…';
}
function exitCockpit(silent=false){
 if(launchState&&!silent)return;
 takeoff.hidden=true;
 const wasInside=inCockpit;inCockpit=false;delete canvas.dataset.inCockpit;cockpitExit.hidden=true;keys.clear();path=[];
 if(wasInside&&!silent){cockpitOpacity=0;cockpitPhase={mode:'exit',at:last};canvas.dataset.cockpitPhase='exit';status.textContent='Stepping back onto the deck…';}
 else{cockpitOpacity=1;cockpitPhase=null;delete canvas.dataset.cockpitPhase;if(!silent)status.textContent=hint;}
}
function updateCockpit(t){
 if(!cockpitPhase)return;
 const reduced=motionPreference.matches,enter=cockpitPhase.mode==='enter',pause=enter?(reduced?120:340):0,duration=reduced?1:enter?460:410;
 const u=Math.max(0,Math.min(1,(t-cockpitPhase.at-pause)/duration)),ease=u*u*(3-2*u);
 cockpitOpacity=enter?1-ease:ease;
 if(u>=1){
  cockpitPhase=null;delete canvas.dataset.cockpitPhase;
  if(enter){inCockpit=true;canvas.dataset.inCockpit='true';cockpitExit.hidden=false;updateTakeoffButton();status.textContent=loaded>=cargoTarget?'Cargo ready. Click Take off when you’re ready.':'Load '+(cargoTarget-loaded)+' more to unlock takeoff, or Exit cockpit to return to the deck.';}
  else{status.textContent=hint;idleAt=null;}
 }
}
cockpitExit.onclick=()=>exitCockpit();
const boardCue=document.querySelector('#board-cue');
let cueKind='';
const pointingWorker=asset("./serein-bay-worker-point.webp"),smokingWorker=asset("./serein-bay-worker-smoking-matched.png"),cigaretteOutWorker=asset("./serein-bay-worker-cigarette-out.png"),blinkWorker=asset("./serein-bay-worker-blink.png"),southWorker=asset("./serein-bay-worker-look-south.png");
const bayWorker=props.find(p=>p.id==='bay-worker'),workerMessage=document.querySelector('#worker-message');
const workerCall=document.querySelector('#worker-call'),workerGuide=document.querySelector('#worker-guide');
let workerPending=false,workerUntil=0,workerCallShown=false,workerCallUntil=0,workerMet=false;
function updateWorkerArrival(t){
 if(!cargoMission||!bayWorker||!workerCall||!workerGuide)return;
 const onDeck=!inCockpit&&!cockpitPhase&&!launchState&&!bare&&!document.hidden&&!document.querySelector('dialog.rift-story-wake[open]');
 if(onDeck&&!workerCallShown&&!workerMet&&view.w>0&&view.h>0){
  workerCallShown=true;workerCallUntil=t+4200;
 }
 workerCall.hidden=!onDeck||workerMet||t>=workerCallUntil;
 workerCall.style.top=(canvas.offsetTop+view.h-7)+'px';
 const show=onDeck&&workerCallShown&&!workerMet;
 workerGuide.hidden=!show;
 if(!show)return;
 const [px,py]=projectDockPoint(bayWorker.feet[0],artRect(bayWorker)[1]);
 const edge=px<40||px>view.w-40||py<64||py>view.h;
 const gx=Math.max(34,Math.min(view.w-34,px));
 const gy=Math.max(76,Math.min(view.h-22,py-37));
 workerGuide.style.left=(canvas.offsetLeft+gx)+'px';
 workerGuide.style.top=(canvas.offsetTop+gy)+'px';
 // Point toward the actual worker if the camera has clipped the marker.
 const angle=edge?Math.atan2(py-gy,px-gx)+Math.PI/2:Math.PI;
 workerGuide.style.setProperty('--guide-angle',angle+'rad');
}
const workerCue=(()=>{
 if(!cargoMission)return null;
 try{return window.parent.RiftStoryBook?.chapters?.supply?.cargoBriefing?.events?.[0]??null;}catch{return null;}
})();
const workerLineMs=workerCue?workerCue.duration*1000:7000;
const workerInstructionRecording='Serein-Loading-Bay-Worker-Cargo-Instructions.mp3';
const workerVoiceUrl='./'+workerInstructionRecording;
if(cargoMission&&workerCue){const copy=document.getElementById('worker-dialogue');if(copy)copy.textContent=workerCue.text;}
let workerVoiceBuffer=null,workerVoiceLoading=null,workerVoiceSource=null,workerVoiceRun=0,workerClock=null;
let workerVoicePending=false,workerVoiceAttempt=false,workerVoiceRetryAt=0;
function tryWorkerInstruction(t,force=false){
 if(!workerVoicePending||workerVoiceAttempt||workerVoiceSource||!talkingToWorker(t)||
    !roomSoundOn()||!bootAudio||(!force&&bootAudio.state!=='running')||(!force&&t<workerVoiceRetryAt))return;
 workerVoiceRetryAt=t+500;workerVoiceAttempt=true;
 void playWorkerVoice(workerClock).finally(()=>{workerVoiceAttempt=false;});
}
function stopWorkerVoice(){
 ++workerVoiceRun;
 if(workerVoiceSource){try{workerVoiceSource.stop();}catch{}workerVoiceSource=null;}
}
function workerEligible(){
 return !cargoSceneSuspended&&workerNear()&&!bare&&!inCockpit&&!cockpitPhase&&!feed&&!held&&!driving;
}
function startWorkerClock(clock,at,audio=null,durationMs=0){
 if(workerClock!==clock||clock.started!==null)return;
 clock.started=at;
 clock.audio=audio;
 clock.audioStart=audio?.currentTime??0;
 workerUntil=at+Math.max(workerLineMs,durationMs);
}
async function playWorkerVoice(clock){
 stopWorkerVoice();
 const run=workerVoiceRun,audio=bootAudio;
 try{
  if(!roomSoundOn()||document.hidden||!audio||!workerVoiceUrl)return;
  if(!workerVoiceBuffer){
   workerVoiceLoading??=fetch(workerVoiceUrl).then(r=>{
    if(!r.ok)throw Error('Worker voice unavailable');
    return r.arrayBuffer();
   }).then(bytes=>audio.decodeAudioData(bytes)).then(buffer=>workerVoiceBuffer=buffer).finally(()=>{workerVoiceLoading=null;});
   await workerVoiceLoading;
  }
  if(!await waitDockSound(audio))return;
  if(run!==workerVoiceRun||!roomSoundOn()||document.hidden||last>=workerUntil||
     !workerEligible()||clock&&(workerClock!==clock||clock.audio))return;
  const voice=audio.createBufferSource(),gain=audio.createGain();
  voice.buffer=workerVoiceBuffer;gain.gain.value=cargoMission?.53:.77;voice.connect(gain);gain.connect(audio.destination);
  voice.onended=()=>{voice.disconnect();gain.disconnect();if(workerVoiceSource===voice)workerVoiceSource=null;};
  // Skip the old push mechanic in the cargo mission, preserving the original take.
  const offset=cargoMission?3.19:0;
  voice.start(0,offset);
  workerVoiceSource=voice;workerVoicePending=false;
  if(clock){
   const duration=(workerVoiceBuffer.duration-offset)*1000+80;
   if(clock.started===null)startWorkerClock(clock,last,audio,duration);
   else{clock.audio=audio;clock.audioStart=audio.currentTime;workerUntil=Math.max(workerUntil,last+duration);}
  }
 }catch{}
 finally{
  if(clock&&run===workerVoiceRun&&last<workerUntil&&!document.hidden&&workerEligible())startWorkerClock(clock,last);
 }
}
// A story-only aside on the second distinct hand-carried crate.
const workerTaunt=document.querySelector('#worker-taunt');
const workerCarriedCrates=new Set();
// Scale diegetic asides by the player's distance from the worker on the platform.
const workerAsideLevel=(near,far)=>{
 const feet=bayWorker?.feet;
 const distance=feet?Math.hypot(x-feet[0],y-feet[1]):0;
 const blend=Math.max(0,Math.min(1,(distance-53)/205));
 return near+(far-near)*blend;
};
let tauntGain=null,tauntTarget=null;
let tauntCaptionShown=false,tauntRetryAt=0;
let tauntState='waiting',tauntUntil=0,tauntSource=null,tauntBuffer=null,tauntRun=0;
const nextGruntAt=()=>5.5+Math.random()*6;
let gruntClock=0,gruntAt=nextGruntAt(),gruntMovingAt=-Infinity,gruntBuffer=null,gruntSource=null,gruntLoading=false,gruntRun=0,workerTalkCount=0,gruntRequested=false,manualGruntAt=-Infinity;
function stopWorkerGrunt(reset=false){
 ++gruntRun;gruntLoading=false;
 if(gruntSource){try{gruntSource.stop();}catch{}gruntSource=null;}
 if(reset){gruntClock=0;gruntAt=nextGruntAt();workerTalkCount=0;gruntRequested=false;manualGruntAt=-Infinity;}
}
async function playWorkerGrunt(audio,manual=false){
 const run=++gruntRun;gruntLoading=true;
 try{
  if(!gruntBuffer){
   const r=await fetch('./serein-bay-worker-grunt.mp3');
   if(!r.ok)throw Error('Worker grunt unavailable');
   gruntBuffer=await audio.decodeAudioData(await r.arrayBuffer());
  }
  if(!await waitDockSound(audio))return;
  if(run!==gruntRun||!roomSoundOn()||!canShowWorkerTaunt()||(manual?!workerNear():!held||last-gruntMovingAt>180)||workerVoiceSource||tauntSource||talkingToWorker(last))return;
  const voice=audio.createBufferSource(),gain=audio.createGain();
  voice.buffer=gruntBuffer;gain.gain.value=workerAsideLevel(.50,.20);voice.connect(gain);gain.connect(audio.destination);
  voice.onended=()=>{voice.disconnect();gain.disconnect();if(gruntSource===voice)gruntSource=null;};
  voice.start();gruntSource=voice;if(manual)gruntRequested=false;
 }catch{}finally{if(run===gruntRun)gruntLoading=false;}
}
function tickWorkerGrunt(crate,t,dt){
 if(!cargoMission||!crate?.movable||crate.staysOnDeck||driving||tauntState!=='played'||t<tauntUntil+1200||tauntSource||workerVoiceSource||talkingToWorker(t)||!canShowWorkerTaunt()||!roomSoundOn()||bootAudio?.state!=='running')return;
 gruntMovingAt=t;gruntClock+=Math.max(0,dt);
 if(gruntLoading||gruntSource||gruntClock<gruntAt)return;
 gruntClock=0;gruntAt=nextGruntAt();void playWorkerGrunt(bootAudio);
}
function stopWorkerTaunt(reset=false){
 stopWorkerGrunt(reset);
 ++tauntRun;
 const interrupted=!!tauntSource;
 if(tauntSource){const source=tauntSource;tauntSource=null;tauntGain=tauntTarget=null;try{source.stop();}catch{}}
 if(reset){workerCarriedCrates.clear();tauntState='waiting';tauntCaptionShown=false;tauntRetryAt=0;}
 else if(interrupted||tauntState==='loading')tauntState='queued';
 tauntUntil=0;
 if(workerTaunt)workerTaunt.hidden=true;
}
function queueWorkerTaunt(crate){
 if(!cargoMission||!workerTaunt||!bayWorker||!crate?.movable||crate.staysOnDeck||driving||tauntState!=='waiting')return;
 workerCarriedCrates.add(crate.id);
 if(workerCarriedCrates.size===2)tauntState='queued';
}
const canShowWorkerTaunt=()=>!bare&&!inCockpit&&!cockpitPhase&&!launchState&&!cargoSceneSuspended&&!document.hidden&&!document.querySelector('dialog.rift-story-wake[open]');
function showWorkerTaunt(t,ms=4700){
 tauntUntil=t+ms;tauntCaptionShown=true;
 workerTaunt.style.top=(canvas.offsetTop+view.h-7)+'px';
 workerTaunt.hidden=false;
}
async function playWorkerTaunt(audio){
 const run=++tauntRun;
 tauntState='loading';
 try{
  if(!tauntBuffer){
   const response=await fetch('./serein-bay-worker-taunt.mp3');
   if(!response.ok)throw Error('Worker taunt unavailable');
   tauntBuffer=await audio.decodeAudioData(await response.arrayBuffer());
  }
  if(run!==tauntRun)return;
  if(!canShowWorkerTaunt()||workerVoiceSource||talkingToWorker(last)||audio!==bootAudio){tauntState='queued';return;}
  if(!await waitDockSound(audio)){if(run===tauntRun)tauntState='queued';return;}
  if(run!==tauntRun||!canShowWorkerTaunt()||workerVoiceSource||talkingToWorker(last)){if(run===tauntRun)tauntState='queued';return;}
  const voice=audio.createBufferSource(),gain=audio.createGain();
  voice.buffer=tauntBuffer;const level=workerAsideLevel(.49,.18);
  gain.gain.value=level;voice.connect(gain);gain.connect(audio.destination);
  voice.onended=()=>{voice.disconnect();gain.disconnect();if(tauntSource===voice){tauntSource=null;tauntGain=tauntTarget=null;}};
  voice.start();tauntSource=voice;tauntGain=gain;tauntTarget=level;tauntState='played';
  showWorkerTaunt(last,Math.max(4700,tauntBuffer.duration*1000+150));
 }catch{if(run===tauntRun){tauntState='queued';tauntRetryAt=last+2000;if(!tauntCaptionShown&&canShowWorkerTaunt()&&!talkingToWorker(last))showWorkerTaunt(last);}}
}
function updateWorkerTaunt(t){
 if(!cargoMission||!workerTaunt)return;
 if(!canShowWorkerTaunt()){if(tauntState==='loading'||tauntUntil||gruntSource||gruntLoading)stopWorkerTaunt();return;}
 if((gruntSource||gruntLoading)&&!roomSoundOn())stopWorkerGrunt();
 if(tauntSource&&(!roomSoundOn()||bootAudio?.state!=='running'))stopWorkerTaunt();
 if(tauntGain){
  const level=workerAsideLevel(.49,.18);
  if(Math.abs(level-tauntTarget)>.005){
   tauntGain.gain.setTargetAtTime(level,bootAudio.currentTime,.09);
   tauntTarget=level;
  }
 }
 if(t>=tauntUntil)workerTaunt.hidden=true;
 const tauntCopy=document.getElementById('worker-taunt-copy');
 if(tauntCopy)tauntCopy.hidden=!!(tauntSource&&bootAudio?.state==='running'&&roomSoundOn()&&!document.hidden);
 if(gruntRequested&&!workerNear())gruntRequested=false;
 if(gruntRequested&&!workerVoiceSource&&!tauntSource&&!talkingToWorker(t)&&!gruntLoading&&!gruntSource&&tauntState!=='queued'&&tauntState!=='loading'&&t>=manualGruntAt){
  manualGruntAt=t+1600;
  status.textContent='Loading-bay worker: Hmph.';
  if(roomSoundOn()&&bootAudio?.state==='running')void playWorkerGrunt(bootAudio,true);
  // A caption or a failed unlock must not use up the recorded reply.
 }
 if(tauntState!=='queued'||workerVoiceSource||talkingToWorker(t))return;
 if(bootAudio?.state==='running'&&roomSoundOn()&&t>=tauntRetryAt)void playWorkerTaunt(bootAudio);
 else if(!tauntCaptionShown)showWorkerTaunt(t);
}
const workerNear=()=>!!bayWorker&&Math.hypot(x-bayWorker.feet[0],y-bayWorker.feet[1])<=53;
function talkToBayWorker(){
 if(!bayWorker||bare||driving||held||feed||inCockpit)return;
 if(workerNear()){
  if(cargoMission&&++workerTalkCount>2){workerPending=false;path=[];gruntRequested=true;return;}
  // Don't let a random work grunt overlap the loading instructions.
  stopWorkerTaunt();workerMet=true;workerPending=false;path=[];
  workerClock=workerCue?{started:null,deadline:last+2500,audio:null,audioStart:0}:null;
  workerUntil=workerClock?workerClock.deadline:last+workerLineMs;
  workerVoicePending=true;workerVoiceRetryAt=0;tryWorkerInstruction(last,true);
  status.textContent=cargoMission?(workerCue?'Loading-bay worker: '+workerCue.text:'Hand-load three crates before takeoff.'):'Loading-bay worker: Push the crates behind the freighter to load them.';return;
 }
 path=route(x,y,bayWorker.feet[0],bayWorker.feet[1]+28);
 workerPending=path.length>0;
 if(workerPending)status.textContent='Walking over to the loading-bay worker…';
}
const talkingToWorker=t=>!!bayWorker&&t<workerUntil&&workerEligible();
const workerPointing=t=>{
 if(!talkingToWorker(t)||workerClock?.started===null)return false;
 const age=workerClock?(workerClock.audio&&workerVoiceSource?(workerClock.audio.currentTime-workerClock.audioStart)*1000:t-workerClock.started):t-(workerUntil-workerLineMs);
 return age>=(workerCue?.gestureAt??.82)*1000&&age<=(workerCue?.gestureUntil??3.92)*1000;
};
const workerIdleCycle=15800,workerDragAt=8400,workerCigaretteOutAt=11100;
let workerSmokeIdleAt=null;
function workerSmoking(t){
 if(talkingToWorker(t)){workerSmokeIdleAt=t;return false;}
 if(bayWorker){
  const [l,top,w,h]=artRect(bayWorker),sx=view.ox+(l+w*.5)*view.s,sy=view.oy+top*view.s;
  if(sx<0||sx>view.w||sy<-8||sy+h*view.s>view.h+15){workerSmokeIdleAt=null;return false;}
 }
 workerSmokeIdleAt??=t;
 return !motionPreference.matches&&(t-workerSmokeIdleAt)%workerIdleCycle>=workerDragAt;
}
function workerBlinking(t){
 if(motionPreference.matches||talkingToWorker(t)||workerSmokeIdleAt===null)return false;
 const elapsed=t-workerSmokeIdleAt,phase=elapsed%workerIdleCycle,cycle=Math.floor(elapsed/workerIdleCycle);
 const first=4500+(cycle*439%755);
 return (phase>=first&&phase<first+145)||(cycle%2===1&&phase>=6800&&phase<6950);
}
function workerLooksDown(t){
 if(motionPreference.matches||talkingToWorker(t)||workerSmokeIdleAt===null)return false;
 const elapsed=t-workerSmokeIdleAt,phase=elapsed%workerIdleCycle;
 const start=1050+(Math.floor(elapsed/workerIdleCycle)*197%350);
 return phase>=start&&phase<start+2450&&phase<workerDragAt;
}
function updateWorkerMessage(t){
 if(workerClock?.started===null&&workerUntil>0&&t>=workerClock.deadline&&workerEligible()&&!document.hidden)startWorkerClock(workerClock,t);
 const open=!!workerMessage&&talkingToWorker(t);
 if(!workerMessage)return;
 workerMessage.hidden=!open;
 if(!open)workerVoicePending=false;else tryWorkerInstruction(t);
 if(workerVoiceSource&&(document.hidden||!roomSoundOn()||inCockpit||cockpitPhase||launchState||(!cargoMission&&!open)))stopWorkerVoice();
 if(!open)return;
 workerMessage.style.top=(canvas.offsetTop+view.h-7)+'px';
}
function updateBoardCue(){
 if(!ready||bare||held||driving||boarding||approach||inCockpit||cockpitPhase||feed){boardCue.hidden=true;cueKind='';return;}
 const [fx,fy]=forkAnchor(),[l,t,w,h]=artRect(props[0]),canopy=[l+w*.17,t+h*.32],fork=[fx,artRect(forklift)[1]+6];
 const cockpitNear=canBoardCockpit(),forkNear=Math.hypot(x-fx,y-fy)<=65;
 cueKind=workerNear()&&workerMessage?.hidden?'worker':cockpitNear&&(!forkNear||Math.hypot(x-canopy[0],y-canopy[1])<=Math.hypot(x-fx,y-fy))?'cockpit':forkNear?'forklift':'';
 if(!cueKind){boardCue.hidden=true;return;}
 const [a,b]=cueKind==='worker'?[bayWorker.feet[0],artRect(bayWorker)[1]]:cueKind==='cockpit'?canopy:fork,[px,py]=projectDockPoint(a,b);
 if(px<0||px>view.w||py<0||py>view.h){boardCue.hidden=true;return;}
 const label=cueKind==='worker'?'Talk to worker':cueKind==='cockpit'?'Enter cockpit':'Board forklift';
 if(boardCue.textContent!==label)boardCue.textContent=label;
 boardCue.dataset.target=cueKind;boardCue.hidden=false;
 boardCue.style.left=(canvas.offsetLeft+Math.max(73,Math.min(view.w-73,px)))+'px';
 boardCue.style.top=(canvas.offsetTop+Math.max(30,py-11))+'px';
}
boardCue.onclick=e=>{
 if(cueKind==='cockpit'){unlockBootSteps(e);const [l,t,w,h]=artRect(props[0]);enterCockpit(l+w*.17,t+h*.43);}
 else if(cueKind==='forklift')beginBoard();
 else if(cueKind==='worker'){unlockBootSteps(e);talkToBayWorker();}
 updateBoardCue();canvas.focus({preventScroll:true});
};
function resize(){const b=canvas.getBoundingClientRect(),dpr=Math.min(3,devicePixelRatio||1);view.w=b.width;view.h=b.height;view.dpr=dpr;canvas.width=Math.round(b.width*dpr);canvas.height=Math.round(b.height*dpr);view.s=Math.min(b.width/490,b.height/690)*SCENE_ZOOM; }
const playerCargoPush=window.SereinAssets.art.find(p=>p.assetId==='serein.playable-cargo-push');
const altCargoPush=avatarIdx>=0&&playerCargoPush?asset(playerCargoPush.path):null;
function paintAltCargoPush(moving){
 if(!held||!alt?.naturalWidth||!altCargoPush?.naturalWidth)return false;
 const front=held.face===0,frame=playerCargoPush.frames[avatarIdx+(front?3:0)];
 if(!frame)return false;
 const [sx,sy,sw,sh]=frame,gh=70,gw=gh*sw/sh,k=1/PLATFORM_SCALE;
 const bob=moving&&!motionPreference.matches?Math.cos((walked-bootContactStart)*Math.PI*2/bootContactGap)*.85*Math.min(1,walked/bootContactStart):0;
 ctx.save();ctx.translate(x,y);ctx.scale(held.face===1?-k:k,k);
 if(front){
  const cut=Math.round(sh*.65);
  ctx.drawImage(altCargoPush,sx,sy,sw,cut,-gw/2,-gh+bob,gw,gh*cut/sh);
 }else if(moving){
  const step=strideFrame(walked),legX=(avatarIdx*3+step)*108+14;
  ctx.drawImage(alt,legX,2*156+94,80,62,-17,-29,34,29);
  const cut=Math.round(sh*.64);
  ctx.drawImage(altCargoPush,sx,sy,sw,cut,-gw*.32,-gh,gw,gh*cut/sh);
 }else ctx.drawImage(altCargoPush,sx,sy,sw,sh,-gw*.32,-gh,gw,gh);
 ctx.restore();return true;
}
function player(moving,t){const k=.55/SCENE_ZOOM,w=108*k,h=156*k;ctx.fillStyle='#07122080';ctx.beginPath();ctx.ellipse(x,y,11/SCENE_ZOOM,3/SCENE_ZOOM,0,0,Math.PI*2);ctx.fill();
 if(cockpitPhase){
 const im=alt?.naturalWidth?alt:walker,sx=im===alt?(avatarIdx*3+1)*108:0;
 ctx.drawImage(im,sx,cockpitFace*156,108,156,x-w/2,y-h,w,h);return;
 }
 if(held&&avatarIdx>=0&&paintAltCargoPush(moving))return;
 if(held?.face===0&&avatarIdx<0&&frontPush.naturalWidth){
  const gh=70,gw=gh*frontPush.naturalWidth/frontPush.naturalHeight;
  ctx.save();ctx.translate(x,y);ctx.scale(1/PLATFORM_SCALE,1/PLATFORM_SCALE);
  const cut=Math.round(frontPush.naturalHeight*.65);
  const bob=moving&&!motionPreference.matches?Math.cos((walked-bootContactStart)*Math.PI*2/bootContactGap)*.85*Math.min(1,walked/bootContactStart):0;
  ctx.drawImage(frontPush,0,0,frontPush.naturalWidth,cut,-gw/2,-gh+bob,gw,gh*.65);
  ctx.restore();return;
 }
 if(held&&avatarIdx<0&&grip.naturalWidth){
  const gh=70,gw=gh*grip.naturalWidth/grip.naturalHeight,ox=-gw*.32;
  ctx.save();ctx.translate(x,y);ctx.scale((held.face===1?-1:1)/PLATFORM_SCALE,1/PLATFORM_SCALE);
  if(moving){
   const step=strideFrame(walked),passing=step===0&&pass.naturalWidth,legs=passing?pass:walker,sx=(passing?0:step*108)+14;
   ctx.drawImage(legs,sx,2*156+94,80,62,-17,-29,34,29);
   const cut=Math.round(grip.naturalHeight*.65);
   ctx.drawImage(grip,0,0,grip.naturalWidth,cut,ox,-gh,gw,gh*.65);
  }else ctx.drawImage(grip,ox,-gh,gw,gh);
  ctx.restore();return;
 }
 const talkPose=!moving&&talkingToWorker(t)?3:null;
 if(talkPose===null&&!held&&!moving&&idleAt!==null&&t-idleAt>=1150&&idle.naturalWidth&&!motionPreference.matches){ctx.save();ctx.translate(x,y);ctx.scale(diagonal,1);ctx.drawImage(idle,(avatarIdx+1)*108,156,108,156,-w/2,-h,w,h);ctx.restore();return;}
 if(alt?.naturalWidth){const slot=moving?[0,1,2,1][Math.floor(walked/17)%4]:1;ctx.drawImage(alt,(avatarIdx*3+slot)*108,(talkPose??held?.face??(moving?facing:2))*156,108,156,x-w/2,y-h,w,h);return;}
 const slot=moving?strideFrame(walked):0,pose=talkPose??held?.face??(moving?facing:2);
 const passing=moving&&slot===0&&pass.naturalWidth;ctx.drawImage(passing?pass:walker,passing?0:slot*108,pose*156,108,156,x-w/2,y-h,w,h);
}
const originalProps=props.slice(),hatch={x:218,y:100,w:79,h:118},loading={l:242,r:418,t:414,b:461};
let feed=null,loadingProp=null,loaded=0,supplySerial=0,bayVisited=false;
const bayDepth=(a,b)=>a>=232&&a<=293&&b>=174&&b<=229?Math.max(0,Math.min(1,(b-193)/30)):1;
function enterBay(){if(feed)return;const a=route(x,y,247,222);if(a.at(-1)?.[0]!==247||a.at(-1)?.[1]!==222||!clear(247,222,247,190)){status.textContent='Clear the lane in front of the supply bay.';return;}path=[...a,[247,190]];status.textContent='Walking into the supply bay…';}
function routeHeldCargo(){
 if(!cargoMission||!held||held.prop.staysOnDeck||loadingProp)return false;
 const {prop,ox,oy}=held,footX=ox+prop.feet[0]-prop.rect[0],footY=oy+prop.feet[1]-prop.rect[1];
 const points=[];
 for(const a of [.50,.27,.72,.12,.88])for(const b of [.50,.27,.72]){
  const px=loading.l+(loading.r-loading.l)*a-footX,py=loading.t+(loading.b-loading.t)*b-footY;
  if(free(px,py))points.push([px,py]);
 }
 points.sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y));
 for(const [px,py] of points){
  const course=route(x,y,px,py),end=course.at(-1)??[x,y];
  const fx=end[0]+footX,fy=end[1]+footY;
  if(fx<loading.l+2||fx>loading.r-2||fy<loading.t+2||fy>loading.b-2)continue;
  keys.clear();path=course;status.textContent='Carrying the crate to the blue loading zone…';return true;
 }
 status.textContent='Can’t reach the loading zone from this side. Release the crate and grab it from another side.';
 return false;
}
loadHeld?.addEventListener('click',e=>{if(e.isTrusted)routeHeldCargo();});
const loadReadout=document.querySelector('#supply-count');
function updateLoadCount(){loadReadout.textContent=loaded>cargoTarget?'Loaded: '+loaded+' ('+cargoTarget+' needed)':'Loaded: '+loaded+' / '+cargoTarget;canvas.dataset.loaded=String(loaded);if(inCockpit)updateTakeoffButton();}
function callSupply(){
 if(bare)return;
 if(feed||props.some(p=>p.fromHatch)){status.textContent='Load the current bay delivery first.';return;}
 const spec=window.SereinAssets.props.find(p=>p.id==='small-crate'),art=originalProps.find(p=>p.id==='small-crate').image,home=[257,214];
 const candidate={...spec,id:'hatch-supply-'+(supplySerial+1),image:art,home,x:home[0],y:home[1],fromHatch:true};
 const [a,b,w,h]=box(candidate);
 if(!fitsCargo(candidate,home[0],home[1],0,0)||covers([x-R,y-R,2*R,2*R],[a,b,w,h])){status.textContent='Clear the bay apron for the next delivery.';return;}
 ++supplySerial;feed={prop:candidate,at:last};status.textContent='Collecting supplies inside the bay…';
}
function supplyTick(t){
 const insideBay=!bare&&!held&&!driving&&bayDepth(x,y)===0;
 if(insideBay&&!bayVisited&&!feed){bayVisited=true;path=[];callSupply();}
 else if(!insideBay)bayVisited=false;
 canvas.dataset.inBay=String(insideBay);
 if(feed&&t-feed.at>=720){
  const p=feed.prop,[a,b,w,h]=box(p);
  if(!fitsCargo(p,p.x,p.y,0,0)||covers([x-R,y-R,2*R,2*R],[a,b,w,h])){feed=null;status.textContent='Bay apron is blocked. Clear it and try again.';}
  else{feed=null;props.push(p);refresh();canvas.dataset.spawned=p.id;status.textContent=cargoMission?'Crate ready. Tap the crate to grab it by hand.':'Supply collected · carry it behind the freighter.';if(insideBay&&!cargoMission)startGrip(p);}
 }
 const carrying=held?.prop??(cargoMission?null:driving?.load);
 if(carrying&&!carrying.staysOnDeck&&!loadingProp){
  const p=carrying,cx=p.x+p.feet[0]-p.rect[0],cy=feet(p);
  if(cx>=loading.l&&cx<=loading.r&&cy>=loading.t&&cy<=loading.b){loadingProp={prop:p,at:t};p.loading=true;if(driving){driving.load=null;delete canvas.dataset.lifted;updateLiftLabel();refresh();}else releaseCargo();status.textContent='Loading supplies aboard…';}
 }
 if(loadingProp&&t-loadingProp.at>=450){
  const {prop}=loadingProp,i=props.indexOf(prop);if(i>=0)props.splice(i,1);delete prop.loading;if(prop.fromHatch)delete canvas.dataset.spawned;
  loadingProp=null;++loaded;void playBayFoley('./rr-sfx-dock-1.mp3',.23,.88);updateLoadCount();refresh();cargoSignal('count',{loaded});status.textContent=loaded>=cargoTarget&&cargoMission?'Cargo ready. Board the freighter when you want to leave.':'Supply aboard. Walk into the bay for another crate.';
 }
}
const bayMouth=[[225,142],[297,98],[297,184],[225,224]];
function baySill(a){return 224-(a-225)*(40/72);}
function traceBayClip(points){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.closePath();ctx.clip();}
function paintDockActor(moving,t){
 if(driving||inCockpit)return;
 const alpha=bayDepth(x,y)*cockpitOpacity;
 if(alpha<=0)return;
 ctx.save();ctx.globalAlpha=alpha;
 if(x>=225&&x<=297&&y>=174&&y<=baySill(x)+1)traceBayClip(bayMouth);
 player(moving,t);ctx.restore();
}
function paintBayDelivery(t){
 if(bare||!feed)return;
 const {prop,at}=feed,u=Math.max(0,Math.min(1,(t-at)/720)),k=u*u*(3-2*u);
 ctx.save();traceBayClip([...bayMouth.slice(0,3),[334,213],[334,278],[218,278],bayMouth[3]]);
 ctx.globalAlpha=Math.min(1,u*6);ctx.drawImage(cargoPropImage(prop.image),...artRect(prop,-26*(1-k),-42*(1-k)));ctx.restore();
}
const stars=Array.from({length:94},(_,i)=>[((i*2017)%997)/997,((i*2879)%991)/991,(i%7+2)/18]);
// Independent, stable seeds break the old diagonal lattice. Keep depth in
// screen pixels so the dock camera's world zoom can't stretch the stars.
function dockStarHash(n){
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 n=Math.imul(n^(n>>>16),0x45d9f3b);
 return ((n^(n>>>16))>>>0)/4294967296;
}
const cargoStars=Array.from({length:122},(_,i)=>{
 const seed=i*7+391,weight=dockStarHash(seed+3),near=weight>.89;
 return {u:dockStarHash(seed),v:dockStarHash(seed+1),r:near?.68+.37*weight:.28+.42*weight,
  alpha:near?.55+.23*weight:.15+.30*weight,depth:near?.040:.019,pale:dockStarHash(seed+2)>.34};
});
let lookX=0;
const overlookRail=[[345,459],[366,483],[552,479],[601,443],[711,317],[809,205]];
function overlookX(y){
 if(y<overlookRail[0][0]||y>overlookRail.at(-1)[0])return null;
 for(let i=1;i<overlookRail.length;i++){const [a,x]=overlookRail[i-1],[b,z]=overlookRail[i];if(y<=b)return x+(z-x)*(y-a)/(b-a);}
 return null;
}
const sceneLamps={floor:null,ring:null},glowSprites=new Map();
function lampStamp(color){
 if(glowSprites.has(color))return glowSprites.get(color);
 const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d'),r=g.createRadialGradient(48,48,0,48,48,48);
 r.addColorStop(0,'rgba('+color+',.53)');r.addColorStop(.27,'rgba('+color+',.29)');r.addColorStop(.63,'rgba('+color+',.09)');r.addColorStop(1,'rgba('+color+',0)');
 g.fillStyle=r;g.fillRect(0,0,96,96);glowSprites.set(color,c);return c;
}
function localLamp(x,y,r,color,alpha=1,flat=1){
 ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=alpha;
 ctx.drawImage(lampStamp(color),x-r,y-r*flat,r*2,r*2*flat);ctx.restore();
}
function buildLightField(img,findSweeps=false){
 const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*img.naturalHeight/img.naturalWidth);
 const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,c.width,c.height);
 const pixels=g.getImageData(0,0,c.width,c.height),p=pixels.data;
 for(let i=0;i<p.length;i+=4){
  const [r,bg,b,a]=[p[i],p[i+1],p[i+2],p[i+3]];
  if(a>128&&r>220&&bg>127&&b>=46&&b<180&&r-bg>22&&bg-b>34){p[i]=255;p[i+1]=154;p[i+2]=56;p[i+3]=Math.min(255,95+(r-221)*5);}
  else if(a>128&&b>175&&bg>140&&bg-r>44&&b-r>53){p[i]=61;p[i+1]=205;p[i+2]=255;p[i+3]=Math.min(235,80+(b-175)*2);}
  else p[i+3]=0;
 }
 if(findSweeps){
  const bins=new Map();
  for(let y=4;y<c.height-4;y+=2)for(let x=4;x<c.width-4;x+=2){
   const i=(y*c.width+x)*4;if(p[i+3]<130)continue;
   const score=p[i+3]+.28*(p[i-8+3]+p[i+8+3]+p[i-c.width*8+3]+p[i+c.width*8+3]);
   const key=Math.floor(x/70)+','+Math.floor(y/104);
   if(score>(bins.get(key)?.score??0))bins.set(key,{x,y,score,col:p[i]>200?'255,174,80':'103,196,255'});
  }
  ringSweepAnchors=[];
  for(const {x,y,col} of [...bins.values()].sort((a,b)=>b.score-a.score)){
   if(ringSweepAnchors.every(([u,v])=>Math.hypot(u*c.width-x,v*c.height-y)>86))ringSweepAnchors.push([x/c.width,y/c.height,col]);
   if(ringSweepAnchors.length===7)break;
  }
 }
 g.putImageData(pixels,0,0);
 const out=document.createElement('canvas');out.width=c.width;out.height=c.height;const glow=out.getContext('2d');
 glow.filter='blur(7px)';glow.globalAlpha=.8;glow.drawImage(c,0,0);
 glow.filter='blur(2.6px)';glow.globalAlpha=.72;glow.drawImage(c,0,0);return out;
}
function drawLightField(field,x,y,w,h,amount){
 if(!field)return;
 ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=amount;ctx.drawImage(field,x,y,w,h);ctx.restore();
}
const railEmitters=[[389,185],[435,270],[503,340],[506,497],[494,576],[422,635],[341,714],[239,807],[181,925]];
let ringSweepAnchors=[];
function paintRotatingBeacon(x,y,t,phase,color,length,strength){
 const angle=phase+(motionPreference.matches?0:t/5700*Math.PI*2),endX=x+Math.cos(angle)*length,endY=y+Math.sin(angle)*length*.56;
 const sideX=-Math.sin(angle)*length*.20,sideY=Math.cos(angle)*length*.13;
 ctx.save();ctx.globalCompositeOperation='screen';
 const beam=ctx.createLinearGradient(x,y,endX,endY);
 beam.addColorStop(0,'rgba('+color+','+strength+')');
 beam.addColorStop(.45,'rgba('+color+','+(strength*.48)+')');
 beam.addColorStop(1,'rgba('+color+',0)');
 ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(endX+sideX,endY+sideY);ctx.quadraticCurveTo(endX,endY,endX-sideX,endY-sideY);ctx.closePath();ctx.fill();ctx.restore();
 localLamp(x,y,11,color,.54+Math.cos(angle)*.16,.80);
}
function paintRingPulses(x,y,w,h,t){
 ringSweepAnchors.forEach(([u,v,col],i)=>{
  const pulse=motionPreference.matches?.5:.5+.5*Math.sin(t/(6500+i*280)*Math.PI*2+i*2.15);
  const ax=x+u*w,ay=y+v*h;
  localLamp(ax,ay,19+21*pulse,col,.39+.21*pulse,.78);
  localLamp(ax,ay,7+4*pulse,col,.57+.12*pulse);
 });
}
// A visible rail-mounted work light casts a soft, directional pool onto the
// pad. Keep the beam off open space and below every interactive actor.
function paintCargoWorkLight(){
 ctx.save();
 ctx.beginPath();boundary.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.clip();
 ctx.globalCompositeOperation='screen';
 ctx.translate(376,420);ctx.rotate(-.52);ctx.scale(172,78);
 const pool=ctx.createRadialGradient(.18,0,.03,0,0,1);
 pool.addColorStop(0,'rgba(217,220,211,.29)');
 pool.addColorStop(.48,'rgba(184,191,188,.15)');
 pool.addColorStop(1,'rgba(166,178,176,0)');
 ctx.fillStyle=pool;ctx.fillRect(-1,-1,2,2);ctx.restore();
 ctx.save();ctx.translate(492,353);ctx.rotate(-.52);
 ctx.fillStyle='#34383a';ctx.fillRect(-22,-11,35,22);
 ctx.fillStyle='#8d908b';ctx.fillRect(-19,-9,25,3);
 ctx.fillStyle='#dce0d9';ctx.fillRect(-23,-8,6,16);
 ctx.restore();
 localLamp(469,365,22,'206,215,207',.34,.65);
}
// Grade the deck separately from props so fixtures and actor contrast remain
// readable. Dialogue, markers, and lights do not use either texture grade.
let cargoDeckTone=null;
function neutralizeSereinMetal(g,w,h,color=.34){
 const frame=g.getImageData(0,0,w,h),data=frame.data;
 for(let i=0;i<data.length;i+=4){
  if(!data[i+3])continue;
  const r=data[i],green=data[i+1],b=data[i+2],luma=.213*r+.715*green+.072*b;
  // Turn hot yellows into weathered ochre without losing the warning stripes.
  const hazard=r>130&&green>78&&r>b+33&&green>b+23&&green>r*.48;
  const keep=hazard?.56:color,level=hazard?luma*.92:luma;
  data[i]=level+(r-luma)*keep;
  data[i+1]=level+(green-luma)*keep-(hazard?5:0);
  data[i+2]=level+(b-luma)*keep;
 }
 g.putImageData(frame,0,0);
}
function makeCargoDeckTone(image){
 const plate=document.createElement('canvas');plate.width=image.naturalWidth;plate.height=image.naturalHeight;
 const tone=plate.getContext('2d');if(!tone)return null;
 const w=plate.width,h=plate.height;
 tone.drawImage(image,0,0);neutralizeSereinMetal(tone,w,h,.47);
 tone.globalCompositeOperation='source-atop';
 const shadow=tone.createLinearGradient(0,h*.06,w*.36,h);
 shadow.addColorStop(0,'rgba(28,29,30,.34)');
 shadow.addColorStop(.47,'rgba(17,18,19,.41)');
 shadow.addColorStop(1,'rgba(10,11,12,.49)');
 tone.fillStyle=shadow;tone.fillRect(0,0,w,h);
 const workLight=tone.createRadialGradient(w*.225,h*.155,w*.012,w*.225,h*.155,w*.17);
 workLight.addColorStop(0,'rgba(181,164,143,.11)');
 workLight.addColorStop(.54,'rgba(151,137,124,.05)');
 workLight.addColorStop(1,'rgba(151,137,124,0)');
 tone.fillStyle=workLight;tone.fillRect(0,0,w,h);
 return plate;
}
function paintDeckLamps(t){
 drawLightField(sceneLamps.floor,0,0,W,H,cargoMission?.24:.88);
 if(cargoMission){
  paintCargoWorkLight();
  for(const [a,b] of railEmitters){
   localLamp(a-3,b+10,18,'172,130,98',.15,.53);
   localLamp(a,b,8,'194,149,106',.27);
  }
  localLamp(262,182,45,'180,137,103',.16,.64);
  return;
 }
 for(const [i,[a,b]] of railEmitters.entries()){
  paintRotatingBeacon(a,b,t,i*1.97,'255,185,90',47,.48);
  localLamp(a-6,b+17,29,'255,159,68',.32,.61);
  localLamp(a,b,15,'255,188,77',.71);
  localLamp(a+2,b+20,10,'63,207,255',.34);
 }
 localLamp(262,182,33,'255,162,69',.30,.69);
}
function paintPropLights(p,dx=0,dy=0,rect=artRect(p,dx,dy)){
 const [l,t,w,h]=rect;
 if(p.id==='freighter'){
  localLamp(l+w*.55,t+h*.34,w*.27,'76,214,255',.25,.21);
  localLamp(l+w*.96,t+h*.23,16,'59,186,231',.17);
  localLamp(l+w*.96,t+h*.64,17,'63,212,255',.22);
 }else if(p.id==='terminal'){
  localLamp(l+w*.47,t+h*.28,15,'76,218,255',.52);
 }
}
let ringRender=null,stationDepthPlate=null,stationSharpPlate=null;
// Grade the station once at native resolution. Only a parked ship uses the
// low-resolution backdrop; launch draws the finished art without that pass.
function makeStationDepthPlate(image,scale){
 const plate=document.createElement('canvas');
 plate.width=Math.max(1,Math.round((image.naturalWidth||image.width)*scale));
 plate.height=Math.max(1,Math.round((image.naturalHeight||image.height)*scale));
 const g=plate.getContext('2d');
 g.imageSmoothingQuality='high';g.drawImage(image,0,0,plate.width,plate.height);
 if(scale===1)neutralizeSereinMetal(g,plate.width,plate.height,.70);
 g.globalCompositeOperation='source-atop';
 g.fillStyle=scale===1?'rgba(14,32,56,.24)':'rgba(12,23,40,.10)';
 g.fillRect(0,0,plate.width,plate.height);
 return plate;
}
function stationDepthMix(state,reduced){
 return state?0:reduced?.82:.69;
}
function paintStationDepth(bx,by,k,t){
 const image=(cargoMission&&stationSharpPlate)||(ringRender?.image??ring),soft=cargoMission?stationDepthPlate:null;
 const y=by-H*k*(ringRender?.top??0),w=W*k*(ringRender?.width??1),h=H*k*(ringRender?.height??1);
 const mix=soft?stationDepthMix(launchState,motionPreference.matches):0;
 ctx.drawImage(image,bx,y,w,h);
 if(mix){ctx.save();ctx.globalAlpha=mix;ctx.drawImage(soft,bx,y,w,h);ctx.restore();}
 drawLightField(sceneLamps.ring,bx,by,W*k,H*k,cargoMission?.12:.80);
 if(!cargoMission)paintRingPulses(bx,by,W*k,H*k,t);
}

function extendRingLayer(image){
 const iw=image.naturalWidth,ih=image.naturalHeight;
 if(iw!==1114||ih!==1412)return null;
 const padTop=160,padBottom=150,ow=2550,oh=ih+padTop+padBottom;
 const out=document.createElement('canvas');out.width=ow;out.height=oh;
 const g=out.getContext('2d',{willReadFrequently:true});
 g.drawImage(image,0,padTop);
 const source=g.getImageData(0,padTop,iw,ih).data;
 const result=g.getImageData(0,0,ow,oh),dst=result.data;
 const edges=new Int16Array(ih);
 for(let y=0;y<620;y++){
  let x=iw-1;while(x>700&&source[(y*iw+x)*4+3]<155)x--;
  edges[y]=x;
 }
 const smooth=u=>u*u*(3-2*u), clamp=u=>Math.max(0,Math.min(1,u));
 const curve=y=>895+.000606*y*y;
 for(let row=0;row<oh;row++){
  const y=row-padTop;
  if(y<12){
   const sy=Math.min(ih-1,Math.round(12+(12-y)*.72));
   dst.set(source.subarray(sy*iw*4,(sy+1)*iw*4),row*ow*4);
   continue;
  }
  if(y<578)continue;
  const yy=Math.min(y,ih-1), edge=Math.round(curve(y));
  const sy=Math.max(1,Math.round(578-(y-578)*.55)), left=Math.min(iw-1-68,edge-55);
  const sourceBase=sy*iw*4;
  for(let x=y>=ih?0:left;x<=Math.min(ow-1,edge+10);x++){
   const i=(row*ow+x)*4;
   const rimDist=edge-x;
   if(y>=ih&&x<left){const q=(yy*iw+x)*4;dst[i]=source[q];dst[i+1]=source[q+1];dst[i+2]=source[q+2];dst[i+3]=source[q+3];continue;}
   const sampleX=Math.max(0,Math.min(iw-1,edges[sy]-rimDist));
   const q=sourceBase+sampleX*4;
   const reflect=Math.max(0,Math.min(iw-1,x<iw?x:iw-1-Math.round((x-iw+1)*.44)));
   const k=(yy*iw+reflect)*4;
   const useRim=smooth(clamp((190-rimDist)/110));
   const mix=x>=iw?1:smooth(clamp((x-left)/(iw-left)));
   const a=source[q+3]*useRim+(rimDist>0?source[k+3]:0)*(1-useRim);
   for(let c=0;c<3;c++)dst[i+c]=dst[i+c]*(1-mix)+(source[q+c]*useRim+source[k+c]*(1-useRim))*mix;
   dst[i+3]=dst[i+3]*(1-mix)+a*mix;
  }
 }
 const skyEdge=new Uint16Array(oh);
 for(let row=0;row<oh;row++){
  let x=Math.min(ow-1,row-padTop<578?iw-1:Math.round(curve(row-padTop))+12);
  while(x>0&&dst[(row*ow+x)*4+3]<45)x--;
  skyEdge[row]=x;
 }
 g.putImageData(result,0,0);
 return {image:out,width:ow/iw,height:oh/ih,top:padTop/ih,skyEdge};
}
function paintDockSky(w,h,t,flightReveal,camX=0,camY=0){
 ctx.fillStyle=cargoMission?'#071325':'#050c18';ctx.fillRect(0,0,w,h);
 if(cargoMission){
  const still=motionPreference.matches,wrap=(v,size)=>(v%size+size)%size;
  for(const {u,v,r,alpha,depth,pale} of cargoStars){
   const x=wrap(u*w-(still?0:camX*depth),w),y=wrap(v*h-(still?0:camY*depth),h);
   ctx.fillStyle='rgba('+(pale?'190,216,248,':'221,225,233,')+alpha+')';
   ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  return;
 }
 const still=motionPreference.matches;
 for(const [i,[u,v,a]] of stars.entries()){
  const bright=i%6===0,level=Math.min(.94,a+flightReveal*(bright?.56:.26));
  const z=1+flightReveal*(bright?1.25:.5),span=w+12,dx=still?0:t*.001*(1.5+(i%3)*.55);
  ctx.fillStyle='rgba(207,231,255,'+level+')';ctx.fillRect((u*span+dx)%span-6,v*h,z,z);
 }
}
function paintRingMeteors(w,h,t,x,y,rw,rh){
 if(motionPreference.matches||launchState?.mode!=='hold'||!ringRender)return;
 const elapsed=Math.max(0,t-launchState.holdAt),edges=ringRender.skyEdge;
 const edgeAt=sy=>{
  const row=Math.max(0,Math.min(edges.length-1,Math.round((sy-y)/rh*1412+ringRender.top*1412)));
  return Math.max(8,Math.min(w,x+rw*edges[row]/1114+13));
 };
 ctx.save();ctx.beginPath();ctx.moveTo(edgeAt(0),0);
 for(let i=1;i<=28;i++){const sy=h*i/28;ctx.lineTo(edgeAt(sy),sy);}
 ctx.lineTo(w,h);ctx.lineTo(w,0);ctx.closePath();ctx.clip();
 const random=n=>{const p=Math.sin(n*391.734+.61)*43758.5453;return p-Math.floor(p);};
 for(const [i,[period,start]] of [[1350,0],[1820,490],[2300,960]].entries()){
  if(elapsed<start)continue;
  const tick=elapsed-start,beat=Math.floor(tick/period),seed=beat*11+i*149+1;
  const age=tick%period,life=635+random(seed+3)*375;
  if(age>life)continue;
  const u=age/life,py=h*(.073+.76*random(seed)),dy=(i%2?1:-1)*(15+random(seed+2)*30);
  const left=Math.max(edgeAt(py-32),edgeAt(py+42)),span=w-left-16;
  if(span<45)continue;
  const headX=left+span*(.04+.40*random(seed+1))+u*span*.40,headY=py+dy*u;
  const tail=Math.min(69,span*.34)*(0.55+.45*random(seed+4))*Math.min(1,u*6);
  const tailY=headY-(dy<0?-1:1)*tail*.28;
  const alpha=Math.sin(Math.PI*u)*(.48+.25*random(seed+5));
  const g=ctx.createLinearGradient(headX-tail,tailY,headX,headY);
  g.addColorStop(0,'rgba(137,191,247,0)');g.addColorStop(.72,'rgba(150,205,255,'+alpha*.4+')');g.addColorStop(1,'rgba(219,242,255,'+alpha+')');
  ctx.strokeStyle=g;ctx.lineWidth=i===1?1.0:1.45;
  ctx.beginPath();ctx.moveTo(headX-tail,tailY);ctx.lineTo(headX,headY);ctx.stroke();
  ctx.fillStyle='rgba(229,244,255,'+alpha+')';ctx.fillRect(headX-.75,headY-.75,1.5,1.5);
 }
 ctx.restore();
}
function paintSmokingWorker(p,rect,t){
 const [l,top,pw,height]=rect;
 const cigaretteOut=(t-workerSmokeIdleAt)%workerIdleCycle>=workerCigaretteOutAt&&cigaretteOutWorker.naturalWidth;
 const frame=cigaretteOut?cigaretteOutWorker:smokingWorker;
 ctx.drawImage(frame,l,top,pw*frame.naturalWidth/104,height);
 const x=l+pw*((cigaretteOut?122:80)/104),y=top+height*((cigaretteOut?125:56)/232)-.25;
 const phase=t/550,loft=25+2.5*Math.sin(phase*.73);
 ctx.save();
 for(let strand=0;strand<2;strand++){
  const g=ctx.createLinearGradient(x,y,x+4,y-loft);
  g.addColorStop(0,'rgba(213,223,231,'+(strand?.11:.45)+')');
  g.addColorStop(.24,'rgba(210,224,234,'+(strand?.19:.48)+')');
  g.addColorStop(.67,'rgba(185,212,227,'+(strand?.11:.25)+')');
  g.addColorStop(1,'rgba(184,213,229,0)');
  const sides=[[],[]];
  for(let i=0;i<=20;i++){
   const u=i/20;
   const wobble=Math.sin(u*6.7-phase+strand*.7)*5.5*u+Math.sin(u*13+phase*.61)*1.35*u;
   const sx=x+u*(4+strand*1.4)+wobble,sy=y-u*loft*(strand?.91:1);
   const spread=.28+u*(strand?4.2:2.15)+Math.sin(u*8+phase)*u*.42;
   sides[0].push([sx-spread,sy]);sides[1].push([sx+spread,sy]);
  }
  ctx.fillStyle=g;ctx.beginPath();
  [...sides[0],...sides[1].reverse()].forEach(([a,b],i)=>i?ctx.lineTo(a,b):ctx.moveTo(a,b));
  ctx.closePath();ctx.fill();
 }
 ctx.restore();
}
function paintCargoTarget(t,foreground){
 const active=!bare&&!launchState&&Boolean(held||driving?.load||workerPointing(t));
 if(!active)return;
 const {l,t:top,r,b}=loading,dx=r-l,dy=b-top;
 ctx.save();
 if(!foreground){
  ctx.fillStyle=cargoMission?'#54bccc25':'#3bdeff48';ctx.fillRect(l,top,dx,dy);ctx.restore();return;
 }
 const pulse=motionPreference.matches?.5:.5+.5*Math.sin(t/270);
 ctx.fillStyle='rgba(55,218,255,'+(cargoMission?.07+.025*pulse:.15+.045*pulse)+')';ctx.fillRect(l,top,dx,dy);
 ctx.lineJoin='round';ctx.setLineDash([8,5]);ctx.lineWidth=4.5;ctx.strokeStyle='#061926d9';ctx.strokeRect(l,top,dx,dy);
 ctx.lineWidth=2.35;ctx.strokeStyle='rgba(142,248,255,'+(.78+.2*pulse)+')';ctx.strokeRect(l,top,dx,dy);ctx.setLineDash([]);
 const {w,h,dpr}=view,[targetX,targetY]=projectDockPoint((l+r)/2,(top+b)/2);
 const sx=Math.max(63,Math.min(w-63,targetX)),sy=Math.max(46,Math.min(h-32,targetY));
 const clipped=Math.abs(targetX-sx)>1||Math.abs(targetY-sy)>1;
 const angle=clipped?Math.atan2(targetY-sy,targetX-sx):Math.PI/2;
 ctx.setTransform(dpr,0,0,dpr,0,0);
 const bx=sx,by=sy-(clipped?0:30+3*pulse);
 ctx.save();ctx.translate(bx,by);ctx.rotate(angle-Math.PI/2);
 ctx.fillStyle='#a7fbff';ctx.strokeStyle='#061926';ctx.lineWidth=3.5;
 ctx.beginPath();ctx.moveTo(-5,-16);ctx.lineTo(5,-16);ctx.lineTo(5,-5);ctx.lineTo(12,-5);ctx.lineTo(0,8);ctx.lineTo(-12,-5);ctx.lineTo(-5,-5);ctx.closePath();ctx.stroke();ctx.fill();
 ctx.restore();
 ctx.font='800 13px system-ui';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=4;ctx.strokeStyle='#061926';ctx.fillStyle='#d6feff';
 const label='LOAD HERE',labelY=clipped?Math.max(18,by-18):Math.max(18,by-20);
 ctx.strokeText(label,bx,labelY);ctx.fillText(label,bx,labelY);ctx.restore();
}
function draw(t){
 if(cargoSceneSuspended){last=t;requestAnimationFrame(draw);return;}
 const dt=Math.min(.032,(t-last)/1000||0);last=t;updateCockpit(t);tickLaunch(t);syncDockEngine(t);syncDockMusic();const px=x,py=y;const [dx,dy]=feed||inCockpit||cockpitPhase?[0,0]:direction(keys),speed=driving?105:held?SPEED*.5:SPEED;
 if(dx||dy){if(driving)stepDrive(x+dx*speed*dt,y+dy*speed*dt);else{if(free(x+dx*speed*dt,y))x+=dx*speed*dt;if(free(x,y+dy*speed*dt))y+=dy*speed*dt;}}
 else if(path.length){const [a,b]=path[0],s=speed*dt;const nx=x!==a?(Math.abs(a-x)<=s?a:x+Math.sign(a-x)*s):x,ny=x===a?(Math.abs(b-y)<=s?b:y+Math.sign(b-y)*s):y;if(driving?stepDrive(nx,ny):free(nx,ny)){x=nx;y=ny;if(x===a&&y===b)path.shift();}else path=[];}
 if(held&&(x!==px||y!==py)){held.prop.x=x+held.ox;held.prop.y=y+held.oy;canvas.dataset.moved=held.prop.id;queueWorkerTaunt(held.prop);tickWorkerGrunt(held.prop,t,dt);}
 if(boarding&&!path.length){finishBoard();if(boarding)boarding=null;}
 if(approach&&!path.length){finishGrip();if(approach)releaseCargo();}
 if(workerPending&&!path.length){workerPending=false;if(workerNear())talkToBayWorker();}
 supplyTick(t);
 const moving=x!==px||y!==py;if(moving){facing=pilotFacing(x-px,y-py);const before=walked;walked+=Math.abs(x-px)+Math.abs(y-py);if(!driving&&crossedBootContact(before,walked))playBootStep();idleAt=null;}else{walked=0;if(idleAt===null){idleAt=t;diagonal=Math.random()<.5?-1:1;}}
 const {w,h,dpr}=view,flightReveal=launchState?easeLaunch(Math.min(1,launchState.dx/holdDistance)):0;
 const s=view.s*(1-.12*flightReveal),camY=Math.max(0,Math.min(Math.max(0,H-h/s),y-h/s*.53-115*flightReveal));
 const baseX=Math.max(0,215-w/s*.43);
 const edgeX=overlookX(y),raw=edgeX===null?0:Math.max(0,Math.min(1,(x-(edgeX-96))/73));
 const reveal=raw*raw*(3-2*raw);
 const keepPlayer=Math.max(0,x-baseX-w/s*.23);
 const wish=launchState?Math.max(0,props[0].feet[0]+launchState.dx-w/s*(.50+.075*flightReveal)-baseX):motionPreference.matches?0:reveal*Math.min(235,w/s*.42,keepPlayer);
 lookX+=(wish-lookX)*(1-Math.exp(-dt*2.4));
 const departure=launchState?.mode==='out'&&!motionPreference.matches?launchState.dx:0;
 const bankIn=easeLaunch(Math.max(0,Math.min(1,(departure-24)/122)));
 const bankOut=1-easeLaunch(Math.max(0,Math.min(1,(departure-190)/255)));
 view.tilt+=(.0207*bankIn*bankOut-view.tilt)*(1-Math.exp(-dt*2.5));
 const camX=baseX+lookX;
 canvas.dataset.lookX=lookX.toFixed(1);
 view.ox=-camX*s;view.oy=-camY*s+Math.max(0,(h-H*s)/2);view.drawScale=s;
 const k=1/PLATFORM_SCALE;
 const bx=(camX+w/(2*s))*(1-k)+camX*.14*k,by=(camY+h/(2*s))*(1-k)+camY*.14*k;
 ctx.setTransform(dpr,0,0,dpr,0,0);paintDockSky(w,h,t,flightReveal,camX,camY);
 if(!cargoMission)paintRingMeteors(w,h,t,view.ox+bx*s,view.oy+by*s,W*k*s,H*k*s);
 if(Math.abs(view.tilt)>.00001){ctx.translate(w*.5,h*.55);ctx.rotate(view.tilt);ctx.translate(-w*.5,-h*.55);}
 ctx.translate(view.ox,view.oy);ctx.scale(s,s);ctx.imageSmoothingQuality='high';paintStationDepth(bx,by,k,t);ctx.drawImage(cargoDeckTone??floor,0,0,W,H);paintDeckLamps(t);paintPadWash(t);paintBayDelivery(t);
 paintCargoTarget(t,false);
 if(path.length){ctx.strokeStyle='#a9efffaf';ctx.lineWidth=2;ctx.beginPath();ctx.arc(...path.at(-1),8,0,2*Math.PI);ctx.stroke();}
 const live=bare?[]:launchState?props.filter(p=>p!==props[0]):props;
 if(!bare)for(const p of props){if(p.loading||(launchState&&p===props[0]))continue;const [a,b,ew,eh]=box(p);ctx.fillStyle='#07111c55';ctx.beginPath();ctx.ellipse(a+ew/2,b+eh*.6,ew*.58,eh*.59,0,0,2*Math.PI);ctx.fill();}
 for(const p of [...live,null].sort((a,b)=>(a?feet(a):y)-(b?feet(b):y))){
  if(!p){paintDockActor(moving,t);continue;}
  if(p===forklift){drivePaint(p);continue;}
  if(selected===p){ctx.strokeStyle=cargoMission?'#c4a37f':'#ffd16c';ctx.lineWidth=2;const [a,b,ew,eh]=box(p);ctx.strokeRect(a-3,b-3,ew+6,eh+6);}
  if(loadingProp?.prop===p){const u=Math.min(1,(t-loadingProp.at)/450);ctx.save();ctx.globalAlpha=1-u;ctx.drawImage(cargoPropImage(p.image),...artRect(p,0,16*u));ctx.restore();}else {if(p===props[0]){const impact=landingDeflection(t),rect=artRect(p,0,impact);paintFreighter(rect,1,impact);paintPropLights(p,0,impact,rect);}else{const rect=artRect(p),smoking=p===bayWorker&&workerSmoking(t)&&smokingWorker.naturalWidth,pointing=p===bayWorker&&workerPointing(t)&&pointingWorker.naturalWidth;
 if(pointing){const pw=rect[3]*pointingWorker.naturalWidth/pointingWorker.naturalHeight;ctx.drawImage(pointingWorker,p.feet[0]-pw*.345,rect[1],pw,rect[3]);}else if(smoking){paintSmokingWorker(p,rect,t);}else if(p===bayWorker&&workerBlinking(t)&&blinkWorker.naturalWidth){ctx.drawImage(blinkWorker,...rect);}else if(p===bayWorker&&workerLooksDown(t)&&southWorker.naturalWidth){ctx.drawImage(southWorker,...rect);}else if(p.flipX){ctx.save();ctx.translate(rect[0]+rect[2],rect[1]);ctx.scale(-1,1);ctx.drawImage(p===bayWorker?p.image:cargoPropImage(p.image),0,0,rect[2],rect[3]);ctx.restore();}else ctx.drawImage(p===bayWorker?p.image:cargoPropImage(p.image),...rect);paintPropLights(p);}}
 }
 paintLaunchedShip(t);paintCargoTarget(t,true);
 if(!bare&&t-strutVaporAt<strutVaporMs)paintStrutAir(t,artRect(props[0]));
 canvas.dataset.feet=Math.round(x)+','+Math.round(y);canvas.dataset.shipOccludes=String(!bare&&y<feet(props[0])&&x>props[0].x&&x<props[0].x+props[0].rect[2]&&y>props[0].y);
 updateWorkerMessage(t);updateWorkerArrival(t);updateWorkerTaunt(t);updateDockSoundButton();updateBoardCue();requestAnimationFrame(draw);
}
canvas.addEventListener('pointerdown',e=>{if(!ready||feed||e.button!==0)return;const b=canvas.getBoundingClientRect(),[tx,ty]=unprojectDockPoint(e.clientX-b.left,e.clientY-b.top);
 if(driving){
  const cargo=props.find(p=>p.movable&&!p.staysOnDeck&&!p.loading&&hitsArt(p,tx,ty));
  if(cargo){operateLift(cargo);return;}
  path=route(x,y,tx,ty);status.textContent=path.length?driveHint:'Not enough room to drive that way.';canvas.focus({preventScroll:true});return;
 }
 if(inCockpit||cockpitPhase)return;
 workerPending=false;workerUntil=0;workerClock=null;
 if(!held&&!bare&&bayWorker&&hitsArt(bayWorker,tx,ty)){talkToBayWorker();canvas.focus({preventScroll:true});return;}
 if(!held&&!bare&&canopyHit(tx,ty)){enterCockpit(tx,ty);return;}
 if(boarding)boarding=null;
 if(!held&&!bare&&hitsArt(forklift,tx,ty)){if(approach)releaseCargo();beginBoard();canvas.focus({preventScroll:true});return;}
 if(held&&cargoMission&&!held.prop.staysOnDeck&&tx>=loading.l&&tx<=loading.r&&ty>=loading.t&&ty<=loading.b){routeHeldCargo();return;}
 if(held&&hitsArt(held.prop,tx,ty)){releaseCargo();return;}
 if(approach)releaseCargo();
 if(!held&&!bare&&tx>=hatch.x-4&&tx<=hatch.x+hatch.w+10&&ty>=hatch.y&&ty<=hatch.y+hatch.h){enterBay();return;}
 const item=!bare&&!held&&[...props].reverse().find(p=>p.movable&&!p.loading&&hitsArt(p,tx,ty));
 if(item){startGrip(item);canvas.focus({preventScroll:true});return;}
 path=route(x,y,tx,ty);status.textContent=path.length?(held?'Holding cargo · walk to move it · Release to let go':hint):(held?'Not enough room for you and the cargo that way.':'No clear path · try a clear spot inside the railing');canvas.focus({preventScroll:true});
});
window.addEventListener('keydown',e=>{if(cockpitPhase){if(e.key==='Escape'&&cockpitPhase.mode==='enter'){e.preventDefault();exitCockpit();}return;}if(inCockpit){if(e.key==='Escape'||e.key.toLowerCase()==='e'){e.preventDefault();exitCockpit();}return;}if(driving&&(e.key==='Escape'||e.key.toLowerCase()==='e')){e.preventDefault();if(e.repeat)return;if(e.key==='Escape')endDrive();else operateLift();return;}if(e.key==='Escape'||((held||approach)&&e.key.toLowerCase()==='e')){releaseCargo();return;}const k=e.key.length===1?e.key.toLowerCase():e.key;if(!ready||e.altKey||e.ctrlKey||e.metaKey||!Object.hasOwn(motion,k)||document.activeElement?.id==='back')return;e.preventDefault();boarding=null;if(approach)releaseCargo();keys.add(k);path=[];workerPending=false;workerUntil=0;workerClock=null;});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',()=>keys.clear());document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});
document.querySelector('#show').onclick=e=>{if(launchState)return;if(inCockpit||cockpitPhase)exitCockpit(true);if(driving&&!endDrive())return;boarding=null;if(held||approach)releaseCargo();bare=!bare;selected=null;e.currentTarget.setAttribute('aria-pressed',bare);refresh();if(!free(x,y)){x=219;y=628;}status.textContent=bare?'Bare deck: check the floor beneath all nine props.':hint;};
document.querySelector('#reset').onclick=()=>{stopWorkerVoice();stopWorkerTaunt(true);workerUntil=0;workerClock=null;workerPending=false;workerSmokeIdleAt=null;view.tilt=0;touchdownAt=strutVaporAt=-Infinity;clearLaunch();if(inCockpit||cockpitPhase)exitCockpit(true);endDrive(true);boarding=null;delete forklift.driveFace;delete forklift.rollDistance;if(held||approach)releaseCargo();props.splice(0,props.length,...originalProps);for(const p of props){[p.x,p.y]=p.home;delete p.loading;}feed=null;loadingProp=null;loaded=0;supplySerial=0;bayVisited=false;delete canvas.dataset.spawned;updateLoadCount();x=219;y=628;lookX=0;selected=null;delete canvas.dataset.moved;refresh();status.textContent=hint;};
Promise.all([floor,ring,walker,...forkViews,...props.map(p=>p.image)].map(p=>p.decode())).then(()=>{freighterLayers=window.SereinAssets.makeFreighterLayers(props[0].image);try{if(cargoMission)cargoDeckTone=makeCargoDeckTone(floor);sceneLamps.floor=buildLightField(floor);sceneLamps.ring=buildLightField(ring,true);ringRender=extendRingLayer(ring);if(cargoMission){stationSharpPlate=makeStationDepthPlate(ringRender?.image??ring,1);stationDepthPlate=makeStationDepthPlate(stationSharpPlate,.31);}}catch{}resize();new ResizeObserver(resize).observe(canvas);refresh();ready=true;canvas.dataset.ready='true';status.textContent=cargoMission?'Tap each crate to grab it by hand, move it behind the freighter, then board the cockpit.':hint;cargoSignal('ready');requestAnimationFrame(draw);}).catch(()=>{status.textContent='Dock art did not load. Refresh and try again.';cargoSignal('failed');});
})();
