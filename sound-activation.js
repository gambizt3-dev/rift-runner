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
 sheet.setAttribute('aria-describedby','rift-story-wake-detail');
 sheet.className='rift-story-wake';
 const css=document.createElement('style');
 css.textContent=`
  .rift-story-wake{position:fixed;inset:0;box-sizing:border-box;width:min(260px,calc(100% - 48px));height:52px;max-width:none;max-height:none;margin:auto;padding:0;border:0;background:transparent;color:#effaff;overflow:visible;font:15px/1.4 system-ui}
  .rift-story-wake::backdrop{background:rgba(3,10,19,.28)}
  .rift-story-wake h2,.rift-story-wake p{position:absolute;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .rift-story-wake button{display:block;width:100%;min-height:52px;margin:0;border:1px solid #92d9e3;border-radius:8px;color:#f1fbff;background:#1d5160;font:700 1rem system-ui;cursor:pointer;touch-action:manipulation;box-shadow:0 5px 20px #050b1266}
  .rift-story-wake button:focus-visible{outline:2px solid #eaffff;outline-offset:3px}
  .rift-story-wake button+button{position:absolute;top:calc(100% + 9px);min-height:44px;border:0;background:transparent;color:#f1fbff;font:650 .82rem system-ui;text-decoration:underline;text-shadow:0 1px 4px #02080e,0 1px 3px #02080e;box-shadow:none}
 `;
 const heading=document.createElement('h2');heading.textContent=title;
 const description=document.createElement('p');description.id='rift-story-wake-detail';description.textContent=detail;
 const play=document.createElement('button');play.type='button';play.textContent='Continue';play.autofocus=true;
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
