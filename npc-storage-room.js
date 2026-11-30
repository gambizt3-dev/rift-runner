(()=>{'use strict';
const W=1000,R=13,STEP=15,SPEED=315;
const registry=[{"id":"npc01","name":"Ivo Chen","state":"stored","atlas":"ivo","cell":0,"v3SceneId":"ivo-chen","category":"mechanics"},{"id":"npc02","name":"Bald mechanic","state":"stored","atlas":"standing","cell":4,"v3SceneId":"bald-mechanic","category":"mechanics"},{"id":"npc03","name":"Deck trainee","state":"stored","atlas":"standing","cell":0,"v3SceneId":"standing-crew-0","category":"federal-navy"},{"id":"npc04","name":"Clipboard crew","state":"stored","atlas":"standing","cell":1,"v3SceneId":"standing-crew-1","category":"federal-navy"},{"id":"npc05","name":"Crew lead","state":"stored","atlas":"standing","cell":2,"v3SceneId":"standing-crew-2","category":"federal-navy"},{"id":"npc06","name":"Training instructor","state":"stored","atlas":"standing","cell":3,"v3SceneId":"training-instructor","category":"federal-navy"},{"id":"npc07","name":"Seated mechanic A","state":"live","atlas":"seated","cell":0,"v3SceneId":"seated-pilot-0","category":"mechanics"},{"id":"npc08","name":"Seated mechanic B","state":"live","atlas":"seated","cell":1,"v3SceneId":"seated-pilot-5","category":"mechanics"},{"id":"npc09","name":"Seated mechanic C","state":"live","atlas":"seated","cell":2,"v3SceneId":"seated-pilot-6","category":"mechanics"},{"id":"npc10","name":"Seated mechanic D","state":"live","atlas":"seated","cell":3,"v3SceneId":"seated-pilot-11","category":"mechanics"},{"id":"npc11","name":"Helmeted pilot","state":"stored","atlas":"legacy","cell":1,"v3SceneId":"helmeted-pilot","category":"federal-navy"},{"id":"npc12","name":"Torch mechanic","state":"stored","atlas":"concept","cell":0,"v3SceneId":null,"category":"mechanics"},{"id":"npc13","name":"Toolbelt mechanic","state":"stored","atlas":"concept","cell":1,"v3SceneId":null,"category":"mechanics"},{"id":"npc14","name":"Slate mechanic","state":"stored","atlas":"concept","cell":2,"v3SceneId":null,"category":"mechanics"},{"id":"npc15","name":"Pegasus astronaut","state":"stored","atlas":"eva","cell":0,"v3SceneId":null,"category":"mechanics"},{"id":"npc16","name":"Andy · Mechanic","state":"stored","atlas":"pilotCrew","cell":0,"v3SceneId":null,"profileAvatar":"andy","category":"players","gender":"Male"},{"id":"npc17","name":"Aya · Mechanic","state":"stored","atlas":"pilotCrew","cell":1,"v3SceneId":null,"profileAvatar":"aya","category":"players","gender":"Female"},{"id":"npc18","name":"Ellis · Mechanic","state":"stored","atlas":"pilotCrew","cell":2,"v3SceneId":null,"profileAvatar":"ellis","category":"players","gender":"Male"},{"id":"npc19","name":"Nia · Mechanic","state":"stored","atlas":"pilotCrew","cell":3,"v3SceneId":null,"profileAvatar":"nia","category":"players","gender":"Female"},{"id":"npc20","name":"Original V3 walking pilot","state":"stored","atlas":"legacyPlayer","cell":0,"v3SceneId":null,"category":"players","gender":"Male"},{"id":"npc21","name":"Palatian","state":"stored","atlas":"palatian","cell":0,"v3SceneId":null,"category":"palatians","singlePose":true},{"id":"npc22","name":"Serein dock worker","state":"stored","atlas":"sereinWorker","cell":0,"v3SceneId":null,"category":"mechanics","singlePose":true,"sourceId":"bay-worker"},{"id":"npc23","name":"Leena · Off duty","state":"stored","atlas":"offDutyLeena","cell":0,"v3SceneId":null,"category":"federal-navy","singlePose":true},{"id":"npc24","name":"Tomas · Off duty","state":"stored","atlas":"offDutyTomas","cell":0,"v3SceneId":null,"category":"federal-navy","singlePose":true}];
const zoneDefs=[['federal-navy','REPUBLIC NAVY PILOTS','#77b8ed'],['mechanics','MECHANICS','#efa970'],['players-female','PLAYERS · FEMALE','#7fd1b0'],['players-male','PLAYERS · MALE','#7fd1b0'],['palatians','PALATIANS','#b0ddd5']];
let zoneTop=153;
const zones=zoneDefs.map(([key,label,col])=>{
 const entries=registry.filter(n=>n.category===key||n.category==='players'&&key==='players-'+n.gender?.toLowerCase()),height=75+Math.ceil(entries.length/4)*242;
 const top=zoneTop; zoneTop+=height+36;
 return {key,label,col,entries,top,height};
});
const H=zoneTop+180;
const poseRowAtlas=a=>a==='concept'||a==='pilotCrew';
const poses=['Front','Diagonal right','Diagonal left','Back'];
const lookup={ivo:[80,148],standing:[108,156],legacy:[80,148],concept:[108,156],eva:[108,156],pilotCrew:[108,156],legacyPlayer:[92,138],seated:[81,64],palatian:[108,164],sereinWorker:[66,148],offDutyLeena:[80,148],offDutyTomas:[80,148]};
const layout=zones.flatMap(z=>z.entries.map((npc,i)=>{
 const tileBase=z.top+229+Math.floor(i/4)*242;
 return {...npc,x:149+i%4*234,y:tileBase-(npc.atlas==='seated'?62:0),tileBase,col:z.col,facing:npc.atlas==='seated'?3:1};
}));
const depth=n=>n.y+(n.atlas==='seated'?70:0);
const drawOrder=[...layout].sort((a,b)=>depth(a)-depth(b));
const blocks=layout.map(n=>[n.x-(n.atlas==='seated'?32:27),n.y-21,n.atlas==='seated'?64:54,n.atlas==='seated'?74:24]);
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

function nextFacing(n){if(n.singlePose)return n.facing;if(n.atlas==='seated')return 3;return n.facing=[1,3,0,2][n.facing];}
const hit=(a,b)=>layout.find(n=>Math.abs(a-n.x)<61&&b>=n.y-(n.atlas==='seated'?68:n.singlePose?164:160)&&b<=n.y+(n.atlas==='seated'?116:55));
if(typeof module!=='undefined'){module.exports={layout,hit,free,clear,route,nextFacing,H,poseRowAtlas,zones};return;}
const canvas=document.querySelector('#deck'), ctx=canvas.getContext('2d'),status=document.querySelector('#status'), save=document.querySelector('#sprite-export');
const urls={offDutyLeena:'npc-leena-off-duty.webp',offDutyTomas:'npc-tomas-off-duty.webp',sereinWorker:'serein-bay-worker.webp',palatian:'palatian-v3-idle.webp',ivo:'mechanic-training-v3-ivo-orange.webp',standing:'mechanic-training-v3-approved-cast.webp',legacy:'mechanic-training-v3-standing.webp',concept:'npc-storage-concepts.webp?v=2',eva:'npc-storage-astronaut.webp',pilotCrew:'npc-storage-pilot-crew-aligned.webp',legacyPlayer:'mechanic-training-pilot-v2.webp',chair:'npc-storage-chair.webp',player:'mechanic-training-pilot-v2.webp'};
const images={};
let x=500,y=H-105,scale=1,w=0,h=0,ox=0,oy=0,camera=0,dpr=1,ready=false,path=[],keys=new Set(),selected=null,last=0,lastFace=0,travel=0,paint=true,wasMoving=false;
const keysToMove={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],w:[0,-1],s:[0,1],a:[-1,0],d:[1,0]};
function resize(){const r=canvas.getBoundingClientRect();w=r.width;h=r.height;dpr=Math.min(3,devicePixelRatio||1);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);scale=Math.min(w/W,h/860);ox=(w-W*scale)/2;oy=Math.max(0,(h-H*scale)/2);paint=true;}
function label(msg){status.textContent=msg;}
function step(dx,dy){if(free(x+dx,y))x+=dx;if(free(x,y+dy))y+=dy;}
const world=document.createElement('canvas');world.width=W;world.height=H;
function fillRoom(){
 const g=world.getContext('2d');g.fillStyle='#17293b';g.fillRect(0,0,W,H);g.fillStyle='#263e53';g.fillRect(24,24,W-48,H-48);
 for(let yy=30,i=0;yy<H-28;yy+=80,i++)for(let xx=30,j=0;xx<W-28;xx+=94,j++){
  g.fillStyle=['#354b60','#34495d','#374e62','#32485c'][(i*7+j*3+i*j)%4];g.fillRect(xx,yy,91,77);
  g.fillStyle='#476478';g.fillRect(xx,yy,91,2);g.fillStyle='#233448';g.fillRect(xx+86,yy+69,3,3);g.fillRect(xx+4,yy+6,3,3);
 }
 g.lineWidth=5;g.strokeStyle='#6a91a5';g.strokeRect(24,24,W-48,H-48);g.lineWidth=2;g.strokeStyle='#4dbaca';g.strokeRect(15,15,W-30,H-30);
 for(const z of zones){
  g.save();g.globalAlpha=.11;g.fillStyle=z.col;g.fillRect(33,z.top,W-66,z.height);g.restore();
  g.fillStyle=z.col;g.font='700 30px ui-monospace,monospace';g.textAlign='left';g.fillText(z.label,59,z.top+44);
  g.save();g.strokeStyle=z.col;g.globalAlpha=.38;g.lineWidth=4;g.beginPath();g.moveTo(59,z.top+55);g.lineTo(941,z.top+55);g.stroke();g.restore();
  for(const n of layout.filter(n=>n.category===z.key)){
   g.save();g.translate(n.x,n.tileBase-11);g.scale(1,.52);g.globalAlpha=.38;g.fillStyle=z.col;g.strokeStyle=z.col;g.lineWidth=6;g.lineCap='square';
   if(z.key==='federal-navy'){
    g.beginPath();g.moveTo(-72,-23);g.lineTo(-34,-23);g.lineTo(0,6);g.lineTo(34,-23);g.lineTo(72,-23);g.lineTo(53,0);g.lineTo(0,27);g.lineTo(-53,0);g.closePath();g.fill();
   }else if(z.key==='mechanics'){
    for(const s of [-1,1]){g.save();g.scale(s,1);g.beginPath();g.moveTo(38,-25);g.lineTo(64,-25);g.lineTo(46,-6);g.lineTo(62,7);g.lineTo(78,-12);g.lineTo(78,12);g.lineTo(60,28);g.lineTo(48,24);g.lineTo(28,44);g.lineTo(18,32);g.lineTo(40,10);g.lineTo(34,0);g.closePath();g.fill();g.restore();}
   }else{
    for(const s of [-1,1]){g.beginPath();g.moveTo(s*36,-23);g.lineTo(s*60,0);g.lineTo(s*36,23);g.moveTo(s*49,-23);g.lineTo(s*73,0);g.lineTo(s*49,23);g.stroke();}
   }
   g.restore();
  }
 }
 g.fillStyle='#163243';g.fillRect(238,58,524,80);g.strokeStyle='#63c1d1';g.strokeRect(238,58,524,80);
 g.fillStyle='#dcf8ff';g.textAlign='center';g.font='700 35px system-ui';g.fillText('PEGASUS  //  NPC STORAGE',500,110);
}
function character(n){
 const cx=n.x,cy=n.y,a=n.atlas,cell=n.facing===3?2:n.facing===0?0:1,img=images[a==='seated'?'standing':a];
 if(n.singlePose){const [sw,sh]=lookup[a];ctx.drawImage(img,cx-sw/2,cy-sh,sw,sh);return;}
 if(a==='seated'){
  ctx.drawImage(img,n.cell*81,780,81,64,cx-40.5,cy-64,81,64);
  ctx.drawImage(images.chair,cx-30,cy-8,60,88);
 }else{
  ctx.fillStyle='#13233295';ctx.beginPath();ctx.ellipse(cx,cy,26,7,0,0,Math.PI*2);ctx.fill();
  const [sw,sh]=lookup[a];const sx=a==='legacyPlayer'?0:poseRowAtlas(a)?n.cell*108:cell*sw,sy=a==='legacyPlayer'?[0,2,1,3][n.facing]*138:poseRowAtlas(a)?cell*156:a==='ivo'?0:n.cell*sh;
  ctx.save();ctx.translate(cx,cy);if(n.facing===2&&a!=='legacyPlayer')ctx.scale(-1,1);ctx.drawImage(img,sx,sy,sw,sh,-sw/2,-sh,sw,sh);ctx.restore();
 }
}
function idPlate(n){
 const yy=n.tileBase+48;
 ctx.font='700 24px ui-monospace,monospace';ctx.textAlign='center';
 ctx.lineWidth=5;ctx.strokeStyle='#1a2c3c';ctx.strokeText(n.id,n.x,yy);
 ctx.fillStyle=selected===n?'#ffffff':n.col;ctx.fillText(n.id,n.x,yy);
 if(selected===n) {ctx.fillStyle=n.col;ctx.fillRect(n.x-27,yy+6,54,2);}
}
function player(moving){ctx.fillStyle='#0b192b91';ctx.beginPath();ctx.ellipse(x,y,21,6,0,0,Math.PI*2);ctx.fill();const f=moving?[1,0,2,0][Math.floor(travel/33)%4]:0;ctx.drawImage(images.player,f*92,lastFace*138,92,138,x-42,y-123,84,126);}
function render(t){
 const dt=Math.min(.04,(t-last)/1000||0);last=t;
 const prevX=x,prevY=y;const [dx,dy]=keysToMove[[...keys].at(-1)]??[0,0];
 if(dx||dy)step(dx*SPEED*dt,dy*SPEED*dt);
 else if(path.length){const [a,b]=path[0];const delta=SPEED*dt;const dX=a-x,dY=b-y;
  step(dX?Math.sign(dX)*Math.min(Math.abs(dX),delta):0,dX?0:Math.sign(dY)*Math.min(Math.abs(dY),delta));
  if(Math.abs(x-a)<.01&&Math.abs(y-b)<.01){path.shift();if(!path.length)label('Tap floor to walk · NPC to browse');}
  else if(x===prevX&&y===prevY&&dt>0)path=[];
 }
 const moving=x!==prevX||y!==prevY;
 if(moving){lastFace=x<prevX?1:x>prevX?2:y<prevY?3:0;travel+=Math.abs(x-prevX)+Math.abs(y-prevY);paint=true;}
 if(wasMoving!==moving){wasMoving=moving;paint=true;}
 if(!paint&&!path.length){requestAnimationFrame(render);return;}paint=false;
 camera=Math.max(0,Math.min(Math.max(0,H-h/scale),y-h/scale*.66));
 ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#101a27';ctx.fillRect(0,0,w,h);ctx.translate(ox,oy-camera*scale);ctx.scale(scale,scale);
 ctx.drawImage(world,0,0);for(const n of layout)idPlate(n);
 let done=false;for(const n of drawOrder){if(!done&&y<depth(n)){player(moving);done=true;}character(n);}if(!done)player(moving);
 requestAnimationFrame(render);
}
canvas.addEventListener('pointerdown',e=>{if(!ready||e.button!==0)return;const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left-ox)/scale,b=(e.clientY-r.top-oy)/scale+camera;
 if(a<0||a>W||b<0||b>H)return;
 const npc=hit(a,b);if(npc){nextFacing(npc);selected=npc;save.hidden=false;label(npc.id+' · '+npc.name+(npc.gender?' · '+npc.gender:'')+' · '+(npc.atlas==='seated'?'Seated asset':npc.singlePose?'Idle pose':poses[npc.facing])+' · '+(npc.state==='live'?'V3 cast':'Stored'));paint=true;return;}
 path=route(x,y,a,b);selected=null;save.hidden=true;paint=true;label(path.length?'Moving…':'Tap a clear spot on the floor');canvas.focus({preventScroll:true});
});
save.addEventListener('click',()=>{
 const n=selected;if(!n)return;
 const a=n.atlas,cell=n.facing===3?2:n.facing===0?0:1,[sw,sh]=lookup[a];
 const img=images[a==='seated'?'standing':a],sx=a==='legacyPlayer'?0:a==='seated'?n.cell*81:poseRowAtlas(a)?n.cell*108:cell*sw;
 const sy=a==='legacyPlayer'?[0,2,1,3][n.facing]*138:a==='seated'?780:poseRowAtlas(a)?cell*156:a==='ivo'?0:n.cell*sh;
 const out=document.createElement('canvas');out.width=sw;out.height=sh;
 const g=out.getContext('2d');if(n.facing===2&&a!=='legacyPlayer'){g.translate(sw,0);g.scale(-1,1);}
 if(n.singlePose)g.drawImage(img,0,0,sw,sh);else g.drawImage(img,sx,sy,sw,sh,0,0,sw,sh);
 out.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.download=n.id+'-'+(a==='seated'?'seated':n.singlePose?'idle':['front','right','left','back'][n.facing])+'.png';link.href=url;link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);},'image/png');
});
window.addEventListener('keydown',e=>{const k=e.key.length===1?e.key.toLowerCase():e.key;if(!ready||e.altKey||e.ctrlKey||e.metaKey||!Object.hasOwn(keysToMove,k))return;e.preventDefault();keys.add(k);path=[];paint=true;});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));
window.addEventListener('blur',()=>keys.clear());
Promise.all(Object.entries(urls).map(async([k,url])=>{const img=new Image();img.src='./'+url;await img.decode();images[k]=img;})).then(()=>{fillRoom();resize();new ResizeObserver(resize).observe(canvas);ready=true;label('Tap floor to walk · NPC to browse');requestAnimationFrame(render);}).catch(()=>label('NPC art could not load. Reload the room.'));
})();

