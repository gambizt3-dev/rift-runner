'use strict';
// Shared flight effects. Story chapters do not own shield rules.
(()=>{
const TAU=Math.PI*2,clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const smoothBerth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function resolveHit(charge,damage,kinetic){
 const amount=Math.max(0,damage??0),hp=Math.max(0,charge-amount);
 return {hp,depleted:charge>0&&hp===0,through:charge<=0?amount:kinetic?Math.max(0,amount-charge):0};
}
function boundaryEntry(ship,{rx,ry},x,y,dx,dy){
 const px=(x-ship.x)/rx,py=(y-ship.y)/ry,c=px*px+py*py-1;
 if(c<=0)return null; // a shot already inside may leave
 const vx=dx/rx,vy=dy/ry,a=vx*vx+vy*vy,b=px*vx+py*vy,d=b*b-a*c;
 if(a<=0||d<0)return null;
 const hit=(-b-Math.sqrt(d))/a;
 return hit>=0&&hit<=1?hit:null;
}
function contourContains({edges},x,y){return edges.every(({nx,ny,m})=>nx*x+ny*y<=m+1e-6);}
function contourEntry(shape,x,y,dx,dy){
 if(contourContains(shape,x,y))return null;
 let lo=0,hi=1;
 for(const {nx,ny,m} of shape.edges){
  const delta=nx*dx+ny*dy,gap=m-nx*x-ny*y;
  if(Math.abs(delta)<1e-10){if(gap<0)return null;continue;}
  if(delta<0)lo=Math.max(lo,gap/delta);else hi=Math.min(hi,gap/delta);
  if(lo>hi)return null;
 }
 return lo;
}
function contourPoint(shape,angle,scale=1){
 const dx=shape.rx*Math.cos(angle),dy=shape.ry*Math.sin(angle);
 let r=Infinity;
 for(const {nx,ny,m} of shape.edges){const d=nx*dx+ny*dy;if(d>0)r=Math.min(r,m/d);}
 return [dx*r*scale,dy*r*scale];
}
function addLargeShieldRipple(ship,yaw,{rx,ry},at,clock,penetrated,depleted,localBreak=false,ricochet=null){
 const c=Math.cos(yaw),n=Math.sin(yaw),x=at.x-ship.x,y=at.y-ship.y;
 ship.shieldFullCue=null;
 const angle=Math.atan2((y*c-x*n)/ry,(x*c+y*n)/rx);
 if(ship.shieldBreakDesign==='whole'){
  const held=ship.shieldWholeBreak??={waves:[],collapseAt:-Infinity};
  if(depleted){held.collapseAt=clock;ship.shieldRipples.length=0;}
  held.waves.push({at:clock,angle,x:x*c+y*n,y:y*c-x*n,spark:!penetrated||depleted,collapse:depleted,ricochet});
  while(held.waves.length>8||clock-held.waves[0].at>.68)held.waves.shift();
  return;
 }
 const oldBreach=ship.shieldV2Half;
 if(oldBreach&&!oldBreach.rejoined&&Math.cos(angle-oldBreach.angle)>0)oldBreach.lastHitAt=clock;
 let tear=0;
 if(localBreak){
  let nearest=null,window=.46;
  for(const other of ship.shieldRipples){
   const gap=Math.abs(Math.atan2(Math.sin(angle-other.angle),Math.cos(angle-other.angle)));
   if(other.localBreak&&clock-other.at<=.50&&gap<=window){nearest=other;window=gap;}
  }
  if(nearest)tear=Math.min(4,(nearest.tear??0)+1);
 }
 ship.shieldRipples.push({angle,at:clock,broken:depleted||penetrated||localBreak,penetrated,depleted,localBreak,tear,fxX:ship.x,fxY:ship.y,fxYaw:yaw});
 if(localBreak&&depleted&&!ship.shieldV2HalfSpent){
  ship.shieldV2HalfSpent=true;
  if(!oldBreach||oldBreach.rejoined){
   ship.shieldV2Half=ship.shieldRipples.at(-1);
   ship.shieldV2Half.lastHitAt=clock;
  }
 }
 if(ship.shieldRipples.length>8)ship.shieldRipples.shift();
}
function createVisuals(g,rules,motion){
 const shipDefinitions={shieldRules:rules};
 const isAstral=ship=>ship.shieldBreakDesign==='whole';
function scaleShieldHexMesh(rx,ry){
 const r=clamp(Math.min(rx,ry)*.23,18,52),dx=Math.sqrt(3)*r,dy=1.5*r;
 const nx=Math.ceil(rx/dx)+1,ny=Math.ceil(ry/dy)+1,verts=[];
 for(let row=-ny;row<=ny;row++)for(let col=-nx;col<=nx;col++){
  const x=(col+(row&1)*.5)*dx,y=row*dy;
  if((x/(rx+2*r))**2+(y/(ry+2*r))**2>1)continue;
  for(let k=0;k<6;k++){
   const a=Math.PI/6+k*Math.PI/3,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
   // Bend the lattice around the dome rather than laying a flat grid over it.
   verts.push(px*(1.13-.18*(py/ry)**2),py*(1.09-.14*(px/rx)**2));
  }
 }
 if(typeof Path2D==='function'){
  const path=new Path2D();traceScaleShieldHex(path,verts);return {path,verts};
 }
 return {verts};
}
function traceScaleShieldHex(path,verts){
 for(let i=0;i<verts.length;i+=12){
  path.moveTo(verts[i],verts[i+1]);
  for(let j=2;j<12;j+=2)path.lineTo(verts[i+j],verts[i+j+1]);
  path.closePath();
 }
}
function paintScaleShieldHaze(ship,rx,ry,z,fade){
 const mesh=ship.shieldHex??=scaleShieldHexMesh(rx,ry);
 g.globalAlpha=fade*.055;g.fillStyle=isAstral(ship)?'#9d53eb':'#52adf7';g.fillRect(-rx,-ry,rx*2,ry*2);
 g.globalAlpha=fade*.145;g.strokeStyle=isAstral(ship)?'#c398ff':'#86d6ff';g.lineWidth=clamp(.7/z,.7,3);
 if(mesh.path)g.stroke(mesh.path);
 else{g.beginPath();traceScaleShieldHex(g,mesh.verts);g.stroke();}
}
function shieldBreakCells(mesh,rx,ry,angle,shape){
 const [x,y]=shape?contourPoint(shape,angle):[rx*Math.cos(angle),ry*Math.sin(angle)],cells=[];
 for(let i=0;i<mesh.verts.length;i+=12){
  const v=mesh.verts.slice(i,i+12);
  if(!v.some((px,j)=>j%2===0&&(shape?contourContains(shape,px,v[j+1]):(px/rx)**2+(v[j+1]/ry)**2<1)))continue;
  const cx=(v[0]+v[6])*.5,cy=(v[1]+v[7])*.5;
  cells.push({v,cx,cy,d:(cx-x)**2+(cy-y)**2});
 }
 return cells.sort((a,b)=>a.d-b.d).slice(0,3);
}
function makeScaleShieldChips(hit,ship){
 // Seed once per impact. Rendering never advances the gameplay RNG.
 let seed=(Math.round(hit.at*1e6)^Math.imul(Math.round(hit.angle*1e5),1597334677)^Math.imul(Math.round(ship.x),3812015801)^Math.imul(Math.round(ship.y),958282823))>>>0;
 const random=()=>{
  seed=(seed+0x6D2B79F5)>>>0;
  let n=Math.imul(seed^(seed>>>15),seed|1);
  n^=n+Math.imul(n^(n>>>7),n|61);
  return ((n^(n>>>14))>>>0)/4294967296;
 };
 const count=5+Math.floor(random()*6);
 return Array.from({length:count},(_,i)=>({
  size:.48+random()*.87,section:(i+.18+random()*.64)/count-.5,depth:3+random()*14,
  light:.6+random()*.4,yaw:random()*TAU,shape:.45+random()*.42
 }));
}
function shieldFractureArc(rx,ry,a){
 const span=Math.min(rx,ry),tangent=Math.hypot(rx*Math.sin(a),ry*Math.cos(a));
 return clamp((span*.95+32)/tangent,.34,1.3);
}
function paintScaleShieldFractures(hit,ship,rx,ry,age,z){
 const a=hit.angle,span=Math.min(rx,ry),arc=shieldFractureArc(rx,ry,a);
 const inner=1-Math.min(.42,54/span);
 const chips=hit.chips??=makeScaleShieldChips(hit,ship);
 // A broken strip hangs in place. The annular opening clips the glass
 // to the crack, leaving both the outer rim and the shield center clean.
 g.save();g.beginPath();g.ellipse(0,0,rx,ry,0,a-arc/2,a+arc/2);
 g.ellipse(0,0,rx*inner,ry*inner,0,a+arc/2,a-arc/2,true);g.closePath();g.clip();
 for(const chip of chips){
  const r=clamp(7/z,7,20)*chip.size;
  const angle=a+arc*chip.section*.83,inset=1-Math.min((1-inner)*.67,(r*.9+chip.depth)/span);
  const bob=motion?.matches?0:Math.sin(chip.yaw+age*2.5)*1.15;
  g.save();g.translate(rx*inset*Math.cos(angle)-Math.sin(angle)*bob,ry*inset*Math.sin(angle)+Math.cos(angle)*bob);g.rotate(angle+chip.yaw+bob*.04);
  g.globalAlpha=(1-age)**2*.89*chip.light;g.fillStyle='#9ad9ff';
  g.beginPath();g.moveTo(-r,-r*.3);g.lineTo(r*chip.shape,-r*.65);g.lineTo(r*.35,r*.78);g.closePath();g.fill();
  g.restore();
 }
 g.restore();
}
const {reducedCollapseSeconds:shieldCollapseFadeTime,collapseSeconds:shieldCollapsePulseTime}=shipDefinitions.shieldRules;
function paintScaleShieldCollapse(hit,rx,ry,z,clock){
 const reduced=!!motion?.matches,age=(clock-hit.at)/(reduced?shieldCollapseFadeTime:shieldCollapsePulseTime);
 if(age<0||age>=1)return;
 const phase=(age*3)%1;
 // Three short blue glows, with a dark interval between them and each a
 // little weaker. Reduced motion keeps the original single dimming fade.
 const envelope=(1-age)**(reduced?1.5:.9);
 const pulse=reduced?1:Math.sin(Math.PI*clamp((phase+.12)/.78,0,1))**2;
 if(pulse<.003)return;
 const fade=envelope*pulse,pinch=1-smoothBerth(age)*(reduced?.38:.16);
 g.save();
 g.globalAlpha=fade*.075;g.fillStyle='#8bd6ff';
 g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);g.fill();
 g.globalAlpha=fade*.54;g.strokeStyle='#c9eaff';g.lineWidth=(2+3*fade)/z;
 g.beginPath();g.ellipse(0,0,rx*pinch,ry*pinch,0,0,TAU);g.stroke();
 g.globalAlpha=fade*.18;g.strokeStyle='#6c8aff';g.lineWidth=6/z;
 g.beginPath();g.ellipse(0,0,rx*pinch,ry*pinch,0,0,TAU);g.stroke();
 g.restore();
}
function fullShieldWavePhase(ship,clock,full){
 // Each hull gets its own visual-only clock; flashes never affect combat RNG.
 if(!full){ship.shieldFullCue=null;return null;}
 const cue=ship.shieldFullCue??={seed:(Math.imul(Math.round(ship.x*8),1597334677)^Math.imul(Math.round(ship.y*8),958282823)^Math.round(clock*1e5))>>>0,nextAt:null,startedAt:-Infinity};
 function nextAt(){
  cue.seed=(Math.imul(cue.seed,1664525)+1013904223)>>>0;
  return clock+4+2*(cue.seed/4294967296);
 }
 if(cue.nextAt===null)cue.nextAt=nextAt();
 if(clock>=cue.nextAt){cue.startedAt=clock;cue.nextAt=nextAt();}
 const age=(clock-cue.startedAt)/(motion?.matches?shipDefinitions.shieldRules.reducedWaveSeconds:shipDefinitions.shieldRules.fullWaveSeconds);
 return age>0&&age<1?age:null;
}
function fullShieldShimmerMesh(ship,rx,ry,contour){
 if(ship.shieldShimmerMesh)return ship.shieldShimmerMesh;
 const source=(ship.shieldHex??=scaleShieldHexMesh(rx,ry)).verts,verts=[];
 const limit=(1-13/Math.min(rx,ry))**2;
 // Whole, inset hexes keep even the soft glow off the ellipse boundary.
 for(let i=0;i<source.length;i+=12){
  const cell=source.slice(i,i+12);
  if(cell.every((x,j)=>j%2||(contour?contourContains(contour,x/.97,cell[j+1]/.97):(x/rx)**2+(cell[j+1]/ry)**2<=limit)))verts.push(...cell);
 }
 if(typeof Path2D==='function'){
  const path=new Path2D();traceScaleShieldHex(path,verts);
  return ship.shieldShimmerMesh={verts,path};
 }
 return ship.shieldShimmerMesh={verts};
}
function paintFullShieldWave(ship,rx,ry,z,phase,contour=null){
 const mesh=fullShieldShimmerMesh(ship,rx,ry,contour),reduced=!!motion?.matches;
 // A soft band reveals just the moving slice of the lattice. The broad
 // trailing edge fades the cells and the faint edge shading behind it.
 const trail=ry*.94,front=ry*.49,head=-ry-front+phase*(2*ry+front+trail);
 const envelope=Math.min(1,phase*6,(1-phase)*7)*(reduced?.68:1);
 g.save();
 if(contour)traceContour(contour);else{g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);}g.clip();
 const wash=g.createLinearGradient(0,reduced?-ry:head-trail,0,reduced?ry:head+front);
 const stops=isAstral(ship)
  ?['#8951e400','#9857ee57','#b982ffb0','#eed7ff','#d8afffbf','#8951e400']
  :['#378cf700','#51a7f457','#79d7ffb0','#c5f3ff','#9ae7ffbf','#378cf700'];
 [0,.23,.48,.66,.78,1].forEach((stop,i)=>wash.addColorStop(stop,stops[i]));
 // Tint only the portion of the edge that the wave reaches. These
 // low-opacity layers sit inside the dome, softer than a strike outline.
 const haze=clamp(4/z,4,16);
 g.strokeStyle=wash;
 if(contour)traceContour(contour,1-haze/Math.min(rx,ry));else{g.beginPath();g.ellipse(0,0,rx-haze*1.4,ry-haze*1.4,0,0,TAU);}
 g.globalAlpha=envelope*.045;g.lineWidth=haze*2.45;g.stroke();
 g.globalAlpha=envelope*.055;g.lineWidth=haze*1.25;g.stroke();
 if(contour){traceContour(contour,.998);g.globalAlpha=envelope*.48;g.lineWidth=2.4/z;g.lineJoin='round';g.stroke();}
 const line=clamp(2.15/z,1.7,8);
 g.strokeStyle=wash;
 if(!mesh.path){g.beginPath();traceScaleShieldHex(g,mesh.verts);}
 g.globalAlpha=envelope*.19;g.lineWidth=line*2.75;
 if(mesh.path)g.stroke(mesh.path);else g.stroke();
 g.globalAlpha=envelope*.86;g.lineWidth=line;
 if(mesh.path)g.stroke(mesh.path);else g.stroke();
 g.restore();
}
function traceContour(shape,scale=1){
 g.beginPath();
 shape.points.forEach(([x,y],i)=>i?g.lineTo(x*scale,y*scale):g.moveTo(x*scale,y*scale));
 g.closePath();
}
function traceContourArc(shape,angle,span,scale=1){
 g.beginPath();
 for(let i=0;i<=24;i++){
  const [x,y]=contourPoint(shape,angle-span+2*span*i/24,scale);
  if(i)g.lineTo(x,y);else g.moveTo(x,y);
 }
}
function latticeEdge(v,i){
 const j=(i+2)%12,point=k=>Math.round(v[k]*10)+','+Math.round(v[k+1]*10);
 return [point(i),point(j)].sort().join('/');
}
function inwardShieldCells(hit,ship,rx,ry,shape,age){
 const mesh=ship.shieldHex??=scaleShieldHexMesh(rx,ry);
 const base=hit.cells??=shieldBreakCells(mesh,rx,ry,hit.angle,shape);
 if(!hit.tear&&!hit.depleted)return base;
 if(!hit.inwardCells){
  const [x,y]=shape?contourPoint(shape,hit.angle):[rx*Math.cos(hit.angle),ry*Math.sin(hit.angle)];
  const qx=x/rx,qy=y/ry,len=Math.hypot(qx,qy),ux=qx/len,uy=qy/len;
  const pool=[];
  for(let k=0;k<mesh.verts.length;k+=12){
   const v=mesh.verts.slice(k,k+12),cx=(v[0]+v[6])*.5,cy=(v[1]+v[7])*.5;
   const dx=(x-cx)/rx,dy=(y-cy)/ry,depth=dx*ux+dy*uy,side=Math.abs(dx*uy-dy*ux);
   if(depth<.12*len||depth>.87*len||side>.46*len||base.some(c=>c.cx===cx&&c.cy===cy))continue;
   if(shape?!contourContains(shape,cx,cy):(cx/rx)**2+(cy/ry)**2>=1)continue;
   pool.push({v,cx,cy,depth,score:depth+side*1.25});
  }
  pool.sort((a,b)=>a.score-b.score);
  const border=new Set(base.flatMap(c=>Array.from({length:6},(_,i)=>latticeEdge(c.v,i*2))));
  hit.inwardCells=[];
  while(hit.inwardCells.length<Math.max(hit.depleted?1:0,hit.tear*2)){
   const n=pool.findIndex(c=>Array.from({length:6},(_,i)=>latticeEdge(c.v,i*2)).some(k=>border.has(k)));
   if(n<0)break;
   const [cell]=pool.splice(n,1);hit.inwardCells.push(cell);
   for(let i=0;i<12;i+=2)border.add(latticeEdge(cell.v,i));
  }
 }
 const count=motion?.matches?hit.inwardCells.length:Math.min(hit.inwardCells.length,Math.max(0,Math.floor(age/.042)));
 return count?base.concat(hit.inwardCells.slice(0,count)):base;
}
function localShieldHoles(ship,hits,rx,ry,shape,clock,half){
 const unique=new Map((half&&half.age<.96?half.cells:[]).map(c=>[c.cx+','+c.cy,c]));
 for(const hit of hits)for(const cell of inwardShieldCells(hit,ship,rx,ry,shape,clock-hit.at))
  unique.set(cell.cx+','+cell.cy,cell);
 return [...unique.values()];
}
function clipLocalShieldHoles(cells,rx,ry){
 if(!cells.length)return;
 g.beginPath();g.rect(-rx*2,-ry*2,rx*4,ry*4);
 for(const cell of cells)traceScaleShieldHex(g,cell.v);
 g.clip('evenodd');
}
function drawLooseShieldFacet(light,seconds,life,brightScale=1){
 const remaining=clamp(1-seconds/life,0,1);
 // One glint on release; afterward the shard is a dim, drifting silhouette.
 const glint=(1-smoothBerth(seconds/.055))*brightScale;
 g.globalAlpha=remaining**1.5*light*(.30+.48*glint);
 g.fillStyle=glint>.22?'#a2dbff':'#588bbb';
}
function paintLocalShieldChips(hit,ship,rx,ry,age,z,shape,yaw){
 const chips=hit.chips??=makeScaleShieldChips(hit,ship),span=Math.min(rx,ry);
 const arc=shieldFractureArc(rx,ry,hit.angle),reduced=!!motion?.matches,t=reduced?0:age;
 g.save();
 if(!reduced){
  g.rotate(-yaw);g.translate(hit.fxX-ship.x,hit.fxY-ship.y);g.rotate(hit.fxYaw);
 }
 for(const chip of chips){
  const r=clamp(6/z,5,15)*chip.size,a=hit.angle+arc*chip.section*.82;
  const scale=1-(r*.6+chip.depth)/span;
  const [x,y]=shape?contourPoint(shape,a,scale):[rx*scale*Math.cos(a),ry*scale*Math.sin(a)];
  const heading=a+Math.sin(chip.yaw)*1.36,drift=t*(15+chip.depth*1.8);
  g.save();g.translate(x+Math.cos(heading)*drift,y+Math.sin(heading)*drift);g.rotate(a+chip.yaw+t*Math.cos(chip.yaw)*1.4);
  drawLooseShieldFacet(chip.light,age*.6,.6,hit.tear?.45:1);
  g.beginPath();g.moveTo(-r,-r*.3);g.lineTo(r*chip.shape,-r*.65);g.lineTo(r*.35,r*.78);g.closePath();g.fill();g.restore();
 }
 // Inset shards hug the surviving lattice where it borders the opening.
 const mesh=ship.shieldHex??=scaleShieldHexMesh(rx,ry);
 const cells=inwardShieldCells(hit,ship,rx,ry,shape,age*.6),edgeKey=latticeEdge;
 if(hit.insetCellCount!==cells.length){hit.insetCellCount=cells.length;hit.insetChips=null;}
 const edges=hit.insetChips??=(()=>{
  const cutEdges=new Map(),allEdges=new Map(),result=[];
  for(let k=0;k<mesh.verts.length;k+=12){
   const v=mesh.verts.slice(k,k+12);
   for(let i=0;i<12;i+=2){const key=edgeKey(v,i);allEdges.set(key,(allEdges.get(key)??0)+1);}
  }
  for(const {v} of cells)for(let i=0;i<12;i+=2){const key=edgeKey(v,i);cutEdges.set(key,(cutEdges.get(key)??0)+1);}
  for(const cell of cells)for(let i=0;i<12;i+=2){
   const {v,cx,cy}=cell,j=(i+2)%12,id=edgeKey(v,i);
   if(cutEdges.get(id)!==1||allEdges.get(id)!==2)continue;
   const x=(v[i]+v[j])*.5,y=(v[i+1]+v[j+1])*.5;
   if(shape?!contourContains(shape,x,y):(x/rx)**2+(y/ry)**2>=.99)continue;
   const dx=cx-x,dy=cy-y,angle=Math.atan2(v[j+1]-v[i+1],v[j]-v[i]),half=Math.hypot(v[j]-v[i],v[j+1]-v[i])*.5;
   result.push({id,x,y,dx,dy,angle,half,arrival:Math.max(0,(hit.inwardCells?.indexOf(cell)??-1)+1)*.042});
  }
  return result;
 })();
 // Seed only a few irregularly spaced flecks. Never trace a full cell rim.
 const loose=hit.looseInsetChips??=new Map();
 const starting=edges.filter(e=>!e.arrival);
 if(!loose.size&&starting.length){
  const first=Math.floor((chips[0].yaw/TAU)*starting.length);
  loose.set(starting[first].id,starting[first]);
  if(starting.length>3){
   const second=(first+1+Math.floor((starting.length-1)*chips[1].light*.75))%starting.length;
   loose.set(starting[second].id,starting[second]);
  }
 }
 for(let i=0;i<(hit.inwardCells?.length??0);i++){
  const cell=hit.inwardCells[i],seconds=age*.6-(motion?.matches?0:(i+1)*.042);
  if(seconds<0||seconds>=.24)continue;
  for(let j=0;j<3;j++){
   const chip=chips[(i*3+j)%chips.length],a=chip.yaw+j*TAU/3;
   const drift=motion?.matches?0:seconds*36;
   const r=clamp(4/z,3,10)*chip.size;
   g.save();g.translate(cell.cx+Math.cos(a)*(r+drift),cell.cy+Math.sin(a)*(r+drift));g.rotate(a);
   drawLooseShieldFacet(chip.light,seconds,.24,hit.tear?.64:1);
   g.beginPath();g.moveTo(-r,-r*.34);g.lineTo(r,-r*.22);g.lineTo(0,r*.85);g.closePath();g.fill();g.restore();
  }
 }
 let i=0;
 for(const e of loose.values()){
  const chip=chips[i++%chips.length],travel=reduced?0:Math.max(0,age*.6-e.arrival),inset=.23+travel*(1+chip.light);
  const r=Math.min(e.half*.36,clamp(4/z,3,10))*(.83+chip.light*.21);
  const along=(chip.shape-.66)*e.half*2.4+travel*24*Math.sin(chip.yaw);
  g.save();g.translate(e.x+e.dx*inset+Math.cos(e.angle)*along,e.y+e.dy*inset+Math.sin(e.angle)*along);
  g.rotate(e.angle+(chip.shape-.66)*.9+Math.cos(chip.yaw)*travel*2.3);
  drawLooseShieldFacet(chip.light,Math.max(0,age*.6-e.arrival),.6,.48);
  g.strokeStyle=g.fillStyle;g.lineWidth=clamp(.75/z,.65,2);
  const side=Math.sign(Math.cos(e.angle)*e.dy-Math.sin(e.angle)*e.dx)||1;
  g.beginPath();g.moveTo(-r,-r*.23*side);g.lineTo(r*.9,-r*.1*side);g.lineTo(r*.26,r*side);g.closePath();g.fill();g.stroke();
  g.restore();
 }
 g.restore();
}
function paintContourShieldImpact(ship,camera,shape,clock,yaw,full){
 const {rx,ry}=shape,z=camera.zoom,half=halfBreach(ship,rx,ry,shape,clock);
 const hits=ship.shieldRipples.filter(hit=>clock-hit.at<.6);
 const collapse=ship.shieldRipples.find(hit=>hit.depleted&&clock-hit.at<(motion?.matches?shieldCollapseFadeTime:shieldCollapsePulseTime));
 const wave=fullShieldWavePhase(ship,clock,full);
 if(!hits.length&&!collapse&&wave===null&&!half)return;
 g.save();g.translate(ship.x,ship.y);g.rotate(yaw);g.globalCompositeOperation='lighter';
 if(wave!==null&&!hits.length&&!collapse){
  paintFullShieldWave(ship,rx,ry,z,wave,shape);
 }
 if(collapse){
  const age=clamp((clock-collapse.at)/(motion?.matches?shieldCollapseFadeTime:shieldCollapsePulseTime),0,1);
  g.globalAlpha=(1-age)*.4;g.strokeStyle='#c9eaff';g.lineWidth=3/z;
  g.save();clipFarShieldHalf(half,rx,ry);traceContour(shape,1-age*.12);g.stroke();g.restore();
 }
 if(hits.length){
  const strength=Math.max(...hits.map(hit=>1-(clock-hit.at)/.6));
  g.save();traceContour(shape);g.clip();
  clipLocalShieldHoles(localShieldHoles(ship,hits.filter(hit=>hit.localBreak),rx,ry,shape,clock,half),rx,ry);
  paintScaleShieldHaze(ship,rx,ry,z,strength);
  for(const hit of hits){
   const [x,y]=contourPoint(shape,hit.angle),age=(clock-hit.at)/.6,r=(27+age*83)/Math.sqrt(z);
   const bloom=g.createRadialGradient(x,y,0,x,y,r);
   bloom.addColorStop(0,isAstral(ship)?'#eed6ff':'#d7f8ff');bloom.addColorStop(.35,isAstral(ship)?'#a765f79e':'#55b9ff9e');bloom.addColorStop(1,isAstral(ship)?'#9858e900':'#3bacff00');
   g.globalAlpha=(1-age)**2*.74;g.fillStyle=bloom;g.fillRect(x-r,y-r,r*2,r*2);
  }
  g.restore();
  g.save();clipFarShieldHalf(half,rx,ry);g.globalAlpha=strength*.24;g.strokeStyle='#72bcea';g.lineWidth=2.2/z;traceContour(shape);g.stroke();g.restore();
  for(const hit of hits){
   const age=(clock-hit.at)/.6;
   if(hit.localBreak){paintLocalShieldChips(hit,ship,rx,ry,age,z,shape,yaw);continue;}
   g.globalAlpha=(1-age)*.8;g.lineWidth=(hit.broken?4:2.5)/z;g.lineCap='round';
   g.strokeStyle=isAstral(ship)?'#dfbcff':hit.broken?'#a4d5ff':'#a6f4ff';traceContourArc(shape,hit.angle,.08+age*.64,1+age*.018);g.stroke();
  }
 }
 paintHalfBreachShards(half,ship,yaw,z);
 g.restore();
}
function paintLargeShieldImpact(ship,camera,shape,clock,yaw,full=false){
 if(isAstral(ship))return paintAstralLattice(ship,camera,shape,clock,yaw);
 if(shape.points)return paintContourShieldImpact(ship,camera,shape,clock,yaw,full);
 const {rx,ry}=shape,half=halfBreach(ship,rx,ry,undefined,clock);
 const collapseTime=motion?.matches?shieldCollapseFadeTime:shieldCollapsePulseTime;
 const ripples=ship.shieldRipples.filter(hit=>clock-hit.at<.6);
 const collapse=ship.shieldRipples.find(hit=>hit.depleted&&clock-hit.at<collapseTime);
 const wave=fullShieldWavePhase(ship,clock,full);
 if(!ripples.length&&!collapse&&wave===null&&!half)return;
 const z=camera.zoom;
 g.save();g.translate(ship.x,ship.y);g.rotate(yaw);g.globalCompositeOperation='lighter';
 if(collapse){g.save();clipFarShieldHalf(half,rx,ry);paintScaleShieldCollapse(collapse,rx,ry,z,clock);g.restore();}
 if(wave!==null&&!ripples.length&&!collapse)paintFullShieldWave(ship,rx,ry,z,wave);
 if(!ripples.length){paintHalfBreachShards(half,ship,yaw,z);g.restore();return;}
 const strongest=Math.max(...ripples.map(hit=>1-(clock-hit.at)/.6));
 const breach=[...ripples].reverse().find(hit=>hit.penetrated);
 const opening=collapse&&clock-collapse.at<.6?collapse:breach;
 const cuts=ripples.filter(hit=>hit.localBreak);
 if(breach&&!cuts.includes(breach))cuts.push(breach);
 const cells=localShieldHoles(ship,cuts,rx,ry,undefined,clock,half);
 // One clip keeps haze and bloom inside the dome and leaves the broken
 // hexes transparent, without erasing the ship or stars behind it.
 g.save();g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);g.clip();
 clipLocalShieldHoles(cells,rx,ry);
 paintScaleShieldHaze(ship,rx,ry,z,strongest);
 for(const hit of ripples){
  const age=(clock-hit.at)/.6,fade=1-age,a=hit.angle;
  const x=rx*Math.cos(a),y=ry*Math.sin(a),nx=x/(rx*rx),ny=y/(ry*ry),length=Math.hypot(nx,ny);
  const span=Math.min(rx,ry),depth=span*(.22+age*.48),radius=span*(.41+age*.46);
  const cx=x-nx/length*depth,cy=y-ny/length*depth;
  const bloom=g.createRadialGradient(cx,cy,0,cx,cy,radius);
  bloom.addColorStop(0,hit.broken?'#a4d5ff85':'#80d9ffba');
  bloom.addColorStop(.42,hit.broken?'#557dcb55':'#3bacff72');
  bloom.addColorStop(1,'#3bacff00');
  g.globalAlpha=fade*fade*.58;g.fillStyle=bloom;
  g.fillRect(cx-radius,cy-radius,radius*2,radius*2);
 }
 g.restore();
 g.save();clipFarShieldHalf(half,rx,ry);
 g.globalAlpha=strongest*.18;g.strokeStyle='#72bcea';g.lineWidth=2.2/z;
 g.beginPath();
 if(opening){
  const a=opening.angle,gap=shieldFractureArc(rx,ry,a)/2;
  g.ellipse(0,0,rx,ry,0,a+gap,a+TAU-gap);
 }else g.ellipse(0,0,rx,ry,0,0,TAU);
 g.stroke();g.restore();
 paintHalfBreachShards(half,ship,yaw,z);
 for(const hit of ripples){
  const age=(clock-hit.at)/.6,fade=1-age,a=hit.angle,x=rx*Math.cos(a),y=ry*Math.sin(a);
  const spread=.08+age*.66;
  const r=(12+age*46)/Math.sqrt(z);
  if(hit.broken){
   if(hit.localBreak)paintLocalShieldChips(hit,ship,rx,ry,age,z,undefined,yaw);
   else if(hit.depleted)paintScaleShieldFractures(hit,ship,rx,ry,age,z);
   continue;
  }
  const core=g.createRadialGradient(x,y,0,x,y,r);
  core.addColorStop(0,'#e8ffff');core.addColorStop(.23,'#72daffbc');core.addColorStop(1,'#66aaff00');
  g.globalAlpha=fade*fade*.83;g.fillStyle=core;g.fillRect(x-r,y-r,r*2,r*2);
  for(let wave=0;wave<(motion?.matches?1:2);wave++){
   const offset=(age*9+wave*4)/z,span=spread*(1-wave*.32);
   g.globalAlpha=fade*(wave?.24:.83);g.strokeStyle=isAstral(ship)?(wave?'#a367eb':'#e2beff'):(wave?'#56a5f3':'#a6f4ff');
   g.lineCap='round';g.lineWidth=(wave?5:2.5)/z;
   g.beginPath();g.ellipse(0,0,rx+offset,ry+offset,0,a-span,a+span);g.stroke();
  }
 }
 g.restore();
}

function halfBreach(ship,rx,ry,shape,clock){
 const hit=ship.shieldV2Half,age=hit?clock-hit.at:-1;
 if(age<0||hit.rejoined)return null;
 const last=hit.lastVisualAt??hit.at,quietAt=hit.lastHitAt+.30;
 if((ship.shield??0)>0)hit.reform=clamp((hit.reform??0)+Math.max(0,clock-Math.max(last,quietAt))/.34,0,1);
 if(clock<quietAt)hit.reform=clamp((hit.reform??0)-Math.max(0,clock-last)*5,0,1);
 hit.lastVisualAt=clock;
 if(hit.reform>=1){hit.rejoined=true;return null;}
 if(!hit.halfCells){
  const mesh=ship.shieldHex??=scaleShieldHexMesh(rx,ry),pool=[],byEdge=new Map();
  const ux=Math.cos(hit.angle),uy=Math.sin(hit.angle);
  for(let i=0;i<mesh.verts.length;i+=12){
   const v=mesh.verts.slice(i,i+12),cx=(v[0]+v[6])*.5,cy=(v[1]+v[7])*.5;
   if(cx/rx*ux+cy/ry*uy<-.025)continue;
   if(!v.some((x,k)=>k%2===0&&(shape?contourContains(shape,x,v[k+1]):(x/rx)**2+(v[k+1]/ry)**2<1)))continue;
   const c={v,cx,cy,edges:Array.from({length:6},(_,j)=>latticeEdge(v,j*2))};pool.push(c);
   for(const key of c.edges){const peers=byEdge.get(key)??[];peers.push(c);byEdge.set(key,peers);}
  }
  const [x,y]=shape?contourPoint(shape,hit.angle):[rx*ux,ry*uy];
  const distance=c=>((c.cx-x)/rx)**2+((c.cy-y)/ry)**2;
  pool.sort((a,b)=>distance(a)-distance(b));
  const seed=pool[0],queue=seed?[seed]:[],seen=new Set(queue);
  if(seed)seed.row=0;
  for(let i=0;i<queue.length;i++)for(const key of queue[i].edges)
   for(const peer of byEdge.get(key))if(!seen.has(peer)){seen.add(peer);peer.row=queue[i].row+1;queue.push(peer);}
  const rows=Math.max(1,queue.at(-1)?.row??0);
  hit.halfCells=queue.map(c=>({...c,at:c.row?.07+.24*(c.row-1)/Math.max(1,rows-1):0}));
 }
 hit.cascadeShape??={rx,ry};
 return {hit,age,cells:hit.halfCells.filter(c=>motion?.matches||age>=c.at)};
}
function clipFarShieldHalf(half,rx,ry){
 if(!half||half.age>=.96||(!motion?.matches&&half.age<.27))return;
 const a=half.hit.angle,n=Math.atan2(Math.sin(a)/ry,Math.cos(a)/rx),r=Math.max(rx,ry)*4;
 const x=Math.sin(n)*r,y=Math.cos(n)*r,dx=-Math.cos(n)*r,dy=-Math.sin(n)*r;
 g.beginPath();g.moveTo(-x,y);g.lineTo(x,-y);g.lineTo(x+dx,-y+dy);g.lineTo(-x+dx,y+dy);g.closePath();g.clip();
}
function paintHalfBreachShards(half,ship,yaw,z){
 if(!half)return;
 const {hit,age,cells}=half,reduced=!!motion?.matches;
 const rejoin=smoothBerth(hit.reform??0);
 g.save();
 for(const [i,c] of cells.entries()){
  if(!c.row)continue;
  const seconds=age-(reduced?0:c.at);
  if(seconds<0)continue;
  // A few broken tiles keep the thin outlined look of the Resolute reference.
  // Only the impact-facing cascade supplies cells; the far half cannot detach.
  if(i%3!==2){
   const a=(i*2.399963+.31)%TAU,travel=reduced?0:Math.min(seconds,.17)*(30+(i%7)*5)*(1-rejoin);
   let shake=0;
   if(!reduced){
    const {rx,ry}=hit.cascadeShape;
    for(const impact of ship.shieldRipples){
     const dt=hit.at+age-impact.at;
     if(dt<0||dt>=.14)continue;
     const dx=(c.cx-Math.cos(impact.angle)*rx)/rx,dy=(c.cy-Math.sin(impact.angle)*ry)/ry;
     shake=Math.max(shake,Math.max(0,1-Math.hypot(dx,dy)/.95)*(1-dt/.14));
    }
   }
   const phase=(hit.at+age)*93+i*2.13;
   g.save();g.translate(c.cx+Math.cos(a)*travel+3.3*shake*Math.sin(phase),c.cy+Math.sin(a)*travel+2.5*shake*Math.cos(phase));
   g.rotate(reduced?0:Math.cos(a)*Math.min(seconds,.17)*.85*(1-rejoin)+shake*Math.sin(phase)*.08);
   g.beginPath();
   const shrink=.68+.32*rejoin;
   for(let j=0;j<c.v.length;j+=2){
    const x=(c.v[j]-c.cx)*shrink,y=(c.v[j+1]-c.cy)*shrink;
    if(j)g.lineTo(x,y);else g.moveTo(x,y);
   }
   if(i%4!==0)g.closePath();
   g.globalAlpha=(1-rejoin)*(reduced?.20:.39);
   g.strokeStyle='#88b6dd';g.lineWidth=clamp(1.15/z,1,3.1);g.stroke();g.restore();
  }
  if(seconds>=.22)continue;
  for(let k=0;k<2;k++){
   const a=(i*2.399963+k*2.81)%TAU,r=clamp((2.5+(i+k)%3)/z,3,10),d=r*1.3+(reduced?0:seconds*(17+(i%7)*3));
   g.save();g.translate(c.cx+Math.cos(a)*d,c.cy+Math.sin(a)*d);g.rotate(a+d*.035);
   g.globalAlpha=(1-seconds/.22)**1.4*(reduced?.22:.48);g.fillStyle='#669cc2';
   g.beginPath();g.moveTo(-r,-r*.18);g.lineTo(r,-r*.44);g.lineTo(r*.2,r*.65);g.closePath();g.fill();g.restore();
  }
 }
 g.restore();
}
function wholeShieldFragments(ship,shape){
 const {rx,ry}=shape,mesh=(ship.shieldHex??=scaleShieldHexMesh(rx,ry)).verts;
 const pieces=[];
 const center=poly=>poly.reduce(([x,y],[vx,vy])=>[x+vx/poly.length,y+vy/poly.length],[0,0]);
 const warp=([x,y])=>[x*(1-.13*(y/ry)**2),y*(1-.17*(x/rx)**2)];
 function add(poly,panel=false){
  const [cx,cy]=center(poly),a=Math.random()*TAU;
  const r=Math.sqrt(poly.reduce((sum,[x,y])=>sum+(x-cx)**2+(y-cy)**2,0)/poly.length);
  pieces.push({poly,cx,cy,r,panel,ox:panel?0:Math.cos(a)*r*.13,oy:panel?0:Math.sin(a)*r*.13,
   tilt:panel?0:(Math.random()-.5)*.22,phase:Math.random()*TAU});
 }
 for(let i=0;i<mesh.length;i+=12){
  const poly=Array.from({length:6},(_,j)=>[mesh[i+j*2],mesh[i+j*2+1]]);
  const [cx,cy]=center(poly);
  const inside=shape.edges?contourContains(shape,cx,cy):Math.hypot(cx/rx,cy/ry)<=1;
  if(inside)add(poly.map(warp));
 }
 // Seat the half-hexagons in the two middle seams on each side.
 // Use their actual full-tile neighbors so the seams stay aligned when scaled.
 const radius=clamp(rx*.15,10,24),wide=radius*Math.sqrt(3)/2;
 for(const side of [-1,1]){
  const edge=pieces.filter(f=>!f.panel&&f.cx*side>rx*.77&&Math.abs(f.cy)<ry*.45).sort((a,b)=>a.cy-b.cy);
  const middle=edge.reduce((best,tile)=>!best||Math.abs(tile.cy)<Math.abs(best.cy)?tile:best,null);
  if(!middle)continue;
  const i=edge.indexOf(middle);
  for(const neighbor of [edge[i-1],edge[i+1]]){
   if(!neighbor)continue;
   const cx=(middle.cx+neighbor.cx)/2+side*radius*.30,cy=(middle.cy+neighbor.cy)/2;
   const angle=-Math.atan((neighbor.cx-middle.cx)/(neighbor.cy-middle.cy));
   const c=Math.cos(angle),s=Math.sin(angle);
   const poly=[[0,-radius],[-side*wide,-radius/2],[-side*wide,radius/2],[0,radius]];
   const [x0,y0]=center(poly);
   add(poly.map(([x,y])=>[cx+(x-x0)*c-(y-y0)*s,cy+(x-x0)*s+(y-y0)*c]),true);
  }
 }
 return pieces;
}
function paintAstralReturn(wave,px,py,age,z){
 const [vx,vy,laser]=wave.ricochet,speed=Math.hypot(vx,vy);
 if(!(speed>0))return;
 const origin=wave.returnOrigin??=[px,py];
 // Sample a stable visual spread per impact, independent of gameplay RNG.
 let seed=(Math.imul(Math.round(wave.at*1e5),0x9e3779b1)^Math.imul(Math.round(wave.x*256),0x85ebca6b)^Math.imul(Math.round(wave.y*256),0xc2b2ae35))|0;
 seed=Math.imul(seed^(seed>>>16),0x7feb352d);
 seed=Math.imul(seed^(seed>>>15),0x846ca68b);
 const roll=((seed^(seed>>>16))>>>0)/4294967296;
 const heading=Math.atan2(-vy,-vx)+(roll-.5)*Math.PI*.64;
 const ux=Math.cos(heading),uy=Math.sin(heading),travel=clamp(speed*.65,165,460)*age*(1-age*.72);
 const x=origin[0]+ux*travel,y=origin[1]+uy*travel;
 const tail=Math.min(travel,(laser?18:11)/z),fade=1-smoothBerth((age-.22)/.17);
 g.globalAlpha=fade*.86;g.strokeStyle=laser?'#74d9ff':'#ffbd62';g.lineWidth=clamp(2/z,1.2,4);g.lineCap='round';
 g.beginPath();g.moveTo(x-ux*tail,y-uy*tail);g.lineTo(x,y);g.stroke();
 const core=1.55/z;
 g.globalAlpha=fade;g.fillStyle=laser?'#e6fbff':'#fff2cb';g.fillRect(x-core,y-core,core*2,core*2);
}
function paintAstralSpark(x,y,angle,age,z,panel,reduced){
 const fade=(1-age)**1.5;
 g.globalAlpha=fade*(reduced?.55:.93);
 g.fillStyle=panel?'#fff4c4':'#fff0d3';
 const core=Math.max(.8,1.65/z)*(1-.60*age);
 g.fillRect(x-core,y-core,core*2,core*2);
 if(reduced)return;
 g.strokeStyle=panel?'#ffd771':'#ffd29a';g.lineWidth=clamp(1.2/z,.9,3);g.lineCap='round';
 g.beginPath();
 for(let i=0;i<5;i++){
  const a=angle+(i-2)*.36,dx=Math.cos(a),dy=Math.sin(a);
  const span=(7+(i%3)*3)/z,r=(.6+age*span),tail=Math.min(r,(3+age*4)/z);
  g.moveTo(x+dx*(r-tail),y+dy*(r-tail));
  g.lineTo(x+dx*r,y+dy*r);
 }
 g.stroke();
}
let astralCrystal;
function readAstralCrystal(){
 if(!astralCrystal&&typeof window.Image==='function'){
  astralCrystal=new window.Image();
  astralCrystal.src='data:image/webp;base64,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';
 }
 return astralCrystal?.complete&&astralCrystal.naturalWidth>0?astralCrystal:null;
}
function paintAstralLattice(ship,camera,shape,clock,yaw){
 const hit=ship.shieldWholeBreak,reduced=!!motion?.matches;
 const cached=ship.astralLattice;
 const pieces=cached?.rx===shape.rx&&cached?.ry===shape.ry?cached.pieces:
  (ship.astralLattice={rx:shape.rx,ry:shape.ry,pieces:wholeShieldFragments(ship,shape)}).pieces;
 const z=camera.zoom,cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw);
 const flash=(1-smoothBerth((clock-(hit?.collapseAt??-Infinity))/.095))*(reduced?.3:1);
 const online=ship.shield>0,crystal=online?readAstralCrystal():null,waves=hit?.waves??[],sparkLife=reduced?.10:.17,sparks=new Map(),renderSparks=[],returning=[];
 const manifestAge=Math.max(0,clock-(ship.activeShield?.manifestAt??-Infinity)),manifesting=online&&!reduced&&manifestAge<.94;
 for(const wave of waves){
  const seconds=clock-wave.at,age=seconds/sparkLife;
  const flashHere=wave.spark&&(online||wave.collapse)&&age>=0&&age<1;
  const returnHere=!reduced&&wave.ricochet&&seconds>=0&&seconds<.39;
  if(!flashHere&&!returnHere)continue;
  let tile=null,distance=Infinity;
  for(const piece of pieces){
   const d=(piece.cx-wave.x)**2+(piece.cy-wave.y)**2;
   if(d<distance){distance=d;tile=piece;}
  }
  if(tile){
   if(!sparks.has(tile))sparks.set(tile,[]);
   sparks.get(tile).push({wave,age,seconds,flashHere,returnHere});
  }
 }
 if(!online&&!sparks.size)return;
 g.save();g.globalCompositeOperation='lighter';
 for(const f of pieces){
  if(!online&&!sparks.has(f))continue;
  const tileAngle=Math.atan2(f.cy/shape.ry,f.cx/shape.rx);
  const spread=Math.min(1,Math.hypot(f.cx/shape.rx,f.cy/shape.ry));
  const local=manifestAge-(spread*.47+(f.phase/TAU)*.11),formed=manifesting?smoothBerth(local/.29):1;
  const seam=manifesting&&formed>0?Math.sin(Math.PI*formed):0;
  if(online&&formed===0&&!sparks.has(f))continue;
  let bend=0,glow=0;
  for(const wave of waves){
   const d=tileAngle-wave.angle;
   const travel=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))/Math.PI;
   const a=clock-wave.at-travel*.18;
   if(a<0||a>=.48)continue;
   const energy=smoothBerth(a/.035)*(1-smoothBerth((a-.09)/.39))*(1-.52*travel);
   bend+=energy*Math.cos(a*32+f.phase*.22);
   glow=Math.max(glow,energy);
  }
  bend=reduced?0:clamp(bend,-1,1);
  // Bend and rock in place along the astral lattice. These offsets do not accumulate.
  const offset=f.r*.23*bend;
  const x0=f.cx+(reduced?0:f.ox-Math.cos(tileAngle)*offset);
  const y0=f.cy+(reduced?0:f.oy-Math.sin(tileAngle)*offset);
  const rotation=yaw+(reduced?0:f.tilt+bend*.21),fragmentScale=.69*(.78+.22*formed);
  const c=Math.cos(rotation),s=Math.sin(rotation),shear=bend*.24;
  const px=ship.x+x0*cosYaw-y0*sinYaw,py=ship.y+x0*sinYaw+y0*cosYaw;
  const strikes=sparks.get(f);
  if(online)g.beginPath();
  for(let i=0;i<f.poly.length;i++){
   const y=(f.poly[i][1]-f.cy)*fragmentScale;
   const x=(f.poly[i][0]-f.cx)*fragmentScale+y*shear;
   const tx=px+c*x-s*y,ty=py+s*x+c*y;
   if(online){if(i)g.lineTo(tx,ty);else g.moveTo(tx,ty);}
  }
  if(online){
   g.closePath();
   const light=Math.max(flash,glow*(reduced?.18:.8),seam*.76);
   // The crystal moves and flexes with its own tile, never spilling into the gaps.
   g.globalCompositeOperation='source-over';
   if(crystal){
    g.save();g.clip();g.globalAlpha=(.59+.10*light)*formed;
    g.transform(c,s,c*shear-s,s*shear+c,px,py);
    if(f.phase>Math.PI)g.scale(-1,1);
    const r=f.radiusBound??=Math.max(...f.poly.map(([x,y])=>Math.max(Math.abs(x-f.cx),Math.abs(y-f.cy))))*fragmentScale+1;
    g.drawImage(crystal,-r,-r,r*2,r*2);g.restore();
   }else{
    g.globalAlpha=(.23+.12*light)*formed;g.fillStyle='#e0a83d';g.fill();
   }
   g.globalCompositeOperation='lighter';
   if(strikes?.some(s=>s.flashHere)){
    const strike=Math.min(...strikes.filter(s=>s.flashHere).map(s=>s.age));
    const radius=f.r*(.28+.55*strike),bloom=g.createRadialGradient(px,py,0,px,py,radius);
    bloom.addColorStop(0,'#fff6cb');bloom.addColorStop(.40,'#ffc361a8');bloom.addColorStop(1,'#ff9c2400');
    g.globalAlpha=(1-strike)**1.4*(reduced?.34:.78);
    g.fillStyle=bloom;g.fill();
   }
   g.globalAlpha=(.12+.15*light)*formed;g.strokeStyle='#ffba43';
   g.lineWidth=clamp(4.2/z,2.5,9);g.stroke();
   g.globalAlpha=(f.panel?.65+.22*light:(reduced?.37+.13*light:.52+.26*light))*formed;
   g.strokeStyle=light>.42?'#fff0bc':'#edbd59';
   g.lineWidth=clamp(1.25/z,1.05,3.8);g.stroke();
   if(seam>.1){
    const radius=Math.max(2,f.r*.22),lightVeil=g.createRadialGradient(px,py,0,px,py,radius);
    lightVeil.addColorStop(0,'#fff4c8');lightVeil.addColorStop(1,'#fcca6a00');
    g.globalAlpha=seam*.28;g.fillStyle=lightVeil;g.fill();
   }
  }
  if(strikes)for(const {wave,age,seconds,flashHere,returnHere} of strikes){
   if(flashHere){
    const normal=yaw+Math.atan2(wave.y/(shape.ry**2),wave.x/(shape.rx**2));
    renderSparks.push([px,py,normal,age,z,f.panel,reduced]);
   }
   if(returnHere)returning.push([wave,px,py,seconds,z]);
  }
 }
 for(const spark of renderSparks)paintAstralSpark(...spark);
 for(const round of returning)paintAstralReturn(...round);
 g.restore();
}

function paintOuterWall(ship,camera,{rx,ry},clock,yaw,wall){
 const z=camera.zoom,brightness=Math.min(1,(clock-wall.startedAt)*9+.15,(wall.until-clock)*4);
 g.save();g.translate(ship.x,ship.y);g.rotate(yaw);g.globalCompositeOperation='lighter';
 g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);g.clip();
 const mesh=wall.shieldHex??=scaleShieldHexMesh(rx,ry);
 const hitAge=clock-(wall.hitAt??-Infinity),shake=!motion?.matches&&hitAge>=0&&hitAge<.13?1-hitAge/.13:0;
 g.save();g.translate(2.7*shake*Math.sin(clock*97),2*shake*Math.cos(clock*113));
 if(!mesh.path){g.beginPath();traceScaleShieldHex(g,mesh.verts);}
 g.globalAlpha=brightness*.40;g.strokeStyle='#82c6ff';g.lineWidth=clamp(1.2/z,1,3.2);
 if(mesh.path)g.stroke(mesh.path);else g.stroke();
 g.restore();
 g.beginPath();g.ellipse(0,0,rx,ry,0,0,TAU);g.globalAlpha=brightness*.46;g.strokeStyle='#c3e5ff';g.lineWidth=2.4/z;g.stroke();
 g.restore();
}
 return Object.freeze({paintImpact:paintLargeShieldImpact,paintOuterWall});
}
window.RiftShieldTech=Object.freeze({resolveHit,boundaryEntry,contourContains,contourEntry,addImpact:addLargeShieldRipple,createVisuals});
})();
