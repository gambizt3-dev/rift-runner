'use strict';
((root)=>{
const W=480,H=800,GOAL=4,SCOUT=12,BOSS=150,SHIELD=72;
const tech=root.RiftShieldTech,dome=Object.freeze({rx:168,ry:80});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sq=(a,b,x,y)=>(a-x)**2+(b-y)**2;
function random(seed){return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);}
function build(count,seed=47031){
 let rand=random(seed),id=0;
 const s={t:0,time:0,phase:'field',kills:0,players:Array.from({length:count},(_,i)=>({id:i,x:count===1?240:170+140*i,y:680,hp:72,cd:0,hit:0,show:0})),rocks:[],shots:[],smoke:[],spark:[],enemy:null};
 let rockAt=.5,scoutAt=2.3,warning=0,pass=0;
 const entity=(x,y)=>({id:++id,x,y});
 const shot=(x,y,vx,vy,k,d)=>{if(s.shots.length<68)s.shots.push({...entity(x,y),vx,vy,k,d});};
 const spark=(x,y,k)=>{if(s.spark.length<16)s.spark.push({...entity(x,y),k,t:s.t});};
 const strike=(p,damage)=>{if(p.hp<=0||p.hit>s.t)return;
  if(p.shieldUntil>s.t){if(!(p.shieldFxAt>s.t)){p.shieldFxAt=s.t+.18;spark(p.x,p.y,'guard');}return;}
  p.hp=Math.max(0,p.hp-damage);p.hit=s.t+.60;spark(p.x,p.y,p.hp?'hit':'blast');};
 const asteroid=()=>{const r=13+rand()*26,x=25+rand()*(W-50);s.rocks.push({...entity(x,-48),r,a:rand()*7,vy:31+rand()*20,vx:(rand()-.5)*14,spin:(rand()-.5)*.65});};
 const vertical=(q,k,d)=>shot(q.x,q.y-19,0,-535,k,d);
 const closest=(x,y)=>s.players.filter(p=>p.hp>0).sort((a,b)=>sq(a.x,a.y,x,y)-sq(b.x,b.y,x,y))[0];
 function step(dt,input=[]){
  dt=clamp(dt,0,.05);s.t+=dt;s.time+=dt;
  if(s.phase==='victory'||s.phase==='defeat'){
   s.spark=s.spark.filter(v=>s.t-v.t<.75);s.smoke=s.smoke.filter(v=>s.t-v.t<15);return s;
  }
  for(const p of s.players){
   if(!p.hp)continue;
   const i=input[p.id];if(!i)continue;
   if(s.players.length===1&&i.shield===true&&s.t>=(p.shieldReadyAt??0)){p.shieldUntil=s.t+2.2;p.shieldReadyAt=s.t+8.2;}
   if(Number.isFinite(i.x)&&Number.isFinite(i.y)){
    const dx=clamp(i.x,22,W-22)-p.x,dy=clamp(i.y,135,H-26)-p.y,gap=Math.hypot(dx,dy),f=gap?Math.min(1,270*dt/gap):0;
    p.x+=dx*f;p.y+=dy*f;
   }
   const boost=i.thrust===true;
   p.shiftSpeed=boost?Math.min(170,(p.shiftSpeed??0)+680*dt):(p.shiftSpeed??0)*Math.exp(-5.5*dt);
   if(p.shiftSpeed>1)p.y=Math.max(135,p.y-p.shiftSpeed*dt);else p.shiftSpeed=0;
   if(p.burst?.left&&s.t>=p.burst.next){
    const q=p.burst;
    vertical(p,q.kinetic?'kinetic':'laser',q.kinetic?3:2);p.show=s.t+.085;
    if(--q.left)q.next=s.t+.055;else p.burst=null;
   }
   if(i.f&&p.cd<=s.t&&!p.burst){
    const kinetic=i.k===1,burst=s.players.length===1&&i.burst===true;
    vertical(p,kinetic?'kinetic':'laser',burst?(kinetic?3:2):(kinetic?6:4));
    if(burst)p.burst={kinetic,left:2,next:s.t+.055};
    p.cd=s.t+(burst?(kinetic?.43:.34):(kinetic?.20:.135));p.show=s.t+.085;
   }
  }
  if(s.phase==='field'){
   if(s.t>=rockAt){asteroid();rockAt=s.t+.95+rand()*.58;}
   if(!s.enemy&&s.t>=scoutAt){
    const x=100+rand()*(W-200);
    s.enemy={...entity(x,-31),anchor:x,hp:SCOUT,max:SCOUT,born:s.t,fire:s.t+2.4,type:'scout',hit:0};
   }
   if(s.enemy){
    const e=s.enemy,age=s.t-e.born;e.y=-31+age*51;e.x=e.anchor+Math.sin(age*1.05+pass)*42;
    if(e.y>52&&s.t>=e.fire){const p=closest(e.x,e.y);if(p){const angle=Math.atan2(p.y-e.y,p.x-e.x);shot(e.x,e.y+14,Math.cos(angle)*145,Math.abs(Math.sin(angle))*145,'enemy',7);}e.fire=s.t+2.7;}
    if(e.y>H+44){s.enemy=null;scoutAt=s.t+1.6;pass++;}
   }
  }else if(s.phase==='jump'&&s.time>=2.1){
   s.phase='boss';s.time=0;s.rocks=[];s.shots=[];
   for(const p of s.players)if(p.hp)p.hp=Math.min(72,p.hp+20);
   const max=s.players.length===2?BOSS:105,shield=s.players.length===2?SHIELD:54;
   s.enemy={...entity(240,72),type:'boss',hp:max,max,shield,maxShield:shield,born:s.t,fire:s.t+3.2,hit:0,shieldHit:0,breakAt:-4,recharge:s.t+4};
  }
  if(s.phase==='boss'&&s.enemy){
   const e=s.enemy;
   e.x=240+Math.sin(s.time*.39)*72;e.y=76+Math.min(84,s.time*32)+Math.sin(s.time*.53)*8;
   for(const p of s.players)if(((p.x-e.x)/142)**2+((p.y-e.y)/65)**2<1)strike(p,14);
   if(s.t>=e.recharge&&e.shield>0)e.shield=Math.min(e.maxShield,e.shield+3.2*dt);
   if(e.shield<=0&&s.t>=e.recharge+6)e.shield=Math.min(e.maxShield,Math.max(1,e.maxShield*.44));
   e.charge=clamp(1-(e.fire-s.t)/.93,0,1);
   if(s.t>=e.fire){
    e.fire=s.t+(e.hp<e.max*.42?2.15:2.9);
    const p=closest(e.x,e.y);
    if(p){
     const angle=Math.atan2(Math.max(140,p.y-e.y),p.x-e.x);
     for(let j=-2;j<=2;j++){const a=angle+j*.19;shot(e.x+j*15,e.y+38,Math.cos(a)*210,Math.sin(a)*210,'cannon',13);}
     for(const x of [e.x-89,e.x+89])s.smoke.push({...entity(x,e.y+36),t:s.t});
     spark(e.x,e.y+41,'muzzle');
    }
   }
  }
  for(const r of s.rocks){
   r.x+=r.vx*dt;r.y+=r.vy*dt;r.a+=r.spin*dt;
   for(const p of s.players)if(sq(p.x,p.y,r.x,r.y)<(r.r+11)**2){strike(p,11);r.y=H+75;}
  }
  s.rocks=s.rocks.filter(r=>r.y<H+70).slice(0,24);
  for(const b of s.shots){
   b.x+=b.vx*dt;b.y+=b.vy*dt;
   if(b.k==='enemy'||b.k==='cannon'){for(const p of s.players)if(p.hp&&sq(p.x,p.y,b.x,b.y)<(b.k==='cannon'?19:15)**2){strike(p,b.d);b.dead=true;break;}continue;}
   if(s.rocks.some(r=>sq(r.x,r.y,b.x,b.y)<(r.r*.78)**2)){b.dead=true;continue;}
   const e=s.enemy;
   if(e?.type==='boss'&&e.hp>0&&e.shield>0&&!b.pierced){
    const dx=b.vx*dt,dy=b.vy*dt;
    const entry=tech?.boundaryEntry?tech.boundaryEntry(e,dome,b.x-dx,b.y-dy,dx,dy):
     ((b.x-e.x)/dome.rx)**2+((b.y-e.y)/dome.ry)**2<1?1:null;
    if(entry!==null){
     const kinetic=b.k==='kinetic',d=kinetic?b.d:1.5;
     const result=tech?.resolveHit?.(e.shield,d,kinetic)??{hp:Math.max(0,e.shield-d),depleted:e.shield<=d,through:kinetic?Math.max(0,d-e.shield):0};
     e.shield=result.hp;e.shieldHit=s.t+.28;e.recharge=s.t+3.3;
     spark(b.x-dx*(1-entry),b.y-dy*(1-entry),result.depleted?(result.through?'breach':'break'):'shield');
     if(result.depleted)e.breakAt=s.t;
     if(!result.through){b.dead=true;continue;}
     b.d=result.through;b.pierced=true;
    }
   }
   if(e&&e.hp>0&&(e.type==='boss'?((b.x-e.x)/138)**2+((b.y-e.y)/53)**2<1:sq(e.x,e.y,b.x,b.y)<25**2)){
    b.dead=true;e.hp=Math.max(0,e.hp-b.d);e.hit=s.t+.14;spark(b.x,b.y,'hit');
    if(!e.hp){
     spark(e.x,e.y,'blast');s.enemy=null;
     if(e.type==='boss'){s.phase='victory';s.time=0;break;}
     s.kills++;pass++;
     if(s.kills===GOAL){s.phase='jump';s.time=0;s.shots=[];}else scoutAt=s.t+1.7;
    }
   }
  }
  s.shots=s.shots.filter(b=>!b.dead&&b.y>-38&&b.y<H+38&&b.x>-38&&b.x<W+38);
  s.spark=s.spark.filter(v=>s.t-v.t<.75);s.smoke=s.smoke.filter(v=>s.t-v.t<15).slice(-20);
  if(s.phase!=='victory'&&s.players.every(p=>p.hp<=0)){s.phase='defeat';s.time=0;}
  return s;
 }
 const n=v=>Math.round(v*10)/10, point=q=>[q.id,n(q.x),n(q.y)];
 function snapshot(){
  const e=s.enemy;
  return {t:n(s.t*10)/10,q:s.phase,k:s.kills,p:s.players.map(p=>[...point(p),p.hp,p.hit>s.t?1:0,p.show>s.t?1:0,p.shieldUntil>s.t?1:0,Math.max(0,Math.ceil((p.shieldReadyAt??0)-s.t))]),
   r:s.rocks.map(r=>[...point(r),n(r.r),n(r.a)]),b:s.shots.map(b=>[...point(b),b.k,Math.round(b.vx),Math.round(b.vy)]),
   e:e?[...point(e),e.type,n(e.hp),e.max,n(e.shield??0),e.maxShield??0,n(e.charge??0),e.shieldHit>s.t?1:0,e.hit>s.t?1:0]:null,
   m:s.smoke.map(a=>[...point(a),n(a.t*10)/10]),f:s.spark.map(a=>[...point(a),a.k,n(a.t*10)/10])};
 }
 return {state:s,step,snapshot};
}
const stageNames={field:'01 · Asteroid field',jump:'02 · Crossing the sector gate',boss:'02 · Red Grin',victory:'Mission complete',defeat:'Fighters lost'};
function mount({link=null,serial=1,solo=false,onExit=()=>{},exitLabel='Main menu'}={}){
 const host=solo||link?.isHost(),sim=host?build(solo?1:2,47031+serial*293):null;
 const base=new URL('.',document.currentScript?.src||location.href);
 const img=(file)=>{const a=new Image();a.src=new URL(file,base).href;return a;};
 const sky=img('red-grin-sortie-space.webp'),player=img('fighter-winged.png'),alien=img('vandul-ship.webp'),boss=img('crosswind-red-grin.webp');
 const wreck=img('rift-3-wreck-parts.webp'),wrecked=new Map(),damageArt=new Map();
 const spec=root.RiftFighters?.get('rift-fighter')?.flightDamage;
 for(const path of [spec?.semi,spec?.medium])if(path)damageArt.set(path,img(path));
 const shell=document.createElement('section');shell.className='grin-sortie';shell.innerHTML='<header><div><small>PEGASUS FLIGHT OPERATIONS</small><strong id="grin-stage"></strong><span id="grin-objective"></span></div><button id="grin-return" type="button">Battle Fleet Map</button></header><div class="grin-flight"><canvas width="480" height="800" tabindex="0" aria-label="Red Grin mission battle map"></canvas><div class="grin-banner" hidden></div></div><footer><span id="grin-controls">Drag to fly · Hold FIRE</span><button id="grin-shield" type="button" hidden>Shield</button><button id="grin-weapon" type="button">Ballistic</button><button id="grin-fire" type="button">FIRE</button></footer>';
 document.body.append(shell);const savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
 const get=id=>shell.querySelector('#'+id),c=shell.querySelector('canvas'),g=c.getContext('2d'),banner=shell.querySelector('.grin-banner');
 let shieldPose={};
 const shieldFx=tech&&root.RiftShipDefinitions?tech.createVisuals(g,root.RiftShipDefinitions.shieldRules,root.matchMedia?.('(prefers-reduced-motion: reduce)')):null;
 if(solo)get('grin-return').textContent=exitLabel;
 const index=host?0:1,input={x:host?(solo?240:170):310,y:680,f:false,k:1},keys=new Set(),stars=[];
 const rng=random(557);for(let i=0;i<98;i++)stars.push([rng()*W,rng()*H,rng()*1.32+.25,.28+rng()*.62]);
 let raf,closed=false,last=performance.now(),lastNet=0, view=null,localFire=false,drag=null,back=null,display=new Map();
 let musicContext=null,musicVoice=null;
 const musicTracks={
  flight:{src:'./normal-flight-theme.m4a',min:125,max:135,volume:.15,offset:0},
  boss:{src:'./boss-battle-theme.m4a',min:110,max:125,volume:.20,offset:0}
 };
 function sortieSoundAllowed(){try{return localStorage.getItem('rift-runner.sound.v1')!=='off';}catch{return true;}}
 function sortieMusicUnlock(event){
  if(closed||!event.isTrusted||!sortieSoundAllowed())return;
  try{
   const Ctx=root.AudioContext||root.webkitAudioContext;
   if(!Ctx)return;
   musicContext??=new Ctx();
   if(musicContext.state!=='running')musicContext.resume().catch(()=>{});
   for(const track of Object.values(musicTracks)){
    if(track.buffer||track.loading)continue;
    track.loading=true;
    fetch(track.src).then(r=>r.ok?r.arrayBuffer():null).then(bytes=>!closed&&bytes?.byteLength?musicContext.decodeAudioData(bytes):null)
     .then(buffer=>{if(buffer?.duration>track.min&&buffer.duration<track.max)track.buffer=buffer;})
     .catch(()=>{}).finally(()=>{track.loading=false;});
   }
  }catch{}
 }
 function stopSortieMusic(fade=0){
  const voice=musicVoice;musicVoice=null;if(!voice)return;
  const t=musicContext.currentTime;
  voice.track.offset=(voice.offset+Math.max(0,t-voice.started))%voice.track.buffer.duration;
  try{voice.level.gain.cancelScheduledValues(t);voice.level.gain.setTargetAtTime(0,t,.10);voice.source.stop(t+fade);}catch{}
 }
 function syncSortieMusic(name){
  if(!name||document.hidden||!sortieSoundAllowed()){if(musicVoice)stopSortieMusic(name?0:.5);return;}
  const track=musicTracks[name];
  if(musicVoice?.track===track||!track.buffer||musicContext?.state!=='running')return;
  stopSortieMusic(.48);
  try{
   const source=musicContext.createBufferSource(),level=musicContext.createGain(),t=musicContext.currentTime,offset=track.offset;
   source.buffer=track.buffer;source.loop=true;source.connect(level);level.connect(musicContext.destination);
   level.gain.setValueAtTime(0,t);level.gain.linearRampToValueAtTime(track.volume,t+.42);
   source.onended=()=>{source.disconnect();level.disconnect();};
   source.start(t,offset);musicVoice={source,level,track,offset,started:t};
  }catch{}
 }
 const sortieMusicVisibility=()=>{if(document.hidden){stopSortieMusic();shiftCodes.clear();}};
 window.addEventListener('pointerdown',sortieMusicUnlock,true);window.addEventListener('keydown',sortieMusicUnlock,true);
 document.addEventListener('visibilitychange',sortieMusicVisibility);
 function destroy(){if(closed)return;closed=true;stopSortieMusic();musicContext?.close().catch(()=>{});window.removeEventListener('pointerdown',sortieMusicUnlock,true);window.removeEventListener('keydown',sortieMusicUnlock,true);document.removeEventListener('visibilitychange',sortieMusicVisibility);cancelAnimationFrame(raf);window.removeEventListener('keydown',key,true);window.removeEventListener('keyup',key,true);window.removeEventListener('blur',blur);document.body.style.overflow=savedOverflow;shell.remove();}
 function exit(){const end=view?.q??'failed';destroy();onExit(end);}
 get('grin-return').onclick=exit;
 const shieldButton=get('grin-shield');shieldButton.hidden=!solo;
 shieldButton.onclick=e=>{if(solo&&e.isTrusted)input.shield=true;};
 const burstMode=[false,false];let weaponTap=null;
 const setWeapon=(slot=input.k?0:1)=>{input.k=slot;input.burst=solo&&burstMode[slot];get('grin-weapon').textContent=(input.k?'Ballistic':'Laser')+(input.burst?' · Burst':'');};
 const weaponKey=(k,now)=>{
  const slot=k==='q'?1:0;
  if(weaponTap?.key===k&&now-weaponTap.at<=330){burstMode[slot]=!burstMode[slot];weaponTap=null;}
  else weaponTap={key:k,at:now};
  setWeapon(slot);
 };
 get('grin-weapon').onclick=()=>{weaponTap=null;setWeapon();};
 const fire=get('grin-fire');
 fire.onpointerdown=e=>{e.preventDefault();localFire=true;fire.setPointerCapture(e.pointerId);fire.dataset.on='true';};
 const off=()=>{localFire=false;delete fire.dataset.on;};
 fire.onlostpointercapture=fire.onpointerup=fire.onpointercancel=off;
 function aim(e){const r=c.getBoundingClientRect();input.x=clamp((e.clientX-r.left)/r.width*W,22,W-22);input.y=clamp((e.clientY-r.top)/r.height*H-14,135,H-26);}
 c.onpointerdown=e=>{e.preventDefault();drag=e.pointerId;c.setPointerCapture(drag);aim(e);};
 c.onpointermove=e=>{if(e.pointerId===drag)aim(e);};
 c.onlostpointercapture=c.onpointerup=c.onpointercancel=()=>{drag=null;};
 function blur(){keys.clear();shiftCodes.clear();weaponTap=null;off();}
 const shiftCodes=new Set();let shiftCoastUntil=0;
 if(solo)get('grin-controls').textContent='Shift: thrust · Q/E: weapons · Double-tap Q or E: burst · R: shield · Space: fire';
 const moveKeys={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1],a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]};
 function key(e){
  if(solo&&(e.code==='ShiftLeft'||e.code==='ShiftRight'||e.key==='Shift')){
   const code=e.code||e.key;if(e.type==='keyup')shiftCodes.delete(code);else if(!e.ctrlKey&&!e.metaKey&&!e.altKey)shiftCodes.add(code);
   return;
  }
  const k=e.key.length===1?e.key.toLowerCase():e.key;
  if(!Object.hasOwn(moveKeys,k)&&![' ','q'].includes(k)&&!(solo&&(k==='e'||k==='r')))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.type==='keyup')keys.delete(k);else{keys.add(k);if(!e.repeat&&solo&&k==='r')input.shield=true;else if(!e.repeat&&(k==='q'||solo&&k==='e')){if(solo)weaponKey(k,performance.now());else setWeapon();}}
 }
 window.addEventListener('keydown',key,true);window.addEventListener('keyup',key,true);window.addEventListener('blur',blur);
 const ready=a=>a?.complete&&a.naturalWidth;
 function sprite(a,x,y,w,h,angle,fill){
  g.save();g.translate(x,y);g.rotate(angle);
  if(ready(a)){const h2=Math.min(h,w*a.naturalHeight/a.naturalWidth),w2=Math.min(w,h*a.naturalWidth/a.naturalHeight);g.drawImage(a,-w2/2,-h2/2,w2,h2);}
  else{g.fillStyle=fill;g.beginPath();g.moveTo(0,-h/2);g.lineTo(w/2,h/2);g.lineTo(0,h*.25);g.lineTo(-w/2,h/2);g.closePath();g.fill();}
  g.restore();
 }
 function circle(x,y,r,fill){g.fillStyle=fill;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
 function glow(x,y,r,core,edge='transparent'){
  const p=g.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,core);p.addColorStop(1,edge);circle(x,y,r,p);
 }
 function hex(x,y,r,color,w=1.7){g.strokeStyle=color;g.lineWidth=w;g.beginPath();for(let i=0;i<6;i++){const a=Math.PI*i/3+Math.PI/6;g.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);}g.closePath();g.stroke();}
 function point(a,tag,dt){const key=tag+a[0];let v=display.get(key);const fresh=!v;if(fresh){v=[a[1],a[2],0];display.set(key,v);}const f=1-Math.exp(-dt*(host?55:20));v[0]+=(a[1]-v[0])*f;v[1]+=(a[2]-v[1])*f;v[2]=last;return v;}
 function paint(v,dt,waiting){
  const t=v?.t??0,isBoss=v?.q==='boss'||v?.q==='victory';
  g.fillStyle='#080b18';g.fillRect(0,0,W,H);
  if(ready(sky)){const shift=t*(isBoss?12:32),i=Math.floor(shift/H),y=shift%H;for(const [j,py] of [[i,y],[i+1,y-H]]){g.save();if(j%2){g.translate(0,py+H);g.scale(1,-1);g.drawImage(sky,0,0,W,H);}else g.drawImage(sky,0,py,W,H);g.restore();}g.fillStyle=isBoss?'#2f0b203e':'#050c1718';g.fillRect(0,0,W,H);}
  for(const [x,y,d,a] of stars){g.globalAlpha=a;g.fillStyle='#d5f4ff';g.fillRect(x,(y+t*(25+d*28))%H,d,d*1.35);}g.globalAlpha=1;
  if(!v)return;
  if(v.q==='jump'){g.save();g.globalAlpha=.55;for(let i=0;i<16;i++){const y=(i*84+t*950)%H;g.fillStyle=i%2?'#70f5ff':'#e6ebff';g.fillRect(i*31%W,y,1.5,70);}g.restore();}
  for(const a of v.m){
   const age=Math.max(0,t-a[3]);if(age>=15)continue;
   const fade=(1-age/15)**1.4,spread=18+age*4.6;
   g.globalAlpha=fade*.78;
   for(let i=0;i<6;i++){const theta=a[0]*.81+i*2.47,x=a[1]+Math.cos(theta)*(5+age*1.5),y=a[2]+Math.sin(theta)*(5+age*1.2)+age*4;glow(x,y,spread*(.79+i*.05),i%2?'#b7a7a592':'#645d74b0');}
   g.globalAlpha=1;
  }
  for(const a of v.r){
   const [x,y]=point(a,'r',dt),r=a[3],seed=a[0];g.save();g.translate(x,y);g.rotate(a[4]);
   const grad=g.createLinearGradient(-r,-r,r,r);grad.addColorStop(0,'#9ba1a4');grad.addColorStop(.52,'#536171');grad.addColorStop(1,'#25313f');
   g.fillStyle=grad;g.strokeStyle='#b8c3cb80';g.lineWidth=1.5;g.beginPath();
   for(let i=0;i<9;i++){const theta=i*Math.PI*2/9,v=r*(.78+.23*Math.sin(seed*2.1+i*7.45)**2);g.lineTo(Math.cos(theta)*v,Math.sin(theta)*v);}g.closePath();g.fill();g.stroke();
   for(let i=0;i<3;i++){const t=seed+i*2.3;circle(Math.cos(t)*r*.49,Math.sin(t)*r*.43,r*(.12+i*.05),'#1a24377d');}
   g.restore();
  }
  for(const a of v.b){
   const [x,y]=point(a,'b',dt),k=a[3],color={enemy:'#ef6c86',cannon:'#ffc27a',laser:'#84f3ff',kinetic:'#ffe195'}[k];
   const angle=Math.atan2(a[5],a[4]),tail=k==='cannon'?21:k==='laser'?21:12;
   g.strokeStyle=color;g.lineWidth=k==='cannon'?5:2.6;g.beginPath();g.moveTo(x,y);g.lineTo(x-Math.cos(angle)*tail,y-Math.sin(angle)*tail);g.stroke();
   if(k==='cannon')circle(x,y,3,'#fff5cf');
  }
  if(v.e){
   const a=v.e,[x,y]=point(a,'e',dt),big=a[3]==='boss';
   if(big){
    glow(x,y,106,'#ee65552b');
    if(ready(boss))sprite(boss,x,y,105,300,-Math.PI/2+Math.sin(t*.35)*.07,'#b6534f');
    else{g.save();g.translate(x,y);g.fillStyle='#532838';g.strokeStyle='#df7664';g.lineWidth=3;g.beginPath();g.moveTo(-92,-38);g.lineTo(-58,-67);g.lineTo(58,-67);g.lineTo(92,-38);g.lineTo(76,49);g.lineTo(0,66);g.lineTo(-76,49);g.closePath();g.fill();g.stroke();g.fillStyle='#b65a4c';g.fillRect(-26,-36,52,84);g.fillStyle='#ffc19b';g.fillRect(-66,20,9,24);g.fillRect(57,20,9,24);g.restore();}
    if(a[8]>.04){for(const dx of [-89,89])glow(x+dx,y+35,16+a[8]*28,'#ffb671ba');}
    if(shieldFx){
     if(shieldPose.id!==a[0])shieldPose={id:a[0],shieldRipples:[],events:new Set()};
     Object.assign(shieldPose,{x,y});
     for(const e of v.f){
      if(!['shield','break','breach'].includes(e[3])||shieldPose.events.has(e[0]))continue;
      shieldPose.events.add(e[0]);
      tech.addImpact(shieldPose,0,dome,{x:e[1],y:e[2]},e[4],e[3]==='breach',e[3]!=='shield');
     }
     if(shieldPose.events.size>100)shieldPose.events=new Set(v.f.map(e=>e[0]));
     shieldFx.paintImpact(shieldPose,{zoom:1},dome,t,0,a[6]>=a[7]);
    }else if(a[6]>0){
     g.strokeStyle='#46cbe07f';g.lineWidth=1.5;g.beginPath();g.ellipse(x,y,dome.rx,dome.ry,0,0,2*Math.PI);g.stroke();
    }
   }else{
    sprite(alien,x,y,51,51,Math.PI,'#e9718a');
    g.fillStyle='#38233c';g.fillRect(x-22,y-34,44,3);g.fillStyle='#ff8f9e';g.fillRect(x-22,y-34,44*a[4]/a[5],3);
   }
  }
  for(const a of v.p){
   const [x,y]=point(a,'p',dt),mine=a[0]===index;
   if(!a[3]){
    if(!wrecked.has(a[0]))wrecked.set(a[0],t);
    const age=Math.max(0,t-wrecked.get(a[0])),variant=(a[0]+serial)%3;
    if(ready(wreck)&&age<8){
     g.save();g.globalAlpha=clamp((8-age)/2,0,1);
     for(let i=0;i<3;i++){const side=i-1,spread=1-Math.exp(-age);g.save();g.translate(x+side*(20+spread*30),y+(side?6:-8)+(side?3:-6)*spread);g.rotate(side*.55*spread);const size=side?32:48;g.drawImage(wreck,i*160,variant*160,160,160,-size/2,-size/2,size,size);g.restore();}
     g.restore();
    }else if(!ready(wreck))circle(x,y,9,'#9c738448');
    continue;
   }
   const hue=mine?'#76e4ff':'#f9b46d';glow(x,y+16,19,mine?'#30ccff6b':'#ff9a4870');
   if(a[4]&&Math.floor(t*19)%2===0)g.globalAlpha=.42;
   const art=damageArt.get(root.RiftFighters?.flightDamageArt('rift-fighter',a[3],72));
   if(mine&&input.thrust){glow(x,y+27,23,'#78c5ffb4');glow(x,y+39,15,'#39b5ff82');}
   sprite(ready(art)?art:player,x,y,58,54,0,hue);g.globalAlpha=1;
   if(a[5])glow(x,y-18,18,'#dbfbffb4');
   if(a[6]){glow(x,y,46,'#54dfff4b');g.strokeStyle='#79e6ffc6';g.lineWidth=1.6;g.beginPath();g.ellipse(x,y,34,32,0,0,Math.PI*2);g.stroke();}
   g.font='bold 11px system-ui';g.textAlign='center';g.fillStyle=hue;g.fillText(mine?'YOU':(index===0?'WINGMAN':'HOST'),x,y+35);
   g.fillStyle='#1e3048';g.fillRect(x-20,y+39,40,4);g.fillStyle=hue;g.fillRect(x-20,y+39,40*a[3]/72,4);
  }
  for(const a of v.f){
   const age=Math.max(0,t-a[4]);g.save();g.globalAlpha=clamp(1-age/.7,0,1);
   if(['break','shield','breach'].includes(a[3])){if(!shieldFx)glow(a[1],a[2],24*(1+age),'#b6ffff85');}
   else glow(a[1],a[2],(a[3]==='blast'?65:a[3]==='muzzle'?45:20)*(1+age*.7),a[3]==='shield'?'#b6ffffe0':'#ffbd82e0');
   g.restore();
  }
  for(const [k,a] of display)if(last-a[2]>850)display.delete(k);
 }
 function loop(now){
  if(closed)return;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  let dx=0,dy=0;for(const k of keys){const pair=moveKeys[k];if(pair){dx+=pair[0];dy+=pair[1];}}
  if(dx||dy){const q=view?.p[index];if(q&&drag===null){input.x=clamp(q[1]+dx*72,22,W-22);input.y=clamp(q[2]+dy*72,135,H-26);}}
  else if(!drag&&keys.size===0&&back){input.x=back[1];input.y=back[2];}
  back=dx||dy?view?.p[index]:null;
  const thrust=solo&&!document.hidden&&shiftCodes.size>0;
  if(thrust)shiftCoastUntil=now+720;
  if((thrust||now<shiftCoastUntil)&&!drag&&!dx&&!dy&&view?.p[index]){input.x=view.p[index][1];input.y=view.p[index][2];}
  input.thrust=thrust;
  input.f=localFire||keys.has(' ');
  let wait='';
  if(host){
   const remote=solo?null:link.arcInput?.(serial);
   if(solo||remote){sim.step(dt,[input,remote]);input.shield=false;}else wait='Waiting for your wingman';
   view=sim.snapshot();
   if(link&&now>=lastNet){link.arcSend?.('state',serial,view);lastNet=now+50;}
  }else{
   if(now>=lastNet){link.arcSend?.('input',serial,{x:input.x,y:input.y,f:input.f,k:input.k});lastNet=now+50;}
   const got=link.arcState?.(serial);
   if(got)view=got;else wait='Waiting for the host';
  }
  if(!solo&&!link.online())wait='Connection lost · Return to fleet';
  const musicPhase=view?.q;
  syncSortieMusic(solo||link.online()?musicPhase==='boss'?'boss':musicPhase==='field'||musicPhase==='jump'?'flight':null:null);
  if(view?.q!==shell.dataset.stage){shell.dataset.stage=view?.q??'';get('grin-stage').textContent=stageNames[view?.q]??'Linking to wingman';}
  const e=view?.e;
  const status=view?.q==='boss'&&e?'Shield '+Math.ceil(e[6])+'/'+e[7]+'  ·  Hull '+Math.ceil(e[4])+'/'+e[5]:view?.q==='field'?'Alien scouts '+view.k+' / '+GOAL+' · Avoid the drifting rocks':view?.q==='victory'?'Red Grin disabled':view?.q==='defeat'?'Return to fleet and try again':view?.q==='jump'?'Red Grin ahead · Hold formation':'Entering the battle map';
  if(solo){const p=view?.p[index],label=p?.[6]?'Shield up':p?.[7]?'Shield · '+p[7]+'s':'Shield';shieldButton.disabled=!p?.[3]||!!p[7];if(shieldButton.textContent!==label)shieldButton.textContent=label;}
  if(get('grin-objective').textContent!==status)get('grin-objective').textContent=status;
  const msg=wait||(view?.q==='jump'?'APPROACHING RED GRIN':view?.q==='victory'?'RED GRIN DISABLED':view?.q==='defeat'?'FIGHTERS DOWN':'');
  banner.hidden=!msg;if(msg&&banner.textContent!==msg)banner.textContent=msg;
  paint(view,dt,wait);raf=requestAnimationFrame(loop);
 }
 raf=requestAnimationFrame(loop);
 return {destroy,exit};
}
const api={build,mount,W,H,GOAL};
if(typeof module!=='undefined')module.exports=api;else root.RiftRedGrinSortie=api;
})(typeof window==='undefined'?globalThis:window);
