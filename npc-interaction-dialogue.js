'use strict';
(() => {
 const clamp=(n,low,high)=>Math.max(low,Math.min(Math.max(low,high),n));
 function position({x,y,width,height,roomWidth,roomHeight,gap=22,margin=9}){
  let left,top,tail,offset;
  if(x+gap+width+margin<=roomWidth){left=x+gap;top=clamp(y-height*.42,margin,roomHeight-height-margin);tail='left';offset=y-top;}
  else if(x-gap-width-margin>=0){left=x-gap-width;top=clamp(y-height*.42,margin,roomHeight-height-margin);tail='right';offset=y-top;}
  else{
   left=clamp(x-width/2,margin,roomWidth-width-margin);
   const below=y+gap+height+margin<=roomHeight||y-gap-height<margin;
   top=clamp(below?y+gap:y-gap-height,margin,roomHeight-height-margin);
   tail=below?'top':'bottom';offset=x-left;
  }
  return {left:Math.round(left),top:Math.round(top),tail,offset:clamp(offset,14,(tail==='left'||tail==='right'?height:width)-14)};
 }
 function create({panel,text,measure,live,reveal,reducedMotion}){
  let line='',frame=0,lastAnchor='';
  const stop=()=>{cancelAnimationFrame(frame);frame=0;};
  function finish(){
   stop();text.textContent=line;panel.dataset.typing='false';reveal.setAttribute('aria-disabled','true');
  }
  function show(message){
   stop();line=message;lastAnchor='';panel.hidden=false;measure.textContent=line;live.textContent=line;
   if(reducedMotion?.()){finish();return;}
   const letters=typeof Intl.Segmenter==='function'?Array.from(new Intl.Segmenter().segment(line),item=>item.segment):Array.from(line);
   const start=performance.now(),pace=Math.min(24,3100/Math.max(1,letters.length));let shown=1;
   text.textContent=letters[0]??'';panel.dataset.typing='true';reveal.removeAttribute('aria-disabled');
   const draw=t=>{
    if(panel.hidden)return;
    const count=Math.max(1,Math.min(letters.length,1+Math.floor((t-start)/pace)));
    if(count>=letters.length){finish();return;}
    if(count!==shown){shown=count;text.textContent=letters.slice(0,count).join('');}
    frame=requestAnimationFrame(draw);
   };
   frame=requestAnimationFrame(draw);
  }
  function place(anchor){
   if(panel.hidden)return;
   const {x,y,roomWidth,roomHeight,gap}=anchor,key=[Math.round(x),Math.round(y),roomWidth,roomHeight,gap].join('/');
   if(key===lastAnchor)return;lastAnchor=key;
   const at=position({...anchor,width:panel.offsetWidth,height:panel.offsetHeight});
   panel.dataset.tail=at.tail;panel.style.left=at.left+'px';panel.style.top=at.top+'px';panel.style.setProperty('--tip-tail',at.offset+'px');
  }
  function hide(){stop();panel.hidden=true;live.textContent='';}
  reveal.addEventListener('click',finish);
  return Object.freeze({show,place,hide});
 }
 const api=Object.freeze({position,create});
 if(typeof module!=='undefined')module.exports=api;else window.RiftNpcDialogue=api;
})();
