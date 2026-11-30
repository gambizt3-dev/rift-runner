(() => {
'use strict';
const W=852,H=1846,R=11,STEP=12,SPEED=245;
const chairX=[167,281,483,596],chairY=[914,1124,1334];
const seatedTops=new Map([[0,930],[5,1142],[6,1142],[11,1351]]);
const chairs=chairY.flatMap((y,row)=>chairX.map((x,col)=>{
 const i=row*4+col,top=seatedTops.get(i)??y;
 return {id:'chair-'+i,x,y:top,w:91,h:100+y-top,footY:y};
}));
const emptyChairs=chairs.filter((_,i)=>!seatedTops.has(i));
// Every chair faces the screen (north). Stop in the clear strip in front,
 // then stand back up on that same walkable tile.
const chairEntrance=c=>[c.x+c.w/2,c.footY-24];
function emptyChairAt(x,y){
 return emptyChairs.find(c=>x>=c.x-4&&x<=c.x+c.w+4&&y>=c.y-4&&y<=c.y+c.h+4);
}
function chairRoute(x,y,chair){
 const [a,b]=chairEntrance(chair);
 if(Math.hypot(x-a,y-b)<.5)return [];
 const path=route(x,y,a,b),end=path.at(-1);
 return end?.[0]===a&&end[1]===b?path:null;
}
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
const ivo={id:'ivo-chen',name:'Ivo Chen',x:72,y:632,w:50,h:141,src:'./mechanic-training-v3-ivo-diagonal.webp',shadow:true,shadowCenter:.5,faceLeft:false};
const screenSurface={id:'training-screen-info',anchor:'training-screen',dx:38,dy:63,w:675,h:248};
const wallBoxes=[[0,0,24,H],[827,0,25,H],[0,0,W,73],[0,1825,W,21]];
const fixtureHits={
 'training-screen':[[55,154,742,373],[160,515,85,53],[606,515,85,53]],
 'planter-left':[[69,530,56,80]],'planter-right':[[725,530,55,80]],
 'rear-crate-left':[[511,90,35,48]],'rear-crate-right':[[550,90,48,48]],'cargo-tug':[[614,81,126,61]],
 'lectern':[[598,680,71,106]],'side-crates':[[796,1171,48,84]],
 'cabinet-right':[[801,1322,50,92]],'cabinet-left':[[0,1303,55,104]]
};
const baldMechanic={id:'bald-mechanic',name:'Pegasus mechanic',x:687,y:766,w:92,h:142,src:'./mechanic-training-v3-bald-detailed.webp',shadow:true,shadowCenter:.52};
// Two members of the existing cast are available for walk-up conversations.
const standingTalkers=[ivo,presenter];
const props=[...fixtures,...standingTalkers,...seated,...chairs];
// Facing is cosmetic and chosen only once per room visit; navigation stays four-way.
const approvedCastRows=['standing-crew-0','standing-crew-1','standing-crew-2','training-instructor','bald-mechanic'];
for(const p of props){
 const cast=approvedCastRows.indexOf(p.id);
 if(p===ivo||cast>=0){p.standingArt={row:cast,facing:p===ivo?Math.floor(Math.random()*4):1};p.shadow=true;p.shadowCenter=.5;}
}
seated.forEach((p,i)=>p.seatedArt=i);
function attachHit(p,boxes){p.hit=boxes.map(([x,y,w,h])=>[x-p.x,y-p.y,w,h]);}
for(const p of fixtures)attachHit(p,fixtureHits[p.id]||[]);
for(const {id,x,y,w,h} of crew)attachHit(crew.find(p=>p.id===id),[[x+12,y+h-43,w-24,34]]);
for(const p of chairs)attachHit(p,[[p.x+9,p.footY+14,p.w-20,75]]);
attachHit(presenter,[[718,741,43,35]]);
attachHit(ivo,[[82,749,30,23]]);
attachHit(baldMechanic,[[707,882,53,26]]);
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
// NPC Interaction: route to a clear spot on the NPC’s front side.
function npcInteractionSpot(px,py,npc){
 if(npc.standingArt){
  const center=npc.x+npc.w/2,feet=npc.y+npc.h-2;
  return Math.abs(px-center)<=12&&py>=feet+24&&py<=feet+35&&free(px,py)&&clear(px,py,center,feet+24);
 }
 const center=npc.x+npc.w/2,dx=Math.abs(px-center),dy=py-npc.y;
 const alongside=dx>=37&&dx<=39&&dy>=npc.h-16&&dy<=npc.h-14;
 const inFront=dx<=9&&dy>=25&&dy<=31;
 return (alongside||inFront)&&free(px,py)&&clear(px,py,alongside?px:center,alongside?npc.y+26:npc.y+27);
}
function npcInteractionRoute(px,py,npc){
 const center=npc.x+npc.w/2,seat=npc.y+npc.h;
 if(npcInteractionSpot(px,py,npc))return [];
 const spots=(npc.standingArt
  ?[[center,seat+26],[center-10,seat+26],[center+10,seat+26]]
  :[[center-38,seat-15],[center+38,seat-15],[center,npc.y+27]])
  .sort((a,b)=>Math.hypot(px-a[0],py-a[1])-Math.hypot(px-b[0],py-b[1]));
 for(const [a,b] of spots){
  if(!npcInteractionSpot(a,b,npc))continue;
  const candidate=route(px,py,a,b),end=candidate.at(-1);
  if(end&&npcInteractionSpot(...end,npc))return candidate;
 }
 return null;
}
function npcInteractionFacing(px,py,npc){
 if(npc.standingArt)return {id:'back',diagonal:false,mirror:false,side:3,standing:0};
 const dx=npc.x+npc.w/2-px;
 const diagonal=Math.abs(dx)>=37,mirror=dx<0;
 return {id:diagonal?(mirror?'front-left':'front-right'):'front',diagonal,mirror,side:diagonal?(mirror?1:2):0,
  trainee:diagonal?(mirror?1:0):null};
}
const strideFrame=travel=>[1,0,2,0][Math.floor(travel/33)%4];
const crossedBootContact=(before,after)=>Math.floor((after-13)/66)>Math.floor((before-13)/66);
// Four authored poses; the return reuses the transitional cels in reverse.
// Keep the same foot anchor at every visual scale. Collision uses the floor position.
const PILOT_DRAW_W=98,PILOT_DRAW_H=147,PILOT_FOOT_OFFSET=3;
const IDLE_LOOP=3520;
function idleFrame(ms){
 const t=Math.max(0,ms)%IDLE_LOOP;
 if(t<1300)return 0;
 if(t<1480)return 1;
 if(t<1660)return 2;
 if(t<3160)return 3;
 return t<3340?2:1;
}
function idleMotionPose(ms){
 const t=Math.max(0,ms)%IDLE_LOOP;
 if(t<1120)return 0;
 if(t<1660)return Math.floor((t-1120)/45);
 if(t<2980)return 12;
 return 12-Math.floor((t-2980)/45);
}
function tapNpc(list,tx,ty){
 for(let i=list.length-1;i>=0;i--){
  const p=list[i];
  if(p.id.startsWith('seated-pilot-')){
   const chair=chairs[Number(p.id.slice('seated-pilot-'.length))];
   // A conversation can start at the head or anywhere on its occupied chair.
   // A tiny touch margin never overlaps the adjacent chairs or the aisles.
   if(chair&&tx>=chair.x-4&&tx<=chair.x+chair.w+4&&ty>=p.y-4&&ty<=chair.y+chair.h+4)return p;
   continue;
  }
  if(!p.standingArt&&p!==baldMechanic)continue;
  const bottom=p.y+p.h-2,width=p.standingArt?(p===ivo?72:([54,56,84,78,96][p.standingArt.row]??72)):p.w;
  const height=p.standingArt?156:Math.min(p.h,142),center=p.x+p.w/2;
  if(Math.abs(tx-center)<=width/2&&ty>=bottom-height&&ty<=bottom+4)return p;
 }
 return null;
}
const traineeTips=Object.freeze([
 'Do a job for the Admiral and you can earn a mission bonus on top of the 2.5 credits per kill. If the job says to report back, turn it in to Bishop on the Bridge.',
 'Put some hull damage on an enemy before your wingman finishes it and you’ll get an assist, not the kill.',
 'The Simulator shows your kills at the end, but practice doesn’t add money or kills to your career.',
 'When the scorecard comes up, you’re still flying. Head for the red exit when you’re ready to leave.',
 'If your ship comes back damaged, check the Hangar. You can repair the hull there before you take it out again.',
 'Replaying Repillian Intercept still pays 2.5 credits for each of your kills, but Bishop doesn’t pay the original mission bonus twice.'
]);
function trainingTipDeck(random=Math.random){
 let order=[],last=-1;
 return ()=>{
  if(!order.length){
   order=traineeTips.map((_,i)=>i);
   for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
   if(order[0]===last)[order[0],order[1]]=[order[1],order[0]];
  }
  last=order.shift();return traineeTips[last];
 };
}
function traineeRankLine(career,starterEarned){
 if(!career)return '';
 if(career.id==='mechanic')return starterEarned?'You’re so lucky! You’ve been working as a mechanic for a while, and now the Admiral’s given you a ship of your own. I’m rooting for you.':'';
 if(career.id==='cadet')return 'I heard you made Cadet. Not bad for someone who started down here with us.';
 return 'Word gets around the hangar. They’re calling you '+career.rank+' now.';
}
function standingDialogue(npc,career,starterEarned){
 const rank=typeof career?.rank==='string'&&career.rank?career.rank:'pilot';
 const mechanic=!career||career.id==='mechanic';
 if(npc===ivo){
  if(!starterEarned)return 'Bishop has the first assignment. Find out what he needs before you start pulling panels off that Rift-3.';
  if(mechanic)return 'The Rift-3 is yours now. Take a lap in the Simulator if you want to get a feel for her without risking your ship.';
  return `${rank}, your wingman can finish a ship you’ve already damaged. That earns you an assist, not the kill.`;
 }
 if(npc===presenter){
  if(!starterEarned)return 'Open the Deck Map and report to Bishop. The Bridge gives you the assignment; the Hangar is where you do the work.';
  if(mechanic)return 'Your first ship is only the start. Reach ten career kills to make Cadet. Simulator kills don’t count.';
  return `${rank}, career kills raise your rank. Bishop’s qualifications are separate: clear the sortie and turn it in to earn the badge.`;
 }
 return '';
}
function turnNpc(p){if(!p.standingArt)return null;return p.standingArt.facing=[1,3,0,2][p.standingArt.facing];}
function pilotUsesNpc16(profile){return profile?.avatar==='andy'||(!!profile&&!Object.hasOwn(profile,'avatar')&&typeof profile.callsign==='string'&&profile.callsign.trim().toLowerCase()==='andy');}
if(typeof module!=='undefined'){module.exports={W,H,chairs,emptyChairs,chairEntrance,emptyChairAt,chairRoute,crew,seated,fixtures,screenSurface,presenter,ivo,baldMechanic,tapNpc,turnNpc,trainingTipDeck,traineeRankLine,standingDialogue,pilotUsesNpc16,colliderFor,fixed,free,clear,route,direction,pilotFacing,npcInteractionSpot,npcInteractionRoute,npcInteractionFacing,strideFrame,idleFrame,idleMotionPose};return;}
// The pilot and presenter use slightly larger JRPG heads; the body and foot origin stay put.
function drawCrewSprite(out,img,sx,sy,sw,sh,dx,dy,dw,dh,cut,axis,headTop){
 const ax=dw/sw,ay=dh/sh,zoomX=1.22,zoomY=1.12;
 out.drawImage(img,sx,sy+cut,sw,sh-cut,dx,dy+cut*ay,dw,(sh-cut)*ay);
 out.drawImage(img,sx,sy,sw,cut,dx+axis*ax*(1-zoomX),dy+headTop*ay*(1-zoomY),dw*zoomX,cut*ay*zoomY);
}
// Normalize the painted head width across all walk and idle cels. Taper into
// the shoulders instead of cutting across the chin. The body and feet stay put.
// Use one front-facing head for walking toward the camera and idling.
function stampFrontHead(dst,src){
 dst.clearRect(0,0,92,43);dst.clearRect(33,43,27,4);
 if(headArt.naturalWidth){dst.drawImage(headArt,0,0,42,47,25,0,42,47);return;}
 dst.drawImage(src,0,0,92,43,0,0,92,43);
 dst.drawImage(src,33,43,27,4,33,43,27,4);
}
const pilotCels=new WeakMap();
const pilotWalkHeadWidths=[[41,41,41],[45,46,45],[45,45,45],[41,40,40]];
const pilotIdleHeadWidths=[36,37,37,37];
function pilotCel(img,sx,sy,headWidth){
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
  if(img===player&&sy===0){
   if(headArt.naturalWidth)stampFrontHead(paint,frame);
   else if(sx!==0)stampFrontHead(paint,pilotCel(player,0,0,pilotWalkHeadWidths[0][0]));
  }
  // Only the arms and legs cycle. Reuse the neutral head for each other facing.
  if(img===player&&sy!==0&&sx!==0){
   const neutral=pilotCel(player,0,sy,pilotWalkHeadWidths[sy/138][0]);
   paint.clearRect(0,0,92,43);
   paint.drawImage(neutral,0,0,92,43,0,0,92,43);
   paint.clearRect(27,43,39,4);
   paint.drawImage(neutral,27,43,39,4,27,43,39,4);
  }
  frames.set(key,frame);
 }
 return frame;
}
function drawPilotCel(img,sx,sy,dx,dy,dw,dh,headWidth){ctx.drawImage(pilotCel(img,sx,sy,headWidth),dx,dy,dw,dh);}
// Arm landmarks in the existing four poses: shoulder, elbow, wrist and hand.
const idleArmLandmarks=[
 [[31,52],[27,68],[27,78],[28,84],[61,52],[66,68],[66,78],[64,84]],
 [[32,52],[24,66],[27,74],[30,78],[61,52],[68,66],[66,74],[62,78]],
 [[32,52],[27,68],[39,67],[45,65],[61,52],[66,67],[54,74],[47,77]],
 [[32,52],[34,68],[46,63],[51,60],[60,52],[60,68],[44,60],[38,58]]
];
const idleParts=[];
let idlePixels;
function makeIdlePoses(){
 if(idlePixels)return;
 idlePixels=idleArmLandmarks.map((_,i)=>pilotCel(idleAtlas,(i%2)*92,Math.floor(i/2)*138,pilotIdleHeadWidths[i]).getContext('2d').getImageData(0,0,92,138));
}
function smoothIdleCel(step){
 // Keep the authored silhouettes for the overlap; only ease the initial lift.
 if(step>4)step=Math.round(step/4)*4;
 if(idleParts[step])return idleParts[step];
 makeIdlePoses();
 const frame=document.createElement('canvas');
 frame.width=92;frame.height=138;frame.dataset.armPose=step;
 const paint=frame.getContext('2d'),result=paint.createImageData(92,138);
 result.data.set(idlePixels[0].data);
 const a=Math.min(2,Math.floor(step/4)),progress=(step-a*4)/4;
 const f=progress*progress*(3-2*progress);
 const pa=idleArmLandmarks[a],pb=idleArmLandmarks[a+1];
 const da=idlePixels[a].data,db=idlePixels[a+1].data;
 const ix=(x,y)=>4*(92*Math.min(94,Math.max(43,Math.round(y)))+Math.min(91,Math.max(0,Math.round(x))));
 for(let y=43;y<95;y++)for(let x=0;x<92;x++){
  let ia=ix(x,y),ib=ia;
  if(f>0&&f<1){
   let u=0,v=0,sum=0.0015;
   for(let k=0;k<pa.length;k++){
    const [ax,ay]=pa[k],[bx,by]=pb[k],vx=bx-ax,vy=by-ay;
    const dx=x-ax-f*vx,dy=y-ay-f*vy,r=dx*dx+dy*dy+14;
    const w=36/(r*r);
    sum+=w;u+=w*vx;v+=w*vy;
   }
   const edge=Math.min(1,(y-43)/10,(94-y)/9);
   u*=edge/sum;v*=edge/sum;
   ia=ix(x-f*u,y-f*v);ib=ix(x+(1-f)*u,y+(1-f)*v);
  }
  const pixels=f<0.5?da:db,j=f<0.5?ia:ib,i=4*(y*92+x);
  for(let k=0;k<4;k++)result.data[i+k]=pixels[j+k];
 }
 paint.putImageData(result,0,0);
 stampFrontHead(paint,pilotCel(player,0,0,pilotWalkHeadWidths[0][0]));
 idleParts[step]=frame;return frame;
}

const canvas=document.querySelector('#deck'),ctx=canvas.getContext('2d'),status=document.querySelector('#status');
const roomId=document.documentElement.dataset.room??'pegasus-v3',isBifrostRoom=roomId==='bifrost-v3';
canvas.dataset.room=roomId;
const andyWalking=new Image(),andyPassing=new Image(),andyIdleArt=new Image();let andyPassingReady=false;let andyActive=false,andyWanted=false,andyFacing=0,andyIdleArtReady=false,andyDiagonal=null;
const andySidePause=1150;
const altWalking=new Image(),altIdle=new Image();let altWalkReady=false,altIdleReady=false,altPlayer=null;
const altRoster={aya:{id:'npc17',index:0,idle:1},ellis:{id:'npc18',index:1,idle:2},nia:{id:'npc19',index:2,idle:3}};
try{
 const profile=JSON.parse(localStorage.getItem('rift-runner.pilot-profile.v1'));
 andyWanted=pilotUsesNpc16(profile);
 if(!andyWanted&&Object.hasOwn(altRoster,profile?.avatar))altPlayer=altRoster[profile.avatar];
 else if(!andyWanted&&profile&&!Object.hasOwn(profile,'avatar'))altPlayer=Object.values(altRoster).find(a=>a.id===profile.npcId)??null;
}catch{}
if(altPlayer){altWalking.src='./mechanic-training-v3-npc17-19-walk.webp';altIdle.src='./npc-storage-pilot-crew-aligned.webp';}
if(andyWanted){andyWalking.src='./mechanic-training-v3-npc16-walk.webp';andyPassing.src='./mechanic-training-v3-npc16-pass-unified.webp';andyIdleArt.src='./npc-storage-pilot-crew-aligned.webp';}
const approved=new Image(),floor=new Image(),player=new Image(),idleAtlas=new Image(),info=document.createElement('canvas');
approved.src='./mechanic-training-approved.webp';
floor.src='./mechanic-training-underlay.webp';
// The furniture is still extracted against the shared original underlay.
// A vessel can replace the visible floor without changing any sprites or hitboxes.
const roomFloorPath=document.documentElement.dataset.roomFloor;
const roomFloor=roomFloorPath?new Image():null;
if(roomFloor)roomFloor.src=roomFloorPath;
player.src='./mechanic-training-pilot-v2.webp';
idleAtlas.src='./mechanic-training-idle-fold-v1.webp';
const headArt=new Image();
headArt.src='./mechanic-training-v2-heads.webp';
const castArt=new Image();castArt.src='./mechanic-training-v3-approved-cast.webp';
const ivoApproved=new Image();ivoApproved.src='./mechanic-training-v3-ivo-orange.webp';
info.width=screenSurface.w;info.height=screenSurface.h;
function surface(image){
 const c=document.createElement('canvas');c.width=W;c.height=H;
 const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,W,H);return ctx;
}
function buildSprites(){
 const full=surface(approved),clean=surface(floor);
 for(const p of props){
  if(p.src||p.standingArt||p.seatedArt!==undefined)continue;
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

const roomSoundKey='rift-runner.sound.v1';
let bootAudio=null,bootBuffer=null,bootLoading=null,lastBootAt=-Infinity;
function roomSoundOn(){
 try{return localStorage.getItem(roomSoundKey)!=='off';}catch{return true;}
}
function loadBootStep(context){
 if(bootBuffer||bootLoading)return;
 bootLoading=(async()=>{
  for(const url of ['./footstep05.ogg','./footstep05.mp3']){
   try{
    const r=await fetch(url);if(!r.ok)continue;
    const buffer=await context.decodeAudioData(await r.arrayBuffer());
    if(bootAudio===context)bootBuffer=buffer;
    return;
   }catch{}
  }
 })().finally(()=>{if(bootAudio===context)bootLoading=null;});
}
function unlockBootSteps(e){
 if(!e.isTrusted||document.hidden||!roomSoundOn())return;
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(!Audio)return;
 try{
  if(!bootAudio||bootAudio.state==='closed'){bootAudio=new Audio();bootBuffer=null;bootLoading=null;lastBootAt=-Infinity;}
  if(bootAudio.state!=='running')bootAudio.resume().catch(()=>{});
  loadBootStep(bootAudio);
 }catch{}
}
function playBootStep(){
 const context=bootAudio;
 if(!context||!bootBuffer||context.state!=='running'||document.hidden||!roomSoundOn()||context.currentTime-lastBootAt<.14)return;
 try{
  const source=context.createBufferSource(),level=context.createGain();
  source.buffer=bootBuffer;
  level.gain.value=.50;source.connect(level);level.connect(context.destination);
  source.onended=()=>{source.disconnect();level.disconnect();};
  source.start();lastBootAt=context.currentTime;
 }catch{}
}
canvas.addEventListener('pointerdown',unlockBootSteps,{passive:true});
canvas.addEventListener('pointerup',unlockBootSteps,{passive:true});
window.addEventListener('keydown',e=>{if(Object.hasOwn(motion,e.key)||Object.hasOwn(motion,e.key.toLowerCase()))unlockBootSteps(e);});
let walked=0,moving=false,lastIdlePose=-1,idleSince=null;
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
motionPreference.addEventListener('change',()=>{dirty=true;});
let x=425,y=1538,vw,vh,scale,offsetX=0,camera=0,dpr=1,last=0,path=[],target=null,keys=new Set(),active=false,dirty=true;
const traineeAtlas=new Image();traineeAtlas.src='./seated-trainee-glance-matched.webp';
const tipPanel=document.getElementById('trainee-tip'),tipText=document.getElementById('trainee-tip-text'),tipClose=document.getElementById('trainee-tip-close');
const nextTrainingTip=trainingTipDeck();
const bifrostRoomTips=[
 'Welcome to Bifrost’s mechanic room. Take a seat by the training screen or walk around the deck.',
 'Check your loadout and hull in the Hangar before launch. The Simulator won’t change your career record.',
 'Bifrost has its own takeoff pad. Wait until you’ve cleared the deck before turning back toward it.',
 'A landing clearance is specific to the ship you called. Follow the marked ring to the assigned pad.'
];
let bifrostRoomTip=0;
const heardRankLines=new Set();
function traineeDialogue(npc){
 if(isBifrostRoom)return bifrostRoomTips[bifrostRoomTip++%bifrostRoomTips.length];
 const missions=window.RiftMissions,career=missions?.getCareerRank?.(),starter=!!missions?.getStarter?.();
 if(npc.standingArt)return standingDialogue(npc,career,starter);
 const line=traineeRankLine(career,starter),key=JSON.stringify([missions?.generation?.(),career?.id,starter]);
 if(line&&!heardRankLines.has(key)){heardRankLines.add(key);return line;}
 return nextTrainingTip();
}
let talkingTo=null,pendingTrainee=null,traineeAtlasReady=false;
let pendingChair=null,seatedChair=null;
const standButton=document.getElementById('stand-up');
function sitInChair(chair){
 const [a,b]=chairEntrance(chair);
 pendingChair=null;
 if(Math.hypot(x-a,y-b)>.5){hint();return;}
 seatedChair=chair;
 keys.clear();path=[];target=null;
 canvas.dataset.seatedChair=chair.id;
 standButton.hidden=false;
 dirty=true;hint();
}
function standUp(focus=false){
 if(!seatedChair)return;
 seatedChair=null;
 delete canvas.dataset.seatedChair;
 standButton.hidden=true;
 idleSince=null;andyDiagonal=null;walked=0;dirty=true;hint();
 if(focus)canvas.focus({preventScroll:true});
}
standButton.addEventListener('click',()=>standUp(true));
function requestChair(chair){
 closeTraineeTip();
 pendingTrainee=null;pendingChair=null;keys.clear();path=[];target=null;dirty=true;
 const approach=chairRoute(x,y,chair);
 if(!approach){status.textContent='No clear path to that chair';return;}
 if(!approach.length){sitInChair(chair);return;}
 pendingChair=chair;path=approach;target=path.at(-1);
 status.textContent='Walking to the chair…';
 canvas.focus({preventScroll:true});
}
const seatCrowns=new WeakMap();
function rearCrown(img,col,row){
 let cells=seatCrowns.get(img);if(!cells){cells=new Map();seatCrowns.set(img,cells);}
 const id=col+':'+row;if(cells.has(id))return cells.get(id);
 const area=document.createElement('canvas');area.width=48;area.height=46;
 const ink=area.getContext('2d',{willReadFrequently:true});ink.drawImage(img,col+30,row,48,46,0,0,48,46);
 const pixels=ink.getImageData(0,0,48,46).data;
 let crown=17;
 outer:for(let y=0;y<46;y++)for(let x=0;x<48;x++)if(pixels[(y*48+x)*4+3]>=160){crown=y;break outer;}
 cells.set(id,crown);return crown;
}
function drawSeatedPlayer(chair){
 // Same rear-facing cel the player walks with, no recoloring or rescaling.
 // Crop the lower part of the cel and paint the chair back in front of it.
 const cx=chair.x+chair.w/2,topOfHead=chair.footY-41,bottom=chair.footY+30;
 ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.beginPath();ctx.rect(cx-36,topOfHead,72,bottom-topOfHead);ctx.clip();
 if(andyActive||altWalkReady){
  const img=andyActive?andyWalking:altWalking,col=(andyActive?0:altPlayer.index*3+1)*108,row=468;
  const top=topOfHead-rearCrown(img,col,row),height=bottom-top;
  ctx.drawImage(img,col,row,108,height,cx-54,top,108,height);
 }else drawPilotCel(player,0,414,cx-PILOT_DRAW_W/2,topOfHead-9,PILOT_DRAW_W,PILOT_DRAW_H,pilotWalkHeadWidths[3][0]);
 ctx.restore();
}
const dialogueView=tipPanel&&window.RiftNpcDialogue?.create({
 panel:tipPanel,text:tipText,measure:document.getElementById('trainee-tip-measure'),live:document.getElementById('trainee-tip-live'),reveal:document.getElementById('trainee-tip-reveal'),
 reducedMotion:()=>motionPreference.matches
});
function placeTraineeBubble(){
 if(!talkingTo)return;
 const npc=talkingTo.npc;
 dialogueView.place({x:offsetX+(npc.x+npc.w/2)*scale,y:(npc.y+21-camera)*scale+Math.max(0,(vh-H*scale)/2),roomWidth:vw,roomHeight:vh,gap:Math.max(22,31*scale)});
}
function closeTraineeTip(focus=false){
 if(!talkingTo)return false;
 talkingTo=null;delete canvas.dataset.conversationFacing;dialogueView.hide();dirty=true;hint();
 if(focus)canvas.focus({preventScroll:true});
 return true;
}
function openTraineeTip(npc){
 if(!npcInteractionSpot(x,y,npc))return;
 const pose=npcInteractionFacing(x,y,npc);
 talkingTo={npc,facing:pose.trainee,standingFacing:pose.standing,playerPose:pose};
 canvas.dataset.conversationFacing=pose.id;
 path=[];keys.clear();target=null;dirty=true;
 document.getElementById('trainee-tip-speaker').textContent=isBifrostRoom?(npc===presenter?'Bifrost instructor':npc.standingArt?'Bifrost deck crew':'Bifrost trainee'):npc.name??(npc===presenter?'Training instructor':'Mechanic trainee');
 dialogueView.show(traineeDialogue(npc));placeTraineeBubble();status.textContent='';
 tipClose.focus({preventScroll:true});
}
tipClose?.addEventListener('click',()=>closeTraineeTip(true));
function requestTraineeInteraction(npc){
 closeTraineeTip();
 pendingTrainee=null;path=[];target=null;keys.clear();dirty=true;
 const approach=npcInteractionRoute(x,y,npc);
 if(!approach){status.textContent=npc.standingArt?'Can’t get close to that crew member':'Can’t get close to that trainee';return;}
 if(approach.length===0){openTraineeTip(npc);return;}
 pendingTrainee=npc;path=approach;target=path.at(-1);
 status.textContent=npc.standingArt?'Walking over to the crew member…':'Walking over to the trainee…';canvas.focus({preventScroll:true});
}
function finishTraineeApproach(){
 const npc=pendingTrainee;pendingTrainee=null;
 if(npc&&npcInteractionSpot(x,y,npc))openTraineeTip(npc);else hint();
}
function hint(){status.textContent=seatedChair?'Tap the floor to get up':matchMedia('(pointer: coarse)').matches?'Tap an empty chair to sit':'Click an empty chair to sit';}
function resize(){const rect=canvas.getBoundingClientRect();vw=rect.width;vh=rect.height;dpr=Math.min(3,devicePixelRatio||1);dirty=true;canvas.width=Math.round(vw*dpr);canvas.height=Math.round(vh*dpr);scale=Math.min(vw/W,vh/640);offsetX=(vw-W*scale)/2;}
function move(dx,dy){if(free(x+dx,y))x+=dx;if(free(x,y+dy))y+=dy;}
// Keep the original head and foot anchors. Redistribute two pixels of height
// only within the overalls around the waist, on the unbroken passing artwork.
const andyWaistSlices=[[0,90,0,90],[90,103,90,105],[103,119,105,119],[119,156,119,156]];
function drawAndyPassing(face,left,top){
 for(const [from,end,to,bottom] of andyWaistSlices){
  ctx.drawImage(andyPassing,0,face*156+from,108,end-from,left,top+to,108,bottom-to);
 }
}
function render(t){
 const dt=Math.min(.032,(t-last)/1000||0);last=t;
 const readyForDiagonal=!seatedChair&&!talkingTo&&(andyActive&&andyIdleArtReady||altPlayer&&altIdleReady)&&andyDiagonal===null&&idleSince!==null&&t-idleSince>=andySidePause;
 const repaint=dirty||keys.size||path.length||moving||readyForDiagonal||(!seatedChair&&!andyActive&&!altPlayer&&!motionPreference.matches&&idleMotionPose(t-(idleSince??t))!==lastIdlePose);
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
   if(x===a&&y===b){path.shift();if(!path.length){target=null;if(pendingChair)sitInChair(pendingChair);else finishTraineeApproach();}}
  }else{path=[];target=null;pendingTrainee=null;pendingChair=null;hint();}
 }
 const vx=x-previousX,vy=y-previousY;
 moving=vx!==0||vy!==0;
 const facing=pilotFacing(vx,vy);
 if(moving)andyFacing=facing;
 if(moving&&!seatedChair){const before=walked;walked+=Math.abs(vx)+Math.abs(vy);if(crossedBootContact(before,walked))playBootStep();idleSince=null;andyDiagonal=null;}
 else{walked=0;idleSince??=t;lastIdlePose=motionPreference.matches?0:idleMotionPose(t-idleSince);if(readyForDiagonal)andyDiagonal=Math.random()<.5?-1:1;}
 const windowHeight=vh/scale;
 camera=Math.max(0,Math.min(Math.max(0,H-windowHeight),y-windowHeight*.56));
 if(talkingTo)placeTraineeBubble();
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingQuality='high';ctx.fillStyle='#1c2d40';ctx.fillRect(0,0,vw,vh);
 ctx.translate(offsetX,-camera*scale+Math.max(0,(vh-H*scale)/2));ctx.scale(scale,scale);
 ctx.drawImage(roomFloor?.naturalWidth?roomFloor:floor,0,0,W,H);
 if(target){ctx.strokeStyle='#a9efffac';ctx.lineWidth=3;ctx.beginPath();ctx.arc(...target,13,0,Math.PI*2);ctx.stroke();}
 function paintPlayer(){
  ctx.fillStyle='#07122080';ctx.beginPath();ctx.ellipse(x,y,20,5.5,0,0,Math.PI*2);ctx.fill();
  if(talkingTo){
   const pose=talkingTo.playerPose,selected=andyWanted?0:altPlayer?.idle,art=andyWanted?andyIdleArt:altIdle;
   const ready=andyWanted?andyIdleArtReady:altIdleReady;
   if(selected!==undefined&&ready){
    ctx.save();ctx.translate(x,y+2);if(pose.diagonal&&pose.mirror)ctx.scale(-1,1);
    ctx.drawImage(art,selected*108,pose.side===3?312:pose.diagonal?156:0,108,156,-54,-156,108,156);ctx.restore();
   }else if(andyActive||altWalkReady){
    const image=andyActive?andyWalking:altWalking,column=andyActive?0:altPlayer.index*3+1;
    ctx.drawImage(image,column*108,pose.side*156,108,156,x-54,y-154,108,156);
   }else{
    drawPilotCel(player,0,pose.side*138,x-PILOT_DRAW_W/2,y-PILOT_DRAW_H+PILOT_FOOT_OFFSET,PILOT_DRAW_W,PILOT_DRAW_H,pilotWalkHeadWidths[pose.side][0]);
   }
   return;
  }
  if(andyActive){
   if(!moving&&andyDiagonal!==null){ctx.save();ctx.translate(x,y+2);ctx.scale(andyDiagonal,1);ctx.drawImage(andyIdleArt,0,156,108,156,-54,-156,108,156);ctx.restore();}
   else {const c=moving?strideFrame(walked):0,face=moving?andyFacing:2;
    const pass=moving&&c===0&&andyPassingReady;
    if(pass)drawAndyPassing(face,x-54,y-154);
    else ctx.drawImage(andyWalking,c*108,face*156,108,156,x-54,y-154,108,156);
   }
   return;
  }
  if(altPlayer&&(altWalkReady||altIdleReady)){
   if(moving&&altWalkReady){
    const column=[0,1,2,1][Math.floor(walked/33)%4];
    ctx.drawImage(altWalking,(altPlayer.index*3+column)*108,andyFacing*156,108,156,x-54,y-154,108,156);
   }else if(altIdleReady){
    ctx.save();ctx.translate(x,y+2);if(andyDiagonal===-1)ctx.scale(-1,1);
    ctx.drawImage(altIdle,altPlayer.idle*108,andyDiagonal===null?0:156,108,156,-54,-156,108,156);ctx.restore();
   }else ctx.drawImage(altWalking,(altPlayer.index*3+1)*108,2*156,108,156,x-54,y-154,108,156);
   return;
  }
  if(!moving&&!motionPreference.matches){
   const f=lastIdlePose;
   ctx.drawImage(smoothIdleCel(f),x-PILOT_DRAW_W/2,y-PILOT_DRAW_H+PILOT_FOOT_OFFSET,PILOT_DRAW_W,PILOT_DRAW_H);
  }else{
   const column=moving?strideFrame(walked):0;
   drawPilotCel(player,column*92,facing*138,x-PILOT_DRAW_W/2,y-PILOT_DRAW_H+PILOT_FOOT_OFFSET,PILOT_DRAW_W,PILOT_DRAW_H,pilotWalkHeadWidths[facing][column]);
  }
 }
 let drawn=!!seatedChair;
 for(const p of renderOrder){
  if(p===seatedChair)drawSeatedPlayer(p);
  if(!drawn&&((p===talkingTo?.npc&&p.seatedArt!==undefined)||p.y+p.h>y)){paintPlayer();drawn=true;}
  if(p.shadow&&p!==ivo){ctx.fillStyle='#0712207a';ctx.beginPath();ctx.ellipse(p.x+p.w*(p.shadowCenter??.63),p.y+p.h-4,19,5,0,0,Math.PI*2);ctx.fill();}
  if(p.standingArt){
   const {row}=p.standingArt,facing=p===talkingTo?.npc?(talkingTo.standingFacing??p.standingArt.facing):p.standingArt.facing,cell=facing===3?2:facing===0?0:1;
   ctx.save();ctx.translate(p.x+p.w/2,p.y+p.h-2);
   if(facing===2)ctx.scale(-1,1);
   if(p===ivo){
    // Keep the two foot contacts aligned with the authored pose, including the mirrored diagonal.
    const feet=cell===1?[[-13,-1,11],[18,-11,10]]:cell===2?[[-14,-1,10],[13,-1,10]]:[[-18,-1,10],[16,-1,10]];
    ctx.fillStyle='#0a14245e';ctx.beginPath();for(const [sx,sy,rx] of feet){ctx.moveTo(sx+rx,sy);ctx.ellipse(sx,sy,rx,3.5,0,0,Math.PI*2);}ctx.fill();
   }
   if(p===ivo)ctx.drawImage(ivoApproved,cell*80,0,80,148,-40,-148,80,148);
   else ctx.drawImage(castArt,cell*108,row*156,108,156,-54,-156,108,156);
   ctx.restore();
  }else if(p.seatedArt!==undefined){
   const at=[p.x+p.w/2-40.5,p.y+p.h-64,81,64];
   if(traineeAtlasReady&&talkingTo?.npc===p&&talkingTo.facing!==null){
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.drawImage(traineeAtlas,talkingTo.facing*81,p.seatedArt*64,81,64,...at);
    ctx.restore();
   }else ctx.drawImage(castArt,p.seatedArt*81,780,81,64,...at);
  }else if(p===presenter&&headArt.naturalWidth){
   ctx.drawImage(p.sprite,0,32,89,98,p.x,p.y+32,p.w,p.h-32);
   ctx.drawImage(headArt,42,0,40,46,p.x+36,p.y-12,40,46);
  }else if(p===presenter)drawCrewSprite(ctx,p.sprite,0,0,89,130,p.x,p.y,p.w,p.h,32,56,1);
  else if(p.src&&p.faceLeft){
   ctx.save();ctx.translate(p.x+p.w,p.y);ctx.scale(-1,1);ctx.drawImage(p.sprite,0,0,p.w,p.h);ctx.restore();
  }else if(p===baldMechanic){ctx.save();ctx.imageSmoothingEnabled=false;if(!p.silhouette){const c=document.createElement('canvas');c.width=p.sprite.naturalWidth;c.height=p.sprite.naturalHeight;const ink=c.getContext('2d');ink.drawImage(p.sprite,0,0);ink.globalCompositeOperation='source-in';ink.fillStyle='#22151b';ink.fillRect(0,0,c.width,c.height);p.silhouette=c;}const edge=p.h/p.sprite.naturalHeight;for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]])ctx.drawImage(p.silhouette,p.x+dx*edge,p.y+dy*edge,p.w,p.h);ctx.drawImage(p.sprite,p.x,p.y,p.w,p.h);ctx.restore();}
  else if(p.src)ctx.drawImage(p.sprite,p.x,p.y,p.w,p.h);
  else if(emptyChairs.includes(p)){
   // Every chair uses the smaller backrest; keep its feet in place.
   const shell=chairs[p.footY===914?0:p.footY===1124?6:11];
   ctx.drawImage(shell.sprite,p.x,p.footY+shell.y-shell.footY);
  }else ctx.drawImage(p.sprite,p.x,p.y);
  if(p.id===screenSurface.anchor)ctx.drawImage(info,p.x+screenSurface.dx,p.y+screenSurface.dy);
 }
 if(!drawn)paintPlayer();
 requestAnimationFrame(render);
}
canvas.addEventListener('pointerdown',e=>{
 if(!active||e.button!==0)return;
 const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left-offsetX)/scale,b=(e.clientY-r.top-Math.max(0,(vh-H*scale)/2))/scale+camera;
 if(a<0||a>W||b<0||b>H)return;
 const chair=emptyChairAt(a,b);
 if(seatedChair){
  const same=chair===seatedChair;
  standUp(true);
  if(same)return;
 }
 if(pendingTrainee||pendingChair){pendingTrainee=null;pendingChair=null;path=[];target=null;dirty=true;}
 const npc=tapNpc(renderOrder,a,b);
 if((npc?.seatedArt!==undefined||standingTalkers.includes(npc))&&dialogueView){requestTraineeInteraction(npc);return;}
 closeTraineeTip();
 if(chair){requestChair(chair);return;}
 if(npc){const facing=turnNpc(npc);if(facing!==null){dirty=true;status.textContent=['Front view','Facing right','Facing left','Back view'][facing]+' · tap again to turn';}else status.textContent='This NPC has one pose';return;}
 const next=route(x,y,a,b);path=next;target=next.at(-1)||null;dirty=true;
 status.textContent=next.length?'Moving · tap another spot to redirect':'No clear path · try an aisle';
 canvas.focus({preventScroll:true});
});
window.addEventListener('keydown',e=>{
 if(talkingTo){if(e.key==='Escape'){e.preventDefault();closeTraineeTip(true);}return;}
 if(!active||e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.key==='Escape'&&(seatedChair||pendingTrainee||pendingChair)){
  e.preventDefault();standUp(true);pendingTrainee=null;pendingChair=null;path=[];target=null;dirty=true;hint();return;
 }
 if(e.key==='Enter'&&document.activeElement===canvas&&!e.repeat){
  const nearby=emptyChairs.map(c=>[c,Math.hypot(x-chairEntrance(c)[0],y-chairEntrance(c)[1])]).sort((a,b)=>a[1]-b[1])[0];
  if(seatedChair||nearby[1]<=64){e.preventDefault();if(seatedChair)standUp(true);else requestChair(nearby[0]);}
  return;
 }
 const k=e.key.length===1?e.key.toLowerCase():e.key;
 if(!Object.hasOwn(motion,k)||document.activeElement?.id==='back')return;
 e.preventDefault();standUp(true);keys.add(k);pendingTrainee=null;pendingChair=null;path=[];target=null;dirty=true;hint();
});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)keys.clear();});
const load=image=>image.decode();
load(traineeAtlas).then(()=>{traineeAtlasReady=true;dirty=true;}).catch(()=>{});
const renderOrder=[...props].sort((a,b)=>a.y+a.h-b.y-b.h);
const replacements=props.filter(p=>p.src&&!p.standingArt).map(p=>{p.sprite=new Image();p.sprite.src=p.src;return load(p.sprite);});
Promise.all([load(approved),load(floor),...(roomFloor?[load(roomFloor).catch(()=>{})]:[]),load(player),load(idleAtlas),load(headArt).catch(()=>{}),load(castArt),load(ivoApproved),...(altPlayer?[load(altWalking).then(()=>{altWalkReady=true;canvas.dataset.playerSprite=altPlayer.id;}).catch(()=>{}),load(altIdle).then(()=>{altIdleReady=true;if(!altWalkReady)canvas.dataset.playerSprite=altPlayer.id;}).catch(()=>{})]:[]),...(andyWanted?[load(andyWalking).then(()=>{andyActive=true;canvas.dataset.playerSprite='npc16';}).catch(()=>{}),load(andyPassing).then(()=>{andyPassingReady=true;}).catch(()=>{}),load(andyIdleArt).then(()=>{andyIdleArtReady=true;}).catch(()=>{})]:[]),...replacements]).then(()=>{buildSprites();resize();new ResizeObserver(resize).observe(canvas);active=true;canvas.dataset.ready='true';hint();requestAnimationFrame(render);}).catch(()=>{status.textContent='Deck artwork could not load. Refresh to try again.';});
})();
