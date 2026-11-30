(()=>{'use strict';
const title=document.querySelector('header h1');if(!title)return;
Object.assign(title.style,{touchAction:'manipulation',userSelect:'none',webkitUserSelect:'none',webkitTouchCallout:'none'});
let timer=0,active=null,x=0,y=0;
const cancel=()=>{clearTimeout(timer);timer=0;active=null;};
title.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary||active!==null)return;
 active=e.pointerId;x=e.clientX;y=e.clientY;
 try{title.setPointerCapture(e.pointerId);}catch{}
 timer=setTimeout(()=>{cancel();location.assign('./npc-storage-room.html');},750);
});
title.addEventListener('pointermove',e=>{if(e.pointerId===active&&Math.hypot(e.clientX-x,e.clientY-y)>12)cancel();});
for(const event of ['pointerup','pointercancel','lostpointercapture'])title.addEventListener(event,e=>{if(e.pointerId===active)cancel();});
title.addEventListener('contextmenu',e=>e.preventDefault());
window.addEventListener('blur',cancel);
})();