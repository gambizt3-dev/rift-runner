// A page's audio owner supplies the existing playback call. Never synthesize a tap.
window.RiftSoundActivation=({needed,start,host=()=>document.body,skip=()=>false})=>{
 let button,delay,elapsed=false,parked=false;
 const refresh=()=>{
  const visible=elapsed&&!parked&&!document.hidden&&needed();
  if(!visible){if(button){button.hidden=true;button.style.display='none';};return;}
  const parent=host();
  if(!parent)return;
  if(!button){
   button=document.createElement('button');button.type='button';button.textContent='Tap to enable sound';
   button.className='rift-sound-activation';
   Object.assign(button.style,{position:'fixed',top:'max(.55rem, env(safe-area-inset-top))',left:'50%',
    transform:'translateX(-50%)',margin:'0',zIndex:'1000',minHeight:'44px',padding:'.4rem .8rem',
    border:'1px solid #83bcc4',borderRadius:'2rem',background:'#102733',color:'#eefbff',font:'600 .85rem system-ui'});
  }
  if(button.parentNode!==parent)parent.append(button);
  button.hidden=false;button.style.display='block';
 };
 const rearm=()=>{
  clearTimeout(delay);elapsed=false;refresh();
  if(!parked&&!document.hidden)delay=setTimeout(()=>{elapsed=true;refresh();},1000);
 };
 function tapped(event){
  if(!event.isTrusted||parked||document.hidden||!needed()||event.repeat||
   event.type==='keydown'&&['Shift','Alt','Control','Meta','Tab','Escape'].includes(event.key))return;
  if(event.target!==button&&skip(event.target,event))return;
  if(event.target===button&&event.type!=='click')return; // native button click also covers keyboard activation.
  start(event);refresh();
 }
 for(const type of ['touchend','click','keydown'])document.addEventListener(type,tapped,{capture:true,passive:true});
 document.addEventListener('visibilitychange',rearm);
 window.addEventListener('pagehide',()=>{parked=true;rearm();});
 window.addEventListener('pageshow',event=>{if(event.persisted){parked=false;rearm();}});
 rearm();
 return refresh;
};

// Story pages use a deliberate gesture, not an autoplay attempt on navigation.
window.RiftStoryWake=({title,detail,wake,skip})=>{
 const sheet=document.createElement('dialog');
 sheet.setAttribute('aria-label',title);
 sheet.className='rift-story-wake';
 const css=document.createElement('style');
 css.textContent=`
  .rift-story-wake{box-sizing:border-box;width:min(340px,calc(100% - 32px));max-width:none;padding:19px;border:1px solid #5a8596;border-radius:12px;background:#102330;color:#effaff;font:15px/1.4 system-ui;box-shadow:0 12px 42px #050b12aa}
  .rift-story-wake::backdrop{background:rgba(3,10,19,.57)}
  .rift-story-wake h2{font:700 1.1rem/1.3 system-ui;margin:0 0 6px}
  .rift-story-wake p{color:#b4c9d5;margin:0 0 15px}
  .rift-story-wake button{width:100%;min-height:44px;margin:0;border:1px solid #75b5bf;border-radius:7px;color:#f1fbff;background:#1d5160;font:700 .95rem system-ui;cursor:pointer;touch-action:manipulation}
  .rift-story-wake button+button{margin-top:7px;background:#152935;border-color:#476677}
 `;
 const heading=document.createElement('h2');heading.textContent=title;
 const description=document.createElement('p');description.textContent=detail;
 const play=document.createElement('button');play.type='button';play.textContent='Tap to wake';play.autofocus=true;
 const silent=document.createElement('button');silent.type='button';silent.textContent='Continue without audio';
 let pending=true;
 const close=()=>{
  if(!pending)return false;pending=false;
  if(sheet.open)sheet.close();
  sheet.remove();return true;
 };
 const choose=(event,run)=>{if(!event.isTrusted)return;event.preventDefault();if(close())run?.(event);};
 play.addEventListener('click',e=>choose(e,wake));
 silent.addEventListener('click',e=>choose(e,skip));
 sheet.addEventListener('cancel',e=>choose(e,skip));
 sheet.append(css,heading,description,play,silent);
 document.body.append(sheet);sheet.showModal();
 return close;
};
