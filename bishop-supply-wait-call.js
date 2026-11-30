'use strict';
(()=>{
 const mission=window.RiftMissions,config=window.RiftStoryBook?.chapters?.supply?.waitCall;
 const query=new URLSearchParams(location.search),vessel=query.get('vessel');
 const isHangar=location.pathname.endsWith('/index.html')||location.pathname.endsWith('/');
 if(!mission?.claimSupplyWaitCall||!config||(vessel&&vessel!=='rift-carrier')||(isHangar&&query.get('hangar')!=='carrier'))return;
 let card=null,button=null,audio=null,ctx=null,phase='idle',token=0,cleanup=null,shownOrder=null;
 const speech=window.speechSynthesis,canSpeak=!!speech&&typeof SpeechSynthesisUtterance==='function';
 const soundOn=()=>{try{return localStorage.getItem('rift-runner.sound.v1')!=='off';}catch{return true;}};
 if(config.audio){audio=new Audio(config.audio);audio.preload='none';}
 function unlock(){
  if(document.hidden||!soundOn()||!mission.getSupply()?.queuedAt)return;
  try{const C=window.AudioContext||window.webkitAudioContext;if(C){ctx??=new C();if(ctx.state!=='running')ctx.resume().catch(()=>{});}}catch{}
 }
 function ring(){
  if(!soundOn()||ctx?.state!=='running')return;
  for(const offset of [0,.46])for(const [delta,hz] of [[0,702],[.08,880]]){
   const at=ctx.currentTime+offset+delta+.015,osc=ctx.createOscillator(),gain=ctx.createGain();
   osc.frequency.value=hz;gain.gain.setValueAtTime(.001,at);gain.gain.linearRampToValueAtTime(.10,at+.013);
   gain.gain.exponentialRampToValueAtTime(.001,at+.13);osc.connect(gain);gain.connect(ctx.destination);
   osc.onended=()=>{osc.disconnect();gain.disconnect();};osc.start(at);osc.stop(at+.14);
  }
 }
 function mount(){
  const host=document.querySelector('#hangar-loadout-screen[open],#freighter-cockpit-view[open]')??document.querySelector('#hangar[open]')??document.body;
  if(card?.parentElement!==host)host.append(card);
 }
 function stop(){
  token++;clearTimeout(cleanup);cleanup=null;
  if(audio){audio.pause();audio.onended=null;audio.onerror=null;}else if(phase==='playing')speech?.cancel();
  card?.remove();card=null;button=null;phase='idle';shownOrder=null;
 }
 function fadeAfter(ms){
  const id=token;clearTimeout(cleanup);
  cleanup=setTimeout(()=>{if(token!==id||!card)return;card.classList.add('fading');cleanup=setTimeout(()=>{if(token===id)stop();},340);},ms);
 }
 function voice(){
  if(!card||!soundOn()||document.hidden||phase==='playing')return;
  phase='playing';button.hidden=true;
  const id=token,done=()=>{if(token===id)fadeAfter(550);};
  const blocked=()=>{if(token===id&&card){phase='ready';button.hidden=!soundOn();fadeAfter(10000);}};
  if(audio){
   audio.currentTime=0;audio.onended=done;audio.onerror=blocked;
   (window.RiftRadioCodec?.media(audio,ctx,ctx?.destination,()=>token===id&&!!card&&soundOn()&&!document.hidden)??audio.play()).then(()=>{if(token===id)fadeAfter((Number.isFinite(audio.duration)?audio.duration:8)*1000+4000);}).catch(blocked);
   return;
  }
  if(canSpeak){
   const line=new SpeechSynthesisUtterance(config.text);line.rate=.96;line.lang='en';
   line.onstart=()=>{if(token===id)fadeAfter(14000);};line.onend=done;line.onerror=blocked;
   fadeAfter(11000);try{speech.speak(line);}catch{blocked();}
  }else blocked();
 }
 function openCall(order){
  phase='ring';shownOrder=order.acceptedAt;const id=++token;
  card=document.createElement('aside');card.id='bishop-supply-wait-call';card.setAttribute('aria-label','Mission intercom: Admiral Bishop');
  const photo=document.createElement('img');photo.src=config.portrait;photo.alt='';
  const name=document.createElement('strong');name.textContent='Admiral Bishop';
  button=document.createElement('button');button.type='button';button.textContent='🔊';button.title='Play intercom';button.setAttribute('aria-label','Play Bishop’s intercom');button.hidden=true;
  const frame=document.createElement('span');frame.className='radio-signal-portrait';frame.append(photo);
  button.addEventListener('click',()=>{unlock();voice();});card.append(frame,name,button);mount();ring();
  setTimeout(()=>{if(token!==id||!card)return;phase='ready';button.hidden=!soundOn()||(!audio&&!canSpeak);fadeAfter(10000);voice();},980);
 }
 function tick(){
  const m=mission.getSupply(),now=Date.now(),eta=mission.supplyEta(m,now);
  if(card){
   if(document.hidden||m?.acceptedAt!==shownOrder){stop();return;}
   mount();return;
  }
  if(!m||document.hidden||!eta||eta.arrived||!m.voyage||m.waitCallAt||now-m.queuedAt<config.waitMs||
   (isHangar&&!document.querySelector('#hangar[open],#hangar-loadout-screen[open],#freighter-cockpit-view[open]')))return;
  if(mission.claimSupplyWaitCall(mission.generation(),m.acceptedAt,now))openCall(m);
 }
 window.addEventListener('pointerdown',unlock,{passive:true});window.addEventListener('keydown',unlock);
 window.addEventListener('pagehide',stop);window.addEventListener('pageshow',tick);
 window.addEventListener('rift:supply-clock',tick);document.addEventListener('visibilitychange',tick);tick();
})();