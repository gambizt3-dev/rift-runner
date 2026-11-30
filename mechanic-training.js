(() => {
'use strict';
const W=852,H=1846,R=11,STEP=12,SPEED=245;
const chairX=[167,281,483,596],chairY=[914,1124,1334];
const seatedTops=new Map([[0,930],[5,1142],[6,1142],[11,1351]]);
const chairs=chairY.flatMap((y,row)=>chairX.map((x,col)=>{
 const i=row*4+col,top=seatedTops.get(i)??y;
 return {id:'chair-'+i,x,y:top,w:91,h:100+y-top,footY:y};
}));
const seated=[...seatedTops].map(([i,end])=>{
 const c=chairs[i],top=c.footY-43;
 return {id:'seated-pilot-'+i,x:c.x+7,y:top,w:76,h:end-top};
});
const crew=[{id:'standing-crew-0',x:163,y:628,w:68,h:137},{id:'standing-crew-1',x:241,y:632,w:66,h:133},{id:'standing-crew-2',x:450,y:620,w:83,h:146}];
const rect=(id,x,y,w,h)=>({id,x,y,w,h});
const fixtures=[
 {...rect('training-screen',48,148,756,423),outline:[[48,148],[804,148],[804,508],[787,531],[694,531],[694,571],[598,571],[598,531],[248,531],[248,571],[157,571],[157,531],[64,531],[48,508]]},
 rect('planter-left',63,513,71,107),rect('planter-right',718,512,71,108),
 rect('rear-crate-left',503,85,44,63),rect('rear-crate-right',548,85,53,63),rect('cargo-tug',606,65,138,83),
 rect('lectern',587,665,94,132),rect('side-crates',791,1165,52,100),
 rect('cabinet-left',0,1298,59,117),rect('cabinet-right',794,1315,58,110)
];
const presenter={id:'training-instructor',x:685,y:646,w:89,h:130,src:'./mechanic-training-instructor.webp',shadow:true};
const screenSurface={id:'training-screen-info',anchor:'training-screen',dx:38,dy:63,w:675,h:248};
const wallBoxes=[[0,0,24,H],[827,0,25,H],[0,0,W,73],[0,1825,W,21]];
const fixtureHits={
 'training-screen':[[55,154,742,373],[160,515,85,53],[606,515,85,53]],
 'planter-left':[[69,530,56,80]],'planter-right':[[725,530,55,80]],
 'rear-crate-left':[[511,90,35,48]],'rear-crate-right':[[550,90,48,48]],'cargo-tug':[[614,81,126,61]],
 'lectern':[[598,680,71,106]],'side-crates':[[796,1171,48,84]],
 'cabinet-right':[[801,1322,50,92]],'cabinet-left':[[0,1303,55,104]]
};
const props=[...fixtures,...crew,...seated,...chairs,presenter];
function attachHit(p,boxes){p.hit=boxes.map(([x,y,w,h])=>[x-p.x,y-p.y,w,h]);}
for(const p of fixtures)attachHit(p,fixtureHits[p.id]||[]);
for(const {id,x,y,w,h} of crew)attachHit(crew.find(p=>p.id===id),[[x+12,y+h-43,w-24,34]]);
for(const p of chairs)attachHit(p,[[p.x+9,p.footY+14,p.w-20,75]]);
attachHit(presenter,[[718,741,43,35]]);
// Immutable source rects keep artwork extraction independent of world placement.
for(const p of props)p.source={x:p.x,y:p.y,w:p.w,h:p.h};
function colliderFor(p,at=p){return (p.hit??[]).map(([x,y,w,h])=>[at.x+x,at.y+y,w,h]);}
const fixed=wallBoxes.concat(fixtures.flatMap(p=>colliderFor(p)));
const blocks=wallBoxes.concat(props.flatMap(p=>colliderFor(p)));
function free(x,y){return x>=R&&x<=W-R&&y>=R&&y<=H-R&&!blocks.some(([l,t,w,h])=>{const dx=x-Math.max(l,Math.min(x,l+w)),dy=y-Math.max(t,Math.min(y,t+h));return dx*dx+dy*dy<R*R;});}
function clear(x,y,a,b){const n=Math.ceil(Math.hypot(a-x,b-y)/5);for(let i=1;i<=n;i++)if(!free(x+(a-x)*i/n,y+(b-y)*i/n))return false;return true;}
const cols=Math.floor(W/STEP),rows=Math.floor(H/STEP),cellPos=i=>[(i%cols)*STEP+STEP/2,Math.floor(i/cols)*STEP+STEP/2],count=cols*rows;
const walkable=Uint8Array.from({length:count},(_,i)=>Number(free(...cellPos(i))));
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
const strideFrame=travel=>[1,0,2,0][Math.floor(travel/33)%4];
// Four authored poses; the return reuses the transitional cels in reverse.
const IDLE_LOOP=3520;
function idleFrame(ms){
 const t=Math.max(0,ms)%IDLE_LOOP;
 if(t<1300)return 0;
 if(t<1480)return 1;
 if(t<1660)return 2;
 if(t<3160)return 3;
 return t<3340?2:1;
}
if(typeof module!=='undefined'){module.exports={W,H,chairs,crew,seated,fixtures,screenSurface,presenter,colliderFor,fixed,free,clear,route,direction,pilotFacing,strideFrame,idleFrame};return;}
// Match the V2 head proportions while keeping the original V1 scale.
function drawCrewSprite(out,img,sx,sy,sw,sh,dx,dy,dw,dh,cut,axis,headTop){
 const ax=dw/sw,ay=dh/sh,zoomX=1.22,zoomY=1.12;
 out.drawImage(img,sx,sy+cut,sw,sh-cut,dx,dy+cut*ay,dw,(sh-cut)*ay);
 out.drawImage(img,sx,sy,sw,cut,dx+axis*ax*(1-zoomX),dy+headTop*ay*(1-zoomY),dw*zoomX,cut*ay*zoomY);
}
// Normalize the painted head width across all walk and idle cels. Taper into
// the shoulders instead of cutting across the chin. The body and feet stay put.
const pilotCels=new WeakMap();
const pilotWalkHeadWidths=[[41,41,41],[45,46,45],[45,45,45],[41,40,40]];
const pilotIdleHeadWidths=[36,37,37,37];
function drawPilotCel(img,sx,sy,dx,dy,dw,dh,headWidth){
 let frames=pilotCels.get(img);
 if(!frames){frames=new Map();pilotCels.set(img,frames);}
 const key=sy*10+sx;
 let frame=frames.get(key);
 if(!frame){
  frame=document.createElement('canvas');frame.width=92;frame.height=138;
  frame.dataset.pilotCel=img===idleAtlas?'idle':'walk';
  frame.dataset.source=key;
  const paint=frame.getContext('2d');
  const seam=57;
  paint.drawImage(img,sx,sy+seam,92,138-seam,0,seam,92,138-seam);
  for(let row=0;row<seam;row++){
   const t=Math.max(0,Math.min(1,(row-31)/(seam-31)));
   const z=1+(44/headWidth-1)*(1-t*t*(3-2*t));
   paint.drawImage(img,sx,sy+row,92,1,46*(1-z),row,92*z,1);
  }
  frames.set(key,frame);
 }
 ctx.drawImage(frame,dx,dy,dw,dh);
}
const canvas=document.querySelector('#deck'),ctx=canvas.getContext('2d'),status=document.querySelector('#status');
const approved=new Image(),floor=new Image(),player=new Image(),idleAtlas=new Image(),info=document.createElement('canvas');
approved.src='./mechanic-training-approved.webp';
floor.src='./mechanic-training-underlay.webp';
player.src='./mechanic-training-pilot-v2.webp';
idleAtlas.src='./mechanic-training-idle-fold-v1.webp';
info.width=screenSurface.w;info.height=screenSurface.h;
function surface(image){
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,W,H);return ctx;
}
function buildSprites(){
 const full=surface(approved),clean=surface(floor);
 for(const p of props){
  if(p.src)continue;
  const {x,y,w,h}=p.source;
  p.sprite=document.createElement('canvas');p.sprite.width=w;p.sprite.height=h;
  const front=full.getImageData(x,y,w,h),back=clean.getImageData(x,y,w,h);
  // Subtract the clean deck, so movable sprites don't carry a rectangle of floor.
  for(let i=0;i<front.data.length;i+=4){
   const d=Math.max(Math.abs(front.data[i]-back.data[i]),Math.abs(front.data[i+1]-back.data[i+1]),Math.abs(front.data[i+2]-back.data[i+2]));
   const alpha=Math.max(0,Math.min(1,(d-9)/17));
   if(alpha>0&&alpha<1)for(let k=0;k<3;k++)front.data[i+k]=(front.data[i+k]-(1-alpha)*back.data[i+k])/alpha;
   front.data[i+3]=Math.round(alpha*255);
  }
  const paint=p.sprite.getContext('2d');paint.putImageData(front,0,0);
  if(p.outline){
   paint.globalCompositeOperation='destination-in';paint.fillStyle='#fff';paint.beginPath();
   p.outline.forEach(([a,b],i)=>paint[i?'lineTo':'moveTo'](a-x,b-y));paint.closePath();paint.fill();
  }
 }
}
let walked=0,moving=false,lastIdlePose=-1,idleSince=null;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
motionPreference.addEventListener('change',()=>{dirty=true;});
let x=425,y=1538,vw,vh,scale,offsetX=0,camera=0,dpr=1,last=0,path=[],target=null,keys=new Set(),active=false,dirty=true;
function hint(){status.textContent=matchMedia('(pointer: coarse)').matches?'Tap the deck to move':'Click the deck or use arrow keys';}
function resize(){const rect=canvas.getBoundingClientRect();vw=rect.width;vh=rect.height;dpr=Math.min(3,devicePixelRatio||1);dirty=true;canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);scale=Math.min(vw/W,vh/640);offsetX=(vw-W*scale)/2;}
function move(dx,dy){if(free(x+dx,y))x+=dx;if(free(x,y+dy))y+=dy;}
function render(t){
 const dt=Math.min(.032,(t-last)/1000||0);last=t;
 const repaint=dirty||keys.size||path.length||moving||(!motionPreference.matches&&idleFrame(t-(idleSince??t))!==lastIdlePose);
 if(!repaint){requestAnimationFrame(render);return;}dirty=false;
 const previousX=x,previousY=y;
 const [dx,dy]=direction(keys);
 if(dx||dy)move(dx*SPEED*dt,dy*SPEED*dt);
 else if(path.length){
  const [a,b]=path[0],step=SPEED*dt;
  const nextX=x!==a?(Math.abs(a-x)<=step?a:x+Math.sign(a-x)*step):x;
  const nextY=x===a?(Math.abs(b-y)<=step?b:y+Math.sign(b-y)*step):y;
  if(free(nextX,nextY)){
   x=nextX;y=nextY;
   if(x===a&&y===b){path.shift();if(!path.length){target=null;hint();}}
  }else{path=[];target=null;hint();}
 }
 const vx=x-previousX,vy=y-previousY;
 moving=vx!==0||vy!==0;
 const facing=pilotFacing(vx,vy);
 if(moving){walked+=Math.abs(vx)+Math.abs(vy);idleSince=null;}
 else{walked=0;idleSince??=t;lastIdlePose=motionPreference.matches?0:idleFrame(t-idleSince);}
 const windowHeight=vh/scale;
 camera=Math.max(0,Math.min(Math.max(0,H-windowHeight),y-windowHeight*.56));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingQuality='high';ctx.fillStyle='#1c2d40';ctx.fillRect(0,0,vw,vh);
 ctx.translate(offsetX,-camera*scale+Math.max(0,(vh-H*scale)/2));ctx.scale(scale,scale);
 ctx.drawImage(floor,0,0,W,H);
 if(target){ctx.strokeStyle='#a9efffac';ctx.lineWidth=3;ctx.beginPath();ctx.arc(...target,13,0,Math.PI*2);ctx.stroke();}
 function paintPlayer(){
  ctx.fillStyle='#07122080';ctx.beginPath();ctx.ellipse(x,y,20,5.5,0,0,Math.PI*2);ctx.fill();
  if(!moving&&!motionPreference.matches){
   const f=lastIdlePose;
   drawPilotCel(idleAtlas,(f%2)*92,Math.floor(f/2)*138,x-44,y-129,88,132,pilotIdleHeadWidths[f]);
  }else{
   const column=moving?strideFrame(walked):0;
   drawPilotCel(player,column*92,facing*138,x-44,y-129,88,132,pilotWalkHeadWidths[facing][column]);
  }
 }
 let drawn=false;
 for(const p of renderOrder){
  if(!drawn&&p.y+p.h>y){paintPlayer();drawn=true;}
  if(p.shadow){ctx.fillStyle='#0712207a';ctx.beginPath();ctx.ellipse(p.x+p.w*.63,p.y+p.h-4,19,5,0,0,Math.PI*2);ctx.fill();}
  if(p===presenter)drawCrewSprite(ctx,p.sprite,0,0,89,130,p.x,p.y,p.w,p.h,32,56,1);
  else if(p.src)ctx.drawImage(p.sprite,p.x,p.y,p.w,p.h);
  else ctx.drawImage(p.sprite,p.x,p.y);
  if(p.id===screenSurface.anchor)ctx.drawImage(info,p.x+screenSurface.dx,p.y+screenSurface.dy);
 }
 if(!drawn)paintPlayer();
 requestAnimationFrame(render);
}
canvas.addEventListener('pointerdown',e=>{
 if(!active||e.button!==0)return;
 const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left-offsetX)/scale,b=(e.clientY-r.top-Math.max(0,(vh-H*scale)/2))/scale+camera;
 if(a<0||a>W||b<0||b>H)return;
 const next=route(x,y,a,b);path=next;target=next.at(-1)||null;dirty=true;
 status.textContent=next.length?'Moving · tap another spot to redirect':'No clear path · try an aisle';
 canvas.focus({preventScroll:true});
});
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(!active||e.altKey||e.ctrlKey||e.metaKey||!Object.hasOwn(motion,k)||document.activeElement?.id==='back')return;e.preventDefault();keys.add(k);path=[];target=null;dirty=true;hint();});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});
const load=image=>image.decode();
const renderOrder=[...props].sort((a,b)=>a.y+a.h-b.y-b.h);
const replacements=props.filter(p=>p.src).map(p=>{p.sprite=new Image();p.sprite.src=p.src;return load(p.sprite);});
Promise.all([load(approved),load(floor),load(player),load(idleAtlas),...replacements]).then(()=>{buildSprites();resize();new ResizeObserver(resize).observe(canvas);active=true;hint();requestAnimationFrame(render);}).catch(()=>{status.textContent='Deck artwork could not load. Refresh to try again.';});
})();
