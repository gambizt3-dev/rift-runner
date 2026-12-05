async function serve(request){
 if(!['GET','HEAD'].includes(request.method))return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}});
 const p=new URL(request.url).pathname,key=p==='/'?'/index.html':p;
 if(Object.hasOwn(redirects,key))return new Response(null,{status:302,headers:{location:redirects[key],'cache-control':'public, max-age=300, must-revalidate'}});
 if(!Object.hasOwn(assets,key))return new Response('Not found',{status:404});
 const [type,b64,encoding]=assets[key];let data=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
 if(encoding==='gzip'&&request.method==='GET')data=new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
 const headers={'content-type':type,'cache-control':key.endsWith('.html')?'no-store':'public, max-age=300, must-revalidate','x-content-type-options':'nosniff'};
 if(type==='audio/mpeg'){
  headers['accept-ranges']='bytes';
  const range=request.headers.get('range');
  if(range&&request.method==='GET'){
   const m=/^bytes=([0-9]*)-([0-9]*)$/.exec(range);
   if(!m||!(m[1]||m[2]))return new Response(null,{status:416,headers:{'content-range':'bytes */'+data.length}});
   const from=m[1]?Number(m[1]):Math.max(0,data.length-Number(m[2])),to=m[1]&&m[2]?Math.min(data.length-1,Number(m[2])):data.length-1;
   if(!Number.isSafeInteger(from)||from>=data.length||from>to)return new Response(null,{status:416,headers:{'content-range':'bytes */'+data.length}});
   headers['content-range']='bytes '+from+'-'+to+'/'+data.length;
   headers['content-length']=String(to-from+1);
   return new Response(data.subarray(from,to+1),{status:206,headers});
  }
  headers['content-length']=String(data.length);
 }
 return new Response(request.method==='HEAD'?null:data,{headers});
}
// Creative-world authority; no account data, client commands, or timers needed.
const GALAXY_PATH='/api/galaxy/carrier',GALAXY_ID='rift-carrier',GALAXY_VERSION=1;
const BIFROST_PATH='/api/galaxy/vessels/bifrost',BIFROST_ID='bifrost';
const GALAXY_W=2750,GALAXY_NORTH=-850,GALAXY_SOUTH=2660,GALAXY_CRUISE=76,GALAXY_HORIZON=45000;
// Both vessels retain their seeded model-1 paths. Stretch wall time only from
// the first non-gate leg boundary after this shared, immutable rollout instant.
const GALAXY_TIME_SCALE=5,GALAXY_SLOWDOWN_NOT_BEFORE_MS=1795466520000; // 2026-11-23 20:42 UTC
const GALAXY_READ_MS=90000,GALAXY_CHECKPOINT_MS=180000,GALAXY_MAX_CACHE=8;
const GALAXY_HOME={sector:'reach',x:563,y:476},GALAXY_CORSAIR={x:365,y:1160},GALAXY_MOON={x:805,y:1920};
const GALAXY_DESTINATIONS={rendezvous:'Rift Rendezvous',corsair:'Corsair Cluster',moon:'Uncharted Moon',frontier:'Uncharted Frontier'};
const galaxyHeaders={'cache-control':'no-store','x-content-type-options':'nosniff','content-type':'application/json; charset=UTF-8',
 'access-control-allow-origin':'https://rift-runner.boundlessghost16.chatgpt.site'};
const galaxyClamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const galaxyRead='SELECT model_version,seed,epoch_ms,checkpoint_at_ms FROM rift_galaxy_carrier WHERE carrier_id=?1';
const galaxySave=`UPDATE rift_galaxy_carrier SET checkpoint_at_ms=?1,checkpoint_sector=?2,checkpoint_x=?3,
 checkpoint_y=?4,checkpoint_heading=?5,checkpoint_speed=?6,checkpoint_corsair=?7
 WHERE carrier_id=?8 AND model_version=?9 AND seed=?10 AND epoch_ms=?11
 AND checkpoint_at_ms=?12 AND checkpoint_at_ms<=?13`;

/**
 * Generate a fixed loop of varied crew routes from a persisted seed. Merely
 * sampling the resulting function needs no DB writes, timer, job, or rider.
 * Keep model version 1's math stable after release; change via explicit migration.
 */
const BIFROST_HOME={sector:'reach',x:1700,y:-340};
function galaxyPlan(seed,id=GALAXY_ID){
 const bifrost=id===BIFROST_ID,start=bifrost?BIFROST_HOME:GALAXY_HOME;
 let state=seed>>>0,at=0,pos={...start},heading=0,surveyAt=0;
 const segments=[];
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 function segment(x,y,dt,rampMs,destination,nextHeading=heading){
  segments.push({sector:pos.sector,fromX:pos.x,fromY:pos.y,toX:x,toY:y,startAt:at,endAt:at+dt,rampMs,heading:nextHeading,destination});
  at+=dt;heading=nextHeading;pos={sector:pos.sector,x,y};
 }
 function hold(destination){segment(pos.x,pos.y,680+Math.floor(rand()*780),0,destination);}
 function fly(x,y,destination){
  const dx=x-pos.x,dy=y-pos.y,range=Math.hypot(dx,dy);
  if(range===0)return;
  const ramp=1250,cruise=bifrost?68:GALAXY_CRUISE,duration=Math.max(2*ramp,Math.ceil(1000*range/cruise)+ramp);
  segment(x,y,duration,ramp,destination,(450+Math.atan2(dy,dx)*180/Math.PI)%360);
 }
 function bearing(point,minimum,span){
  const a=rand()*2*Math.PI,d=minimum+rand()*span;
  return [point.x+Math.cos(a)*d,point.y+Math.sin(a)*d];
 }
 function gate(east,y,destination){
  y=galaxyClamp(y,GALAXY_NORTH+120,GALAXY_SOUTH-120);
  fly(east?GALAXY_W:0,y,destination);
  pos={sector:east?'frontier':'reach',x:east?35:GALAXY_W-35,y};
 }
 // Navigators choose a seeded approach for each named destination. Long
 // survey runs replace incidental waypoints; crossings do not insert holds.
 const {rendezvous,corsair,moon,frontier}=GALAXY_DESTINATIONS;
 if(bifrost){
  // Bifrost surveys the outer reaches rather than following Pegasus.
  // It uses different gates, observation points, and a separate timing anchor.
  const sweep='Outer Reach Sweep',arc='Frontier Survey Arc';
  for(let trip=0;trip<6;trip++){
   const out=-450+rand()*690,back=1320+rand()*940;
   gate(true,out,frontier);
   fly(1420+rand()*580,235+rand()*580,arc);
   fly(940+rand()*800,1410+rand()*930,arc);hold(arc);
   gate(false,back,sweep);
   fly(1420+rand()*480,1030+rand()*460,sweep);
   fly(start.x,start.y,sweep);
  }
  // This encounter belongs to Pegasus, not to the independent Bifrost route.
  return {duration:at,surveyAt:Infinity,segments};
 }
 for(let trip=0;trip<6;trip++){
  hold(rendezvous);fly(...bearing(GALAXY_CORSAIR,25,27),corsair);
  if(trip===0)surveyAt=at;
  hold(corsair);fly(...bearing(GALAXY_MOON,35,42),moon);hold(moon);
  const out=1410+rand()*450,back=325+rand()*510;
  gate(true,out,frontier);
  fly(900+rand()*330,galaxyClamp((out+back)/2+(rand()-.45)*380,GALAXY_NORTH+120,GALAXY_SOUTH-120),frontier);
  gate(false,back,rendezvous);
  fly(GALAXY_HOME.x,GALAXY_HOME.y,rendezvous);
 }
 return {duration:at,surveyAt,segments};
}
function galaxyPose(segment,at){
 const D=segment.endAt-segment.startAt,R=segment.rampMs,t=galaxyClamp(at-segment.startAt,0,D);
 const distance=Math.hypot(segment.toX-segment.fromX,segment.toY-segment.fromY);
 if(!R)return {x:segment.toX,y:segment.toY,speed:0,phase:'holding'};
 const area=t<R?t*t/(2*R):t>D-R?D-R-(D-t)**2/(2*R):t-R/2;
 const fraction=galaxyClamp(area/(D-R),0,1);
 return {x:segment.fromX+(segment.toX-segment.fromX)*fraction,y:segment.fromY+(segment.toY-segment.fromY)*fraction,
  speed:1000*distance/(D-R)*Math.min(1,t/R,(D-t)/R),phase:'cruising'};
}
function galaxyFind(plan,local){
 let start=0,end=plan.segments.length-1;
 while(start<end){
  const mid=(start+end)>>1;
  if(local>=plan.segments[mid].endAt)start=mid+1;else end=mid;
 }
 return start;
}
function galaxySlowdownBoundary(plan,epoch,notBefore=GALAXY_SLOWDOWN_NOT_BEFORE_MS){
 if(notBefore<=epoch)return epoch;
 const age=notBefore-epoch,local=age%plan.duration,segments=plan.segments;
 let cycleStart=notBefore-local,index=galaxyFind(plan,local);
 // Gate crossings retain their ordinary coordinate wrap. Do not make the
 // speed cutover at the same instant as that pre-existing sector change.
 if(local!==segments[index].startAt&&++index===segments.length){index=0;cycleStart+=plan.duration;}
 while(segments[index].sector!==segments[(index+segments.length-1)%segments.length].sector){
  if(++index===segments.length){index=0;cycleStart+=plan.duration;}
 }
 return cycleStart+segments[index].startAt;
}
function galaxySample(plan,epoch,serverTime,id=GALAXY_ID,notBefore=GALAXY_SLOWDOWN_NOT_BEFORE_MS){
 const effective=Math.max(serverTime,epoch),boundary=galaxySlowdownBoundary(plan,epoch,notBefore);
 const original=effective>boundary?boundary+(effective-boundary)/GALAXY_TIME_SCALE:effective;
 const timeFor=at=>at>boundary?boundary+(at-boundary)*GALAXY_TIME_SCALE:at;
 const age=original-epoch,local=age%plan.duration;
 let cycleStart=epoch+Math.floor(age/plan.duration)*plan.duration,index=galaxyFind(plan,local);
 const trajectory=[];
 do{
  const {startAt,endAt,rampMs,...rest}=plan.segments[index],start=startAt+cycleStart;
  trajectory.push({...rest,startAt:timeFor(start),endAt:timeFor(endAt+cycleStart),rampMs:rampMs*(start>=boundary?GALAXY_TIME_SCALE:1)});
  if(++index>=plan.segments.length){index=0;cycleStart+=plan.duration;}
 }while(trajectory.at(-1).endAt<effective+GALAXY_HORIZON);
 const current=trajectory[0];
 return {version:GALAXY_VERSION,serverTime,carrier:{id,sector:current.sector,...galaxyPose(current,effective),
  heading:current.heading,destination:current.destination,corsairSurveyed:age>=plan.surveyAt},trajectory};
}

// One bounded test event. Use a routine Reach waypoint, where speed is
// already zero, to freeze and then resume without teleporting the vessel.
const CROSS_BATTLE_CUTOFF=Date.parse('2026-11-24T06:50:00Z');
const CROSS_BATTLE_DURATION=4*60*60*1000;
function blackwakeWindow(plan,epoch){
 const threshold=Math.max(epoch,CROSS_BATTLE_CUTOFF),boundary=galaxySlowdownBoundary(plan,epoch);
 const wall=at=>at>boundary?boundary+(at-boundary)*GALAXY_TIME_SCALE:at;
 const original=threshold>boundary?boundary+(threshold-boundary)/GALAXY_TIME_SCALE:threshold;
 const cycle=Math.floor((original-epoch)/plan.duration);
 for(let n=cycle;n<=cycle+1;n++){
  for(let j=0;j<plan.segments.length;j++){
   const segment=plan.segments[j],prior=plan.segments[(j+plan.segments.length-1)%plan.segments.length];
   const startsAt=wall(epoch+n*plan.duration+segment.startAt);
   if(startsAt<threshold||segment.sector!=='reach'||prior.sector!==segment.sector||
    segment.fromX<100||segment.fromX>GALAXY_W-100)continue;
   const {fromX:x,fromY:y}=segment,endsAt=startsAt+CROSS_BATTLE_DURATION;
   const dx=GALAXY_CORSAIR.x-x,dy=GALAXY_CORSAIR.y-y,d=Math.hypot(dx,dy);
   const px=x+(d>1?dx/d*85:85),py=y+(d>1?dy/d*85:0);
   const heading=(450+Math.atan2(py-y,px-x)*180/Math.PI)%360;
   return {startsAt,endsAt,sector:'reach',x,y,heading,px,py,destination:segment.destination};
  }
 }
 return null;
}
function galaxyBifrostSample(plan,epoch,now){
 const event=blackwakeWindow(plan,epoch);
 if(!event)return galaxySample(plan,epoch,now,BIFROST_ID);
 const {startsAt,endsAt,x,y,heading,sector,destination}=event;
 const hold={sector,fromX:x,fromY:y,toX:x,toY:y,startAt:startsAt,endAt:endsAt,rampMs:0,heading,destination};
 if(now>=startsAt&&now<endsAt)return {version:GALAXY_VERSION,serverTime:now,
  carrier:{id:BIFROST_ID,sector,x,y,speed:0,phase:'holding',heading,destination,corsairSurveyed:false},trajectory:[hold]};
 const delay=now>=endsAt?CROSS_BATTLE_DURATION:0;
 const snapshot=galaxySample(plan,epoch,now-delay,BIFROST_ID);
 snapshot.serverTime=now;
 if(delay)snapshot.trajectory=snapshot.trajectory.map(s=>({...s,startAt:s.startAt+delay,endAt:s.endAt+delay}));
 else if(snapshot.trajectory.at(-1).endAt>=startsAt)
  snapshot.trajectory=[...snapshot.trajectory.filter(s=>s.startAt<startsAt),hold];
 return snapshot;
}
const GALAXY_PORT_START=Date.parse('2026-11-25T11:38:00Z');
const GALAXY_PORT={id:'meridian-resupply',name:'Meridian Resupply',x:1495,y:905};
const GALAXY_PORT_MIN=300000,GALAXY_PORT_DOCK=600000;
function galaxyPortSample(plan,epoch,now,id=GALAXY_ID,rollout=GALAXY_PORT_START){
 const base=t=>id===BIFROST_ID?galaxyBifrostSample(plan,epoch,t):galaxySample(plan,epoch,t,id);
 // Keep the first detour at a normal same-sector leg boundary. Later visits
 // recur at the equivalent boundary in the seed's slowed route.
 const start=Math.max(epoch,rollout,galaxySlowdownBoundary(plan,epoch));
 const battle=id===BIFROST_ID?blackwakeWindow(plan,epoch):null;
 const after=Math.max(start,battle?.endsAt??0);
 if(now+GALAXY_HORIZON<after)return base(now);
 let cursor=after,anchor;
 for(let i=0;i<100&&!anchor;i++){
  const legs=base(cursor).trajectory;
  let prev=null;
  for(const leg of legs){
   if(leg.startAt>=after&&prev?.sector===leg.sector&&leg.sector==='reach'&&
      leg.fromX>100&&leg.fromX<GALAXY_W-100){anchor=leg;break;}
   prev=leg;
  }
  cursor=legs.at(-1).endAt-1; // retain the previous leg for the boundary check
 }
 if(!anchor)return base(now);
 const cycleMs=plan.duration*GALAXY_TIME_SCALE;
 const x=anchor.fromX,y=anchor.fromY,port=GALAXY_PORT,range=Math.hypot(port.x-x,port.y-y);
 if(range<1)return base(now);
 const ramp=6250,trip=Math.ceil(range/15*1000)+ramp,extra=trip*2+GALAXY_PORT_DOCK;
 const k=Math.max(0,Math.floor((now-anchor.startAt)/(cycleMs+extra)));
 const entry=anchor.startAt+k*(cycleMs+extra),arrive=entry+trip,depart=arrive+GALAXY_PORT_DOCK;
 const resume=depart+trip;
 const leg=(fromX,fromY,toX,toY,startAt,endAt,rampMs,heading)=>({sector:'reach',fromX,fromY,toX,toY,startAt,endAt,rampMs,heading,destination:port.name});
 const heading=(450+Math.atan2(port.y-y,port.x-x)*180/Math.PI)%360;
 const dockLegs=[leg(x,y,port.x,port.y,entry,arrive,ramp,heading),leg(port.x,port.y,port.x,port.y,arrive,depart,0,heading),
  leg(port.x,port.y,x,y,depart,resume,ramp,(heading+180)%360)];
 if(now>=entry&&now<resume){
  const trajectory=dockLegs.filter(p=>p.endAt>now);
  if(resume<now+GALAXY_HORIZON){
   const shift=(k+1)*extra;
   trajectory.push(...base(resume-shift).trajectory.map(p=>({...p,startAt:p.startAt+shift,endAt:p.endAt+shift})));
  }
  const current=trajectory[0];
  const snap={version:GALAXY_VERSION,serverTime:now,carrier:{id,sector:'reach',...galaxyPose(current,now),
   heading:current.heading,destination:port.name,corsairSurveyed:base(entry-k*extra).carrier.corsairSurveyed},trajectory};
  if(now>=arrive&&now<depart)snap.resupply={stationId:port.id,arrivedAt:arrive,readyAt:arrive+GALAXY_PORT_MIN,departAt:depart};
  return snap;
 }
 const completed=now>=resume?k+1:k,offset=completed*extra;
 const snap=base(now-offset);
 snap.serverTime=now;
 snap.trajectory=snap.trajectory.map(p=>({...p,startAt:p.startAt+offset,endAt:p.endAt+offset}));
 const next=anchor.startAt+completed*(cycleMs+extra);
 if(next<=now+GALAXY_HORIZON){
  snap.trajectory=snap.trajectory.filter(p=>p.endAt<=next);
  const shift=next-entry;
  snap.trajectory.push(...dockLegs.map(p=>({...p,startAt:p.startAt+shift,endAt:p.endAt+shift})));
 }
 return snap;
}
const GALAXY_RESUPPLY_PORTS=[GALAXY_PORT,{id:'lyren-resupply',name:'Lyren Resupply',x:715,y:-623},
 {id:'serein-resupply',name:'Serein Resupply',x:228,y:-93},{id:'verdan-resupply',name:'Verdan Resupply',x:2510,y:230},
 {id:'siroc-resupply',name:'Siroc Resupply',x:638,y:2380}];
const galaxyPortOrderRead="SELECT json_extract(model,'$.portOrders') AS orders FROM rift_shared_flight WHERE battle_id='blackwake'";
const galaxyPortOrdersRead="SELECT revision,model FROM rift_shared_flight WHERE battle_id='blackwake'";
const galaxyPortOrdersSave="UPDATE rift_shared_flight SET revision=revision+1,model=?1 WHERE battle_id='blackwake' AND revision=?2 RETURNING revision";
// These are Pegasus's original full stocks in migration 011, not inferred from
// its current balance. Other carriers need explicitly designed capacities.
const GALAXY_CARRIER_STOCK_CAPACITY={'rift-carrier':{he3:300,metals:400}};
const galaxyReadCapitalStock="SELECT he3,metals FROM rift_capital_resources WHERE vessel_id=?1";
const galaxyRefillCapitalStock=`UPDATE rift_capital_resources
 SET he3=max(he3,?2),metals=max(metals,?3)
 WHERE vessel_id=?1 AND EXISTS
 (SELECT 1 FROM rift_shared_flight WHERE battle_id='blackwake' AND revision=?4)`;
function galaxyReactivePortOrder(sample,now,offset=0){
 const threshold=now+100000;
 let t=threshold-1;
 for(let i=0;i<80;i++){
  const snap=sample(t-offset);
  if(snap.resupply||snap.trajectory.some(p=>p.destination===GALAXY_PORT.name&&p.startAt+offset<now+300000))return null;
  const legs=snap.trajectory;
  for(let j=1;j<legs.length;j++){
   const p=legs[j],prior=legs[j-1],entry=p.startAt+offset;
   if(entry<threshold||p.sector!=='reach'||prior.sector!==p.sector||
      p.fromX!==prior.toX||p.fromY!==prior.toY||p.fromX<100||p.fromX>GALAXY_W-100||
      p.destination===GALAXY_PORT.name||prior.destination===GALAXY_PORT.name)continue;
   const {fromX:x,fromY:y}=p;
   const range=port=>Math.hypot(port.x-x,port.y-y);
   const port=GALAXY_RESUPPLY_PORTS.reduce((a,b)=>range(b)<range(a)?b:a);
   if(range(port)<1)continue;
   const ramp=6250,travel=Math.max(2*ramp,Math.ceil(1000*range(port)/15)+ramp);
   return {entry,x,y,stationId:port.id,travel,heading:(450+Math.atan2(port.y-y,port.x-x)*180/Math.PI)%360};
  }
  const next=legs.at(-1)?.endAt+offset-1;
  if(!Number.isFinite(next)||next<=t)return null;
  t=next;
 }
 return null;
}
const galaxyReactiveDelay=turn=>turn.travel*2+GALAXY_PORT_DOCK;
function galaxyOrderedSample(sample,now,order){
 const shift=(snapshot,delta,when=now)=>({...snapshot,serverTime:when,
  trajectory:snapshot.trajectory.map(p=>({...p,startAt:p.startAt+delta,endAt:p.endAt+delta})),
  ...(snapshot.resupply?{resupply:{...snapshot.resupply,arrivedAt:snapshot.resupply.arrivedAt+delta,readyAt:snapshot.resupply.readyAt+delta,departAt:snapshot.resupply.departAt+delta}}:{})});
 const offset=order?.offset??0,turn=order?.turn,port=GALAXY_RESUPPLY_PORTS.find(p=>p.id===turn?.stationId);
 if(!port)return shift(sample(now-offset),offset);
 const {entry,x,y,travel,heading}=turn,arrivedAt=entry+travel,departAt=arrivedAt+GALAXY_PORT_DOCK,end=departAt+travel;
 if(now>=end)return shift(sample(now-offset-galaxyReactiveDelay(turn)),offset+galaxyReactiveDelay(turn));
 const leg=(fromX,fromY,toX,toY,startAt,endAt,rampMs,heading)=>({sector:'reach',fromX,fromY,toX,toY,startAt,endAt,rampMs,heading,destination:port.name});
 const portLegs=[leg(x,y,port.x,port.y,entry,arrivedAt,6250,heading),leg(port.x,port.y,port.x,port.y,arrivedAt,departAt,0,heading),
  leg(port.x,port.y,x,y,departAt,end,6250,(heading+180)%360)];
 if(now<entry){
  const snap=shift(sample(now-offset),offset);
  if(snap.trajectory.at(-1).endAt>=entry)snap.trajectory=[...snap.trajectory.filter(p=>p.endAt<=entry),...portLegs];
  return snap;
 }
 const base=sample(entry-offset),trajectory=portLegs.filter(p=>p.endAt>now),p=trajectory[0];
 if(end<now+GALAXY_HORIZON)trajectory.push(...shift(base,offset+galaxyReactiveDelay(turn)).trajectory);
 const snap={...base,serverTime:now,trajectory,carrier:{...base.carrier,sector:'reach',...galaxyPose(p,now),heading:p.heading,destination:port.name}};
 delete snap.resupply;
 if(now>=arrivedAt&&now<departAt)snap.resupply={stationId:port.id,arrivedAt,readyAt:arrivedAt+GALAXY_PORT_MIN,departAt};
 return snap;
}
async function tickGalaxyPortOrders(env,now,rosterSummary){
 const db=env?.GALAXY_DB;
 if(!db?.prepare||!Number.isSafeInteger(now))return false;
 try{
  for(let tries=0;tries<5;tries++){
   const row=await db.prepare(galaxyPortOrdersRead).first();
   if(!row)return false;
   const model=JSON.parse(row.model),health=rosterSummary(model,now);
   const orders=model.portOrders??={};
   let changed=false;
   const refills=[];
   for(const id of [GALAXY_ID,BIFROST_ID]){
    const current=orders[id]??{offset:0};
    if(current.turn){
     const end=current.turn.entry+galaxyReactiveDelay(current.turn);
     const readyAt=current.turn.entry+current.turn.travel+GALAXY_PORT_MIN;
     if(current.turn.refillStocks&&!current.stockRefilled&&now>=readyAt){
      const cap=GALAXY_CARRIER_STOCK_CAPACITY[id];
      if(!cap||typeof db.batch!=='function')continue;
      refills.push(db.prepare(galaxyRefillCapitalStock).bind(id,cap.he3,cap.metals,row.revision));
      orders[id]={...current,stockRefilled:true};
      changed=true;
     }
     if(now<end)continue;
     orders[id]={offset:current.offset+galaxyReactiveDelay(current.turn)};
     changed=true;continue; // don't queue another visit in the same tick
    }
    const h=health[id];
    if(!h||h.deployed>0||
       model.status==='running'&&now<model.end&&model.players?.some(p=>p.ship.vessel===id&&p.ship.hp>0&&now-p.touchedAt<30000))continue;
    const cap=GALAXY_CARRIER_STOCK_CAPACITY[id];
    let lowStock=false;
    if(cap&&typeof db.batch==='function'){
     try{
      const stock=await db.prepare(galaxyReadCapitalStock).bind(id).first();
      lowStock=!!(stock&&stock.he3<=cap.he3/4&&stock.metals<=cap.metals/4);
     }catch{/* Preserve fleet readiness routing on deployments without migration 011. */}
    }
    if(!lowStock&&h.available>Math.floor(h.capacity/4))continue;
    const anchor=await db.prepare(galaxyRead).bind(id).first();
    if(!anchor||anchor.model_version!==GALAXY_VERSION)continue;
    const plan=galaxyPlan(anchor.seed,id),sample=t=>galaxyPortSample(plan,anchor.epoch_ms,t,id);
    const turn=galaxyReactivePortOrder(sample,now,current.offset);
    if(turn){orders[id]={offset:current.offset,turn:lowStock?{...turn,refillStocks:true}:turn};changed=true;}
   }
   if(!changed)return false;
   const save=db.prepare(galaxyPortOrdersSave).bind(JSON.stringify(model),row.revision);
   if(refills.length){
    // D1 executes batches transactionally. A stale revision changes neither
    // the stock nor the completion flag; a retry cannot grant a second refill.
    const results=await db.batch([...refills,save]);
    if(results.at(-1)?.results?.length)return true;
   }else if(await save.first())return true;
  }
 }catch{}
 return false;
}
function makeGalaxyCarrierHandler({clock=()=>Date.now(),logger=console,id=GALAXY_ID,path=GALAXY_PATH}={}){
 const cache=new WeakMap(),routeCache=new Map();
 const body=(value,status=200,headers={})=>new Response(JSON.stringify(value),{status,headers:{...galaxyHeaders,...headers}});
 function route(seed){
  let plan=routeCache.get(seed);
  if(!plan){
   if(routeCache.size>=GALAXY_MAX_CACHE)routeCache.delete(routeCache.keys().next().value);
   routeCache.set(seed,plan=galaxyPlan(seed,id));
  }
  return plan;
 }
 const fail=()=>body({error:'GALAXY_UNAVAILABLE'},503,{'retry-after':'30'});
 return async function handleGalaxyCarrier(request,env,ctx){
  if(new URL(request.url).pathname!==path)return null;
  if(request.method!=='GET')return body({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET'});
  const db=env?.GALAXY_DB;if(!db?.prepare)return fail();
  let entry=cache.get(db),now=clock();
  if(!Number.isSafeInteger(now)||now<=0)return fail();
  try{
   if(!entry||now>=entry.expires||now<entry.readAt){
    const row=await db.prepare(galaxyRead).bind(id).first();
    if(!row||row.model_version!==GALAXY_VERSION||!Number.isSafeInteger(row.seed)||row.seed<1||row.seed>4294967295||
      !Number.isSafeInteger(row.epoch_ms)||row.epoch_ms<=0||!Number.isSafeInteger(row.checkpoint_at_ms)||row.checkpoint_at_ms<row.epoch_ms)return fail();
    let order=null;
    try{const port=await db.prepare(galaxyPortOrderRead).first();if(port?.orders)order=JSON.parse(port.orders)[id];}catch{/* Older local fixtures do not have the shared flight table. */}
    entry={row,order,readAt:now,expires:now+GALAXY_READ_MS,lastAttempt:row.checkpoint_at_ms};
    cache.set(db,entry);
   }
   now=clock();if(!Number.isSafeInteger(now)||now<=0)return fail();
   const row=entry.row;
   const snapshot=galaxyOrderedSample(t=>galaxyPortSample(route(row.seed),row.epoch_ms,t,id),now,entry.order);
   if(now-Math.max(row.checkpoint_at_ms,entry.lastAttempt)>=GALAXY_CHECKPOINT_MS){
    entry.lastAttempt=now;
    const {sector,x,y,heading,speed,corsairSurveyed}=snapshot.carrier;
    const checkpoint=Promise.resolve().then(()=>db.prepare(galaxySave).bind(now,sector,x,y,heading,speed,+corsairSurveyed,
     id,GALAXY_VERSION,row.seed,row.epoch_ms,row.checkpoint_at_ms,now-GALAXY_CHECKPOINT_MS).run()).then(result=>{
      if(result?.meta?.changes===1)row.checkpoint_at_ms=now;
     }).catch(()=>logger?.warn?.('galaxy checkpoint failed'));
    if(ctx?.waitUntil)ctx.waitUntil(checkpoint);else await checkpoint;
   }
   return body(snapshot);
  }catch{
   logger?.warn?.('galaxy anchor unavailable');
   return fail();
  }
 };
}
const handleGalaxyCarrier=makeGalaxyCarrierHandler();
const handleBifrost=makeGalaxyCarrierHandler({id:BIFROST_ID,path:BIFROST_PATH});
// Public vessel identity only. Only explicitly listed ships may be queried.
const MULTICREW_ID='rift-carrier',MULTICREW_PATH='/api/multicrew/vessels/'+MULTICREW_ID;
const MULTICREW_BIFROST_PATH='/api/multicrew/vessels/bifrost';
const multicrewPublicPaths=new Map([[MULTICREW_PATH,MULTICREW_ID],[MULTICREW_BIFROST_PATH,'bifrost']]);
const multicrewHeaders={'cache-control':'no-store','x-content-type-options':'nosniff',
 'content-type':'application/json; charset=UTF-8','access-control-allow-origin':'https://rift-runner.boundlessghost16.chatgpt.site'};
const multicrewRead='SELECT vessel_id,designation,vessel_name,vessel_class,profession,admiral,vessel_kind FROM rift_multicrew_vessel WHERE vessel_id=?1';
const multicrewReply=(body,status=200,extra={})=>new Response(JSON.stringify(body),{status,headers:{...multicrewHeaders,...extra}});
const multicrewLabel=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&value===value.trim();
async function handleMulticrew(request,env){
 const id=multicrewPublicPaths.get(new URL(request.url).pathname);
 if(!id)return null;
 if(request.method!=='GET')return multicrewReply({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET'});
 const unavailable=()=>multicrewReply({error:'MULTICREW_UNAVAILABLE'},503,{'retry-after':'30'});
 if(!env?.GALAXY_DB?.prepare)return unavailable();
 try{
  const row=await env.GALAXY_DB.prepare(multicrewRead).bind(id).first();
  if(row?.vessel_id!==id||row.vessel_kind!=='carrier'||!multicrewLabel(row.designation,80)||
     (row.vessel_name!==null&&!multicrewLabel(row.vessel_name,80))||
     !multicrewLabel(row.vessel_class,60)||!multicrewLabel(row.profession,100)||
     (row.admiral!==null&&!multicrewLabel(row.admiral,64)))return unavailable();
  return multicrewReply({version:1,vessel:{id:row.vessel_id,designation:row.designation,name:row.vessel_name,kind:row.vessel_kind,
   vesselClass:row.vessel_class,profession:row.profession,admiral:row.admiral},access:'guest'});
 }catch{return unavailable();}
}
const PARKING_PATH='/api/fighter-parking/';
const PARKING_HULLS=new Set(['rift-fighter','stocky-light-fighter','bastion-9']);
const PARKING_VESSELS=new Set(['rift-carrier','bifrost']);
const PARKING_BAYS=new Set([1,2,4,6]);
const PARKING_SITE='https://rift-runner.boundlessghost16.chatgpt.site';
const PARKING_WORKER='https://rift-runner.gambizt3.workers.dev';
const parkingRead=`SELECT vessel_id AS vessel, bay, revision FROM rift_fighter_parking
 WHERE namespace_hash=?1 AND hull_id=?2`;
// The free-bay selection and revision check share the write statement. An
// old revision cannot overwrite a newer store or a first browser import.
const parkingWrite=`WITH bays(bay) AS (VALUES (1),(2),(4),(6))
 INSERT INTO rift_fighter_parking (namespace_hash,hull_id,vessel_id,bay,revision)
 SELECT ?1,?2,?3,bay,?4+1 FROM bays
 WHERE ((?4=0 AND NOT EXISTS (SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?1 AND hull_id=?2))
  OR EXISTS (SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?1 AND hull_id=?2 AND revision=?4 AND vessel_id<>?3))
 AND NOT EXISTS (SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?1 AND vessel_id=?3 AND rift_fighter_parking.bay=bays.bay)
 ORDER BY RANDOM() LIMIT 1
 ON CONFLICT(namespace_hash,hull_id) DO UPDATE SET vessel_id=excluded.vessel_id,bay=excluded.bay,revision=excluded.revision
 WHERE rift_fighter_parking.revision=?4
 RETURNING vessel_id AS vessel,bay,revision`;
const parkingSafeRevision=n=>Number.isSafeInteger(n)&&n>=0&&n<Number.MAX_SAFE_INTEGER;
function parkingValidRow(row){
 if(row==null)return null;
 if(!PARKING_VESSELS.has(row.vessel)||!PARKING_BAYS.has(row.bay)||!Number.isSafeInteger(row.revision)||row.revision<1)throw Error('Invalid parking row');
 return {vessel:row.vessel,bay:row.bay,revision:row.revision};
}
async function parkingReadBody(request){
 if(!request.headers.get('content-type')?.match(/^application\/json(?:\s*;|$)/i)||!request.body)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let body='',length=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   length+=value.byteLength;
   if(length>256){void reader.cancel().catch(()=>{});return null;}
   body+=decoder.decode(value,{stream:true});
  }
  const payload=JSON.parse(body+decoder.decode());
  return payload&&Object.keys(payload).length===2&&PARKING_VESSELS.has(payload.vessel)&&parkingSafeRevision(payload.expectedRevision)?payload:null;
 }catch{return null;}finally{reader.releaseLock();}
}
async function handleFighterParking(request,env){
 const {pathname,search}=new URL(request.url);
 if(!pathname.startsWith(PARKING_PATH))return null;
 const origin=request.headers.get('origin');
 const headers={'cache-control':'private, no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',vary:'Origin'};
 if(origin===PARKING_SITE)headers['access-control-allow-origin']=PARKING_SITE;
 const reply=(value,status=200,extra={})=>new Response(value===null?null:JSON.stringify(value),{status,headers:{
  ...headers,'content-type':'application/json; charset=utf-8',...extra}});
 const fail=(status,error)=>reply({error},status);
 const unavailable=()=>reply({error:'PARKING_UNAVAILABLE'},503,{'retry-after':'5'});
 if(origin&&origin!==PARKING_SITE&&origin!==PARKING_WORKER)return fail(403,'ORIGIN_NOT_ALLOWED');
 const hull=pathname.slice(PARKING_PATH.length);
 if(search||!PARKING_HULLS.has(hull))return fail(404,'PARKING_NOT_FOUND');
 const method=request.method;
 if(method==='OPTIONS'){
  if(origin!==PARKING_SITE||!['GET','PUT'].includes(request.headers.get('access-control-request-method'))||
   (request.headers.get('access-control-request-headers')??'').split(',').map(v=>v.trim().toLowerCase()).some(v=>v&&v!=='authorization'&&v!=='content-type'))
   return fail(403,'PREFLIGHT_NOT_ALLOWED');
  return reply(null,204,{'access-control-allow-methods':'GET, PUT','access-control-allow-headers':'Authorization, Content-Type','access-control-max-age':'600'});
 }
 if(method!=='GET'&&method!=='PUT')return reply({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, PUT, OPTIONS'});
 const secret=/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization')??'')?.[1];
 if(!secret)return fail(401,'PARKING_TOKEN_REQUIRED');
 const db=env?.GALAXY_DB;
 if(!db?.prepare)return unavailable();
 const wanted=method==='PUT'?await parkingReadBody(request):null;
 if(method==='PUT'&&!wanted)return fail(400,'INVALID_PARKING_REQUEST');
 try{
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rift-runner:fighter-parking:v1:'+secret));
  const namespace=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
  const output=(parking,status=200)=>reply({version:1,hull,parking},status);
  if(wanted){
   const updated=parkingValidRow(await db.prepare(parkingWrite).bind(namespace,hull,wanted.vessel,wanted.expectedRevision).first());
   if(updated)return output(updated);
  }
  const current=parkingValidRow(await db.prepare(parkingRead).bind(namespace,hull).first());
  if(!wanted||(current?.revision===wanted.expectedRevision&&current.vessel===wanted.vessel))return output(current);
  if((current?.revision??0)!==wanted.expectedRevision)return output(current,409);
  return fail(409,'NO_OPEN_BAY');
 }catch{return unavailable();}
}
const CROSS_BATTLE_PATH='/api/encounters/blackwake';
const crossBattleSite='https://rift-runner.boundlessghost16.chatgpt.site',crossBattleWorker='https://rift-runner.gambizt3.workers.dev';
const crossBattleHulls=new Set(['rift-fighter','stocky-light-fighter','bastion-9']);
const crossBattleVessels=new Set(['rift-carrier','bifrost']);
const crossBattleAnchor='SELECT model_version,seed,epoch_ms FROM rift_galaxy_carrier WHERE carrier_id=?1';
async function readBlackwakeEncounter(db,now){
 const row=await db.prepare(crossBattleAnchor).bind('bifrost').first();
 if(row?.model_version!==1||!Number.isSafeInteger(row.seed)||row.seed<1||row.seed>4294967295||
  !Number.isSafeInteger(row.epoch_ms)||row.epoch_ms<=0)throw new Error('Bifrost anchor unavailable');
 const event=blackwakeWindow(galaxyPlan(row.seed,'bifrost'),row.epoch_ms);
 if(!event||now<event.startsAt||now>=event.endsAt)return null;
 const {startsAt,endsAt,sector,x,y,heading,px,py}=event;
 return {id:'blackwake',status:'active',sector,x:(x+px)/2,y:(y+py)/2,startsAt,endsAt,
  pirate:{id:'blackwake',name:'Blackwake',x:px,y:py,heading:(heading+180)%360},
  attacker:{id:'bifrost',name:'Bifrost',x,y,heading},simulation:'local'};
}
// The private parked hull, not the submitted vessel alone, authorizes the
// registration. Repeated identical joins converge on one row.
const crossBattleWrite=`INSERT INTO rift_cross_battle_participation (encounter_id,namespace_hash,hull_id,vessel_id,role)
 SELECT 'blackwake',namespace_hash,hull_id,vessel_id,?4 FROM rift_fighter_parking
 WHERE namespace_hash=?1 AND hull_id=?2 AND vessel_id=?3
 ON CONFLICT(encounter_id,namespace_hash,hull_id) DO UPDATE SET vessel_id=excluded.vessel_id,role=excluded.role
 RETURNING hull_id AS hull,vessel_id AS vessel,role`;
async function crossBattleBody(request){
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')||!request.body)return null;
 const reader=request.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});
 let text='',length=0;
 try{
  while(true){
   const {value,done}=await reader.read();if(done)break;
   if((length+=value.byteLength)>256){void reader.cancel().catch(()=>{});return null;}
   text+=decoder.decode(value,{stream:true});
  }
  const data=JSON.parse(text+decoder.decode());
  return data&&Object.keys(data).length===3&&crossBattleHulls.has(data.hull)&&crossBattleVessels.has(data.vessel)&&
   (data.role==='intercept'||data.role==='reinforce'&&data.vessel==='rift-carrier')?data:null;
 }catch{return null;}finally{reader.releaseLock();}
}
async function handleCrossBattle(request,env,clock=Date.now){
 const url=new URL(request.url);if(url.pathname!==CROSS_BATTLE_PATH)return null;
 const origin=request.headers.get('origin');
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',vary:'Origin'};
 if(origin===crossBattleSite)headers['access-control-allow-origin']=crossBattleSite;
 const reply=(value,status=200,extras={})=>new Response(value===null?null:JSON.stringify(value),{
  status,headers:{...headers,'content-type':'application/json; charset=utf-8',...extras}});
 const fail=(error,status)=>reply({error},status);
 const result=(encounter,participation)=>reply({version:1,encounter,participation});
 if(origin&&origin!==crossBattleSite&&origin!==crossBattleWorker)return fail('ORIGIN_NOT_ALLOWED',403);
 if(url.search)return fail('INVALID_ENCOUNTER_REQUEST',400);
 if(request.method==='OPTIONS'){
  if(origin!==crossBattleSite||request.headers.get('access-control-request-method')!=='POST'||
   (request.headers.get('access-control-request-headers')??'').split(',').map(v=>v.trim().toLowerCase()).some(v=>v&&v!=='authorization'&&v!=='content-type'))
   return fail('PREFLIGHT_NOT_ALLOWED',403);
  return reply(null,204,{'access-control-allow-methods':'GET, POST','access-control-allow-headers':'Authorization, Content-Type','access-control-max-age':'600'});
 }
 if(request.method==='GET'){
  try{
   const encounter=await readBlackwakeEncounter(env.GALAXY_DB,clock());
   return encounter?result(encounter,null):fail('ENCOUNTER_INACTIVE',404);
  }catch{return fail('ENCOUNTER_UNAVAILABLE',503);}
 }
 if(request.method!=='POST')return reply({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET, POST, OPTIONS'});
 const secret=/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization')??'')?.[1];
 if(!secret)return fail('PARKING_TOKEN_REQUIRED',401);
 if(!env?.GALAXY_DB?.prepare)return fail('ENCOUNTER_UNAVAILABLE',503);
 const data=await crossBattleBody(request);if(!data)return fail('INVALID_ENCOUNTER_REQUEST',400);
 try{
  const encounter=await readBlackwakeEncounter(env.GALAXY_DB,clock());
  if(!encounter)return fail('ENCOUNTER_INACTIVE',404);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rift-runner:fighter-parking:v1:'+secret));
  const namespace=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  const joined=await env.GALAXY_DB.prepare(crossBattleWrite).bind(namespace,data.hull,data.vessel,data.role).first();
  if(!joined)return fail('PARKING_NOT_CONFIRMED',409);
  if(joined.hull!==data.hull||joined.vessel!==data.vessel||joined.role!==data.role)return fail('ENCOUNTER_UNAVAILABLE',503);
  return result(encounter,{hull:joined.hull,vessel:joined.vessel,role:joined.role});
 }catch{return fail('ENCOUNTER_UNAVAILABLE',503);}
}
// D1-backed polling simulation. All movement, shots and damage are server-owned.
const SHARED_FLIGHT_PATH='/api/multiplayer/battles/blackwake';
const sharedSite='https://rift-runner.boundlessghost16.chatgpt.site',sharedWorker='https://rift-runner.gambizt3.workers.dev';
const sharedTickMs=100,sharedDurationMs=600000,sharedWidth=1800,sharedHeight=2400,sharedSlotsPerSide=4,sharedIdleMs=30000,sharedDebriefMs=12000,sharedPilotRecoveryMs=86400000,sharedAutoPeriodMs=1800000,sharedAutoLifetimeMs=360000;
const sharedQuietMs=120000;
const sharedHulls=new Set(['rift-fighter','stocky-light-fighter','bastion-9']);
const sharedVessels=new Set(['rift-carrier','bifrost']);
const sharedRiftReserveVolleyDamage=2;
const sharedHealth={'rift-fighter':24,'stocky-light-fighter':20,'bastion-9':32};
const sharedHome={sector:'reach',x:365,y:1160};
const sharedBerth='SELECT vessel_id AS vessel FROM rift_fighter_parking WHERE namespace_hash=?1 AND hull_id=?2';
const sharedRead="SELECT revision,model FROM rift_shared_flight WHERE battle_id='blackwake'";
const sharedInsert=`INSERT OR IGNORE INTO rift_shared_flight(battle_id,revision,model)
 SELECT 'blackwake',1,?1 WHERE EXISTS (
  SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?2 AND hull_id=?3 AND vessel_id=?4
 ) RETURNING revision`;
const sharedUpdate=`UPDATE rift_shared_flight SET revision=revision+1,model=?1
 WHERE battle_id='blackwake' AND revision=?5 AND EXISTS (
  SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?2 AND hull_id=?3 AND vessel_id=?4
 ) RETURNING revision`;
const sharedBound=(x,low,high)=>Math.min(high,Math.max(low,x));
const sharedAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const sharedShip=(id,team,vessel,hull,x,y,heading,maxHp)=>({id,team,vessel,hull,x,y,heading,hp:maxHp,maxHp,ready:0});
const sharedModes={solo:0,wingmen:1,fleet:2},sharedInitialCarrierStock=20;
const sharedRosterCapacity=50;
function sharedRosterExpand(existing=[]){
 const keys=new Set(existing.map(n=>n.vessel+':'+n.slot));
 return [...existing,...[...sharedVessels].flatMap(vessel=>
  Array.from({length:sharedRosterCapacity},(_,i)=>i+1)
   .filter(slot=>!keys.has(vessel+':'+slot))
   .map(slot=>({vessel,slot,generation:1,readyAt:0,lease:null})))];
}
function sharedRosterSummary(model,now){
 const entries=sharedRosterExpand(model?.roster);
 return Object.fromEntries([...sharedVessels].map(vessel=>{
  const students=entries.filter(p=>p.vessel===vessel),replenishing=students.filter(p=>p.readyAt>now).length,
   deployed=model?.status==='running'&&now<model.end?students.filter(p=>p.lease===model.instance).length:0;
  return [vessel,{available:students.length-deployed-replenishing,deployed,replenishing,capacity:students.length}];
 }));
}
function sharedCarrierReserve(model,vessel,now){
 const storedStock=model?.carrierStock?.[vessel]??sharedInitialCarrierStock;
 const deployed=sharedRosterSummary(model,now)[vessel].deployed;
 return {storedStock,availableShips:Math.max(0,storedStock-deployed)};
}
// Additional carrier-owned reserves are not used by the current Rift-4 sorties.
const sharedCivilianFreighter='civilian-freighter';
const sharedInitialCivilianReserve=vessel=>vessel==='rift-carrier'?5:0;
function sharedSpecialStockSeed(){
 return Object.fromEntries([...sharedVessels].map(vessel=>[vessel,{'bastion-9':4,'stocky-light-fighter':4,[sharedCivilianFreighter]:sharedInitialCivilianReserve(vessel)}]));
}
function sharedCarrierShipsInside(model,vessel,now){
 const extras=model?.carrierSpecialStock?.[vessel]??sharedSpecialStockSeed()[vessel];
 return {'rift-fighter':sharedCarrierReserve(model,vessel,now).availableShips,
  'bastion-9':extras['bastion-9'],'stocky-light-fighter':extras['stocky-light-fighter'],
  [sharedCivilianFreighter]:extras[sharedCivilianFreighter]??sharedInitialCivilianReserve(vessel)};
}
function sharedNew(now,previous,autonomous=false){
 const roster=sharedRosterExpand(previous?.roster);
 for(const pilot of roster)pilot.lease=null;
 return {id:'blackwake',instance:crypto.randomUUID(),status:'running',tick:0,startsAt:now,lastActionAt:now,at:now,end:now+(autonomous?sharedAutoLifetimeMs:sharedDurationMs),
  players:[],wingmates:[],roster,portOrders:previous?.portOrders??{},portRestockedAt:previous?.portRestockedAt??{},carrierSpecialStock:previous?.carrierSpecialStock??sharedSpecialStockSeed(),carrierStock:previous?.carrierStock??Object.fromEntries([...sharedVessels].map(id=>[id,sharedInitialCarrierStock])),autonomous,autoWindow:previous?.autoWindow??-1,shots:[],shotId:0,pirates:[
   sharedShip('pirate-core','pirate','blackwake','pirate-multicrew',900,1000,Math.PI/2,75),
   sharedShip('pirate-1','pirate','blackwake','pirate-multicrew',690,1120,Math.PI/2,45),
   sharedShip('pirate-2','pirate','blackwake','pirate-multicrew',1110,1120,Math.PI/2,45)]};
}
function sharedAssign(model,now,vessel,count,owner){
 const available=sharedCarrierReserve(model,vessel,now).availableShips;
 const eligible=model.roster.filter(n=>n.vessel===vessel&&!n.lease&&n.readyAt<=now).slice(0,Math.min(count,available));
 for(const [i,npc] of eligible.entries()){
  npc.lease=model.instance;
  const host=model.players.find(p=>p.ship.id===owner)?.ship,fleet=vessel==='rift-carrier'?670:1130;
  model.wingmates.push({...sharedShip('navy-'+vessel+'-'+npc.slot+'-'+npc.generation,'ally',vessel,'rift-fighter',
   (host?.x??fleet)+(-1+i*2)*80,host?host.y-65:1460,-Math.PI/2,18),
   name:'Navy Pilot '+npc.slot+'.'+npc.generation,rosterId:npc.slot,owner});
 }
 return eligible.length;
}
function sharedSyncRoster(model,now){
 let changed=false;
 for(const pilot of model.roster){
  if(pilot.lease!==model.instance)continue;
  const wing=model.wingmates.find(s=>s.vessel===pilot.vessel&&s.id==='navy-'+pilot.vessel+'-'+pilot.slot+'-'+pilot.generation);
  if(wing?.hp<=0){
   // The carrier loses the hull; the same NPC pilot returns after recovery.
   pilot.lease=null;pilot.readyAt=now+sharedPilotRecoveryMs;
   model.carrierStock[pilot.vessel]=Math.max(0,model.carrierStock[pilot.vessel]-1);changed=true;
  }else if(!wing||model.status!=='running'||now>=model.end||
    wing.owner&&!model.players.some(p=>p.ship.id===wing.owner)){
   pilot.lease=null;changed=true;
   if(wing&&model.status==='running')model.wingmates=model.wingmates.filter(s=>s!==wing);
  }
 }
 return changed;
}
function sharedInitRoster(model){
 let lackedStock=!model.carrierStock||!model.carrierSpecialStock;
 model.carrierSpecialStock??=sharedSpecialStockSeed();
 for(const [vessel,seed] of Object.entries(sharedSpecialStockSeed())){
  if(!Object.hasOwn(model.carrierSpecialStock,vessel)){model.carrierSpecialStock[vessel]=seed;lackedStock=true;}
  else if(!Object.hasOwn(model.carrierSpecialStock[vessel],sharedCivilianFreighter)){
   model.carrierSpecialStock[vessel][sharedCivilianFreighter]=seed[sharedCivilianFreighter];lackedStock=true;
  }
 }
 model.carrierStock??=Object.fromEntries([...sharedVessels].map(id=>[id,sharedInitialCarrierStock]));
 const original=model.roster,expanded=sharedRosterExpand(original);
 if(!original){
  // Discard only pre-feature untracked NPCs, not players or their battle.
  model.wingmates=[];
 }
 if(!original||original.length!==expanded.length)model.roster=expanded;
 return lackedStock||!original||original.length!==expanded.length;
}
function sharedPlayerShip(id,vessel,hull,side,slot){
 const left=vessel==='rift-carrier',opposition=side==='opposition';
 return sharedShip(id,opposition?'pirate':'ally',vessel,hull,opposition?745+slot*100:left?430:1380,
  opposition?730:1900+slot*44,opposition?Math.PI/2:-Math.PI/2,sharedHealth[hull]);
}
function sharedMove(ship,turn,thrust,strafe){
 ship.heading=sharedAngle(ship.heading+turn*.14*(ship.handling??1));
 const c=Math.cos(ship.heading),s=Math.sin(ship.heading),pace=ship.pace??1;
 ship.x=sharedBound(ship.x+(thrust*c*17-strafe*s*11)*pace,25,sharedWidth-25);
 ship.y=sharedBound(ship.y+(thrust*s*17+strafe*c*11)*pace,25,sharedHeight-25);
}
function sharedFire(model,ship){
 if(model.tick<ship.ready||model.shots.length>=120)return;
 const ai=ship.id.startsWith('pirate-')||ship.id.startsWith('navy-');
 ship.ready=model.tick+(ai?10:4);
 const c=Math.cos(ship.heading),s=Math.sin(ship.heading);
 model.lastActionAt=model.at;
 model.shots.push({id:++model.shotId,owner:ship.id,team:ship.team,weapon:'blaster',x:ship.x+c*25,y:ship.y+s*25,heading:ship.heading,life:24,damage:ship.id.startsWith('navy-')?sharedRiftReserveVolleyDamage:ai?2:3});
}
function sharedCollision(x,y,dx,dy,ship){
 const r=ship.hull==='pirate-multicrew'?46:22,px=x-ship.x,py=y-ship.y,c=px*px+py*py-r*r;
 if(c<=0)return 0;
 const a=dx*dx+dy*dy,b=px*dx+py*dy,disc=b*b-a*c;
 if(b>=0||disc<0||a<=0)return null;
 const t=(-b-Math.sqrt(disc))/a;return t<=1?t:null;
}
function sharedStart(model){
 return model.startsAt??(model.autonomous&&model.autoWindow>=0?model.autoWindow*sharedAutoPeriodMs:model.end-(model.autonomous?sharedAutoLifetimeMs:sharedDurationMs));
}
function sharedBifrostPresent(model,now){
 return model.wingmates?.some(s=>s.vessel==='bifrost'&&s.hp>0)||
  model.players.some(p=>p.ship.vessel==='bifrost'&&p.side==='allies'&&p.ship.hp>0&&now-p.touchedAt<sharedIdleMs);
}
function sharedClosure(model,now){
 if(!model||model.status!=='running')return null;
 if(!sharedBifrostPresent(model,now)&&model.bifrostAwayAt!=null&&now-model.bifrostAwayAt>=sharedQuietMs)return 'bifrost-left';
 // Offline NPC rounds get their first scheduled simulation before we measure inactivity.
 if(model.autonomous&&model.tick===0&&model.wingmates?.some(s=>s.hp>0))return null;
 if(now-(model.lastActionAt??sharedStart(model))>=sharedQuietMs)return 'inactive';
 return null;
}
function sharedPresence(model,now){
 if(model.status!=='running')return false;
 if(sharedBifrostPresent(model,now)){
  if(model.bifrostSeen&&model.bifrostAwayAt==null)return false;
  model.bifrostSeen=true;model.bifrostAwayAt=null;return true;
 }
 if(model.bifrostSeen&&model.bifrostAwayAt==null){model.bifrostAwayAt=now;return true;}
 return false;
}
function sharedCanReset(model,now){return !model||now>=model.end||model.status==='complete'&&now>=model.completedAt+sharedDebriefMs;}
function sharedFinishQuiet(model,now){
 const reason=sharedClosure(model,now);
 if(!reason)return false;
 model.status='complete';model.completedAt=now;model.closeReason=reason;model.shots=[];
 return true;
}
function sharedAdvance(model,now,scheduled=false){
 if(model.status==='complete')return;
 if(now>=model.end){model.status='complete';model.completedAt=model.end;return;}
 // No human-input catch-up beyond one second. NPC-only rounds can simulate a
 // bounded eighteen seconds per scheduled wake, even with no browser present.
 model.at=Math.max(model.at,now-(scheduled&&!model.players.length?18000:1000));
 const allies=[...model.wingmates,...model.players.filter(p=>p.ship.team==='ally').map(p=>p.ship)];
 const enemies=[...model.pirates,...model.players.filter(p=>p.ship.team==='pirate').map(p=>p.ship)];
 while(model.at+sharedTickMs<=now&&model.status==='running'){
  model.at+=sharedTickMs;model.tick++;
  for(const p of model.players){
   if(p.ship.hp<=0||!p.input||model.at-p.inputAt>=600)continue;
   const i=p.input;
   const x=p.ship.x,y=p.ship.y;
   sharedMove(p.ship,i.turn,i.thrust,i.strafe);
   if(p.ship.x!==x||p.ship.y!==y)model.lastActionAt=model.at;
   if(i.fire)sharedFire(model,p.ship);
  }
  const active=team=>model.players.filter(p=>p.ship.team===team&&p.ship.hp>0&&model.at-p.touchedAt<5000).map(p=>p.ship);
  const track=(ai,targetSet)=>{
   const targets=targetSet.filter(s=>s.hp>0);
   if(ai.hp<=0||!targets.length)return;
   const range=s=>Math.hypot(ai.x-s.x,ai.y-s.y);
   const target=targets.reduce((a,b)=>range(a)<range(b)?a:b);
   const dx=target.x-ai.x,dy=target.y-ai.y,distance=Math.hypot(dx,dy);
   const heading=sharedAngle(Math.atan2(dy,dx)-ai.heading);
   sharedMove(ai,sharedBound(heading*2,-.5,.5),distance>250?(ai.team==='ally'?.65:.34):0,0);
   if(distance<900&&Math.abs(heading)<.2)sharedFire(model,ai);
  };
  const allyTargets=[...active('ally'),...model.wingmates],pirateTargets=[...active('pirate'),...model.pirates];
  for(const pirate of model.pirates)track(pirate,allyTargets);
  for(const wingmate of model.wingmates)track(wingmate,pirateTargets);
  model.shots=model.shots.filter(shot=>{
   const dx=Math.cos(shot.heading)*40,dy=Math.sin(shot.heading)*40;
   const friends=shot.team==='ally'?allies:enemies,opponents=shot.team==='ally'?enemies:allies;
   let hit=null,time=Infinity;
   for(const group of shot.owner?[opponents,friends]:[opponents])for(const ship of group){
    if(ship.hp<=0||ship.id===shot.owner)continue;
    const contact=sharedCollision(shot.x,shot.y,dx,dy,ship);
    if(contact!==null&&contact<time){hit=ship;time=contact;}
   }
   if(hit){
    if(hit.team!==shot.team){
     const before=hit.hp;
     hit.hp=Math.max(0,hit.hp-shot.damage);
     if(shot.owner&&hit.hp<before&&model.players.some(p=>p.ship.id===shot.owner)){
      const id=model.hullImpactSeq=(model.hullImpactSeq??0)+1;
      (model.hullImpacts??=[]).push({id,tick:model.tick,owner:shot.owner,weapon:shot.weapon??'blaster',x:shot.x+dx*time,y:shot.y+dy*time});
      if(model.hullImpacts.length>32)model.hullImpacts.shift();
     }
    }
    else{
     model.friendlyImpactSeq=(model.friendlyImpactSeq??0)+1;
     (model.friendlyImpacts??=[]).push({id:model.friendlyImpactSeq,tick:model.tick,x:shot.x+dx*time,y:shot.y+dy*time,heading:shot.heading});
     if(model.friendlyImpacts.length>32)model.friendlyImpacts.shift();
    }
    model.lastActionAt=model.at;return false;
   }
   shot.x+=dx;shot.y+=dy;
   return --shot.life>0&&shot.x>=0&&shot.x<=sharedWidth&&shot.y>=0&&shot.y<=sharedHeight;
  });
  const alliesAlive=allies.some(s=>s.hp>0),piratesAlive=enemies.some(s=>s.hp>0);
  if(!piratesAlive||allies.length&&!alliesAlive){
   model.winner=alliesAlive?'allies':piratesAlive?'opposition':null;
   model.status='complete';model.completedAt=model.at;model.closeReason='eliminated';model.shots=[];
  }
  if(model.id==='blackwake')sharedPresence(model,model.at);
 }
}
function sharedSnapshot(model,player){
 const ship=({id,team,vessel,hull,x,y,heading,hp,maxHp,name},npc)=>({id,team,vessel,hull,x,y,heading,hp,maxHp,npc,...(name?{name}:{})});
 const shot=({id,team,x,y,heading})=>({id,team,x,y,heading});
 return {version:1,self:player.ship.id,lastSeq:player.seq,wingmatesAssigned:player.wingmatesAssigned??0,state:{id:model.id,instance:model.instance,
  status:model.status,...(model.waiting?{waiting:true}:{}),closeReason:model.closeReason??null,winner:model.winner??null,tick:model.tick,width:sharedWidth,height:sharedHeight,
  ships:[...model.players.map(p=>ship(p.ship,false)),...[...(model.wingmates??[]),...model.pirates].map(s=>ship(s,true))],shots:model.shots.map(shot),hullImpacts:(model.hullImpacts??[]).filter(e=>model.tick-e.tick<=10&&e.owner===player.ship.id).map(({id,weapon,x,y})=>({id,weapon,x,y})),friendlyImpacts:(model.friendlyImpacts??[]).filter(event=>model.tick-event.tick<=10)}};
}
async function sharedBody(req){
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??'')||!req.body)return null;
 const reader=req.body.getReader();let n=0,value='';const decoder=new TextDecoder('utf-8',{fatal:true});
 try{
  while(true){const r=await reader.read();if(r.done)break;
   if((n+=r.value.byteLength)>512){void reader.cancel().catch(()=>{});return null;}
   value+=decoder.decode(r.value,{stream:true});
  }
  return JSON.parse(value+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
function sharedValid(d,joining){
 if(!d||!sharedVessels.has(d.vessel)||!sharedHulls.has(d.hull))return false;
 if(joining)return (d.mode===undefined?Object.keys(d).length===3:Object.keys(d).length===4&&typeof d.mode==='string'&&Object.hasOwn(sharedModes,d.mode))&&(d.side==='allies'||d.side==='opposition');
 return Object.keys(d).length===8&&/^[\da-f-]{36}$/.test(d.instance??'')&&Number.isSafeInteger(d.seq)&&d.seq>0&&
  [d.turn,d.thrust,d.strafe].every(x=>Number.isFinite(x)&&Math.abs(x)<=1)&&typeof d.fire==='boolean';
}
async function handleSharedFlight(request,env,clock=Date.now){
 const url=new URL(request.url);
 if(url.pathname.startsWith(corsairTestPath+'/'))return handleCorsairTestFlight(request,env,clock);
 const root=url.pathname===SHARED_FLIGHT_PATH,joining=url.pathname===SHARED_FLIGHT_PATH+'/join',stepping=url.pathname===SHARED_FLIGHT_PATH+'/step',leaving=url.pathname===SHARED_FLIGHT_PATH+'/leave';
 if(!root&&!joining&&!stepping&&!leaving)return null;
 const origin=request.headers.get('origin');
 const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer',vary:'Origin'};
 if(origin===sharedSite)headers['access-control-allow-origin']=sharedSite;
 const send=(d,status=200)=>new Response(d===null?null:JSON.stringify(d),{status,headers:{...headers,'content-type':'application/json; charset=utf-8'}});
 const fail=(error,status)=>send({error},status);
 if(origin&&origin!==sharedSite&&origin!==sharedWorker)return fail('ORIGIN_NOT_ALLOWED',403);
 if(url.search)return fail('INVALID_BATTLE_REQUEST',400);
 if(request.method==='OPTIONS'){
  if(origin!==sharedSite||root||request.headers.get('access-control-request-method')!=='POST'||
   (request.headers.get('access-control-request-headers')??'').split(',').map(v=>v.trim().toLowerCase()).some(v=>v&&v!=='authorization'&&v!=='content-type'))
   return fail('PREFLIGHT_NOT_ALLOWED',403);
  headers['access-control-allow-methods']='POST';
  headers['access-control-allow-headers']='Authorization, Content-Type';
  headers['access-control-max-age']='600';
  return send(null,204);
 }
 if(request.method!==(root?'GET':'POST'))return fail('METHOD_NOT_ALLOWED',405);
 const db=env?.GALAXY_DB;
 if(!db?.prepare)return fail('BATTLE_UNAVAILABLE',503);
 try{
  if(root){
   const row=await db.prepare(sharedRead).first(),model=row?JSON.parse(row.model):null;
   const now=clock(),status=sharedCanReset(model,now)?'open':sharedClosure(model,now)?'complete':model.status;
   return send({version:1,battle:{id:'blackwake',mode:'shared',status,instance:status==='open'?null:model.instance,...sharedHome,
    autonomous:status==='running'&&model.autonomous===true,ageMs:status==='running'?Math.max(0,now-sharedStart(model)):null,bifrostCloseInMs:status==='running'&&model.bifrostAwayAt!=null&&!sharedBifrostPresent(model,now)?Math.max(0,sharedQuietMs-(now-model.bifrostAwayAt)):null,roster:sharedRosterSummary(model,now),
    joinable:status!=='complete',sides:['allies','opposition']}});
  }
  const secret=/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization')??'')?.[1];
  if(!secret)return fail('PARKING_TOKEN_REQUIRED',401);
  const data=await sharedBody(request);
  if(leaving?!(data&&Object.keys(data).length===3&&sharedVessels.has(data.vessel)&&sharedHulls.has(data.hull)&&/^[\da-f-]{36}$/.test(data.instance??'')):!sharedValid(data,joining))return fail('INVALID_BATTLE_REQUEST',400);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rift-runner:fighter-parking:v1:'+secret));
  const namespace=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  const berth=await db.prepare(sharedBerth).bind(namespace,data.hull).first();
  if(berth?.vessel!==data.vessel)return fail('PARKING_NOT_CONFIRMED',409);
  for(let i=0;i<6;i++){
   const row=await db.prepare(sharedRead).first();
   const now=clock();
   let model=row?JSON.parse(row.model):null;
   if(joining&&sharedCanReset(model,now))model=sharedNew(now,model);
   if(!model||(stepping||leaving)&&data.instance!==model.instance)return fail('BATTLE_INSTANCE_CHANGED',409);
   if(leaving){
    const pilot=model.players.find(p=>p.namespace===namespace);
    if(!pilot)return send(null,204);
    if(pilot.ship.hull!==data.hull||pilot.ship.vessel!==data.vessel)return fail('BATTLE_SLOT_CONFLICT',409);
    model.players=model.players.filter(p=>p!==pilot);
    sharedInitRoster(model);
    sharedSyncRoster(model,now);
    sharedPresence(model,now);
    if(await db.prepare(sharedUpdate).bind(JSON.stringify(model),namespace,data.hull,data.vessel,row.revision).first())return send(null,204);
    continue;
   }
   const initialized=sharedInitRoster(model);
   const beforeTick=model.tick,beforeStatus=model.status,beforeCount=model.players.length,beforeWings=model.wingmates?.length??0;
   if(model.status==='running'&&now<model.end)model.players=model.players.filter(p=>now-p.touchedAt<sharedIdleMs);
   const left=sharedSyncRoster(model,now);
   const presence=sharedPresence(model,now);
   if(!sharedFinishQuiet(model,now))sharedAdvance(model,now);
   const synced=sharedSyncRoster(model,now);
   let dirty=initialized||left||synced||presence||beforeTick!==model.tick||beforeStatus!==model.status||beforeCount!==model.players.length||beforeWings!==model.wingmates?.length;
   let p=model.players.find(p=>p.namespace===namespace);
   if(p&&(p.ship.hull!==data.hull||p.ship.vessel!==data.vessel))return fail('BATTLE_SLOT_CONFLICT',409);
   if(joining&&p&&p.side!==data.side)return fail('BATTLE_SIDE_LOCKED',409);
   if(joining&&!p){
    const slot=model.players.filter(other=>other.side===data.side).length;
    if(model.status!=='running'||slot>=sharedSlotsPerSide)return fail('BATTLE_NOT_JOINABLE',409);
    const ship=sharedPlayerShip(crypto.randomUUID(),data.vessel,data.hull,data.side,slot);
    model.players.push(p={namespace,ship,side:data.side,seq:0,touchedAt:now,inputAt:0,input:null});
    p.wingmatesAssigned=data.side==='allies'?sharedAssign(model,now,data.vessel,sharedModes[data.mode??'fleet'],ship.id):0;
    dirty=true;
   }
   if(!p)return fail('BATTLE_JOIN_REQUIRED',403);
   dirty=sharedPresence(model,now)||dirty;
   if(stepping&&data.seq>p.seq&&data.seq<=p.seq+100&&now-p.inputAt>=sharedTickMs&&model.status==='running'){
    const {turn,thrust,strafe,fire}=data;
    p.seq=data.seq;p.inputAt=now;p.touchedAt=now;p.input={turn,thrust,strafe,fire};dirty=true;
   }
   if(!dirty)return send(sharedSnapshot(model,p));
   const args=[JSON.stringify(model),namespace,data.hull,data.vessel];
   const stmt=row?db.prepare(sharedUpdate).bind(...args,row.revision):db.prepare(sharedInsert).bind(...args);
   if(await stmt.first())return send(sharedSnapshot(model,p));
  }
  return fail('BATTLE_BUSY',503);
 }catch{return fail('BATTLE_UNAVAILABLE',503);}
}
// The cron never starts a second round atop an active player room, never
// recreates a completed automatic window, and never consumes player seats.
function sharedPortRestock(model,services,now){
 let changed=false;
 if(!model)return false;
 for(const [vessel,visit] of Object.entries(services)){
  if(!sharedVessels.has(vessel)||!/^(?:meridian|lyren|serein|verdan|siroc)-resupply$/.test(visit?.stationId)||!Number.isSafeInteger(visit.arrivedAt)||
     !Number.isSafeInteger(visit.departAt)||visit.readyAt!==visit.arrivedAt+300000||now<visit.readyAt||now>=visit.departAt||
     (model.portRestockedAt?.[vessel]??0)>=visit.arrivedAt)continue;
  model.portRestockedAt??={};
  model.portRestockedAt[vessel]=visit.arrivedAt;
  for(const pilot of model.roster){
   if(pilot.vessel===vessel&&!pilot.lease&&pilot.readyAt>now)pilot.readyAt=0;
  }
  model.carrierStock[vessel]=Math.max(sharedInitialCarrierStock,model.carrierStock[vessel]);
  changed=true;
 }
 return changed;
}
async function tickSharedFlightRoster(env,now=Date.now(),services={}){
 const db=env?.GALAXY_DB;
 if(!db?.prepare||!Number.isSafeInteger(now))return false;
 const window=Math.floor(now/sharedAutoPeriodMs);
 try{
  for(let tries=0;tries<4;tries++){
   const row=await db.prepare(sharedRead).first();
   let model=row?JSON.parse(row.model):null,dirty=false;
   if(model){
    dirty=sharedInitRoster(model);
    const tick=model.tick,status=model.status,count=model.players.length;
    if(status==='running'&&now<model.end)model.players=model.players.filter(p=>now-p.touchedAt<sharedIdleMs);
    const left=sharedSyncRoster(model,now);
    // Cron drives only auto rounds or finalizes old rounds; manual combat stays request-driven.
    const presence=sharedPresence(model,now);
    const closed=sharedFinishQuiet(model,now);
    if(!closed&&(model.autonomous||now>=model.end))sharedAdvance(model,now,true);
    const synced=sharedSyncRoster(model,now);
    dirty=sharedPortRestock(model,services,now)||dirty||left||synced||presence||closed||tick!==model.tick||status!==model.status||count!==model.players.length;
   }
   if(sharedCanReset(model,now)&&now%sharedAutoPeriodMs<sharedAutoLifetimeMs&&model?.autoWindow!==window){
    const carrierOrder=window%2?['bifrost','rift-carrier']:['rift-carrier','bifrost'];
    const summary=sharedRosterSummary(model,now);
    const vessel=carrierOrder.find(id=>summary[id].available>0&&sharedCarrierReserve(model,id,now).availableShips>0);
    if(vessel){
     model=sharedNew(now,model,true);model.autoWindow=window;
     model.end=(window*sharedAutoPeriodMs)+sharedAutoLifetimeMs;
     sharedAssign(model,now,vessel,2,null);
     sharedPresence(model,now);
     dirty=true;
    }
   }
   if(!dirty)return false;
   const json=JSON.stringify(model);
   const stmt=row?db.prepare("UPDATE rift_shared_flight SET revision=revision+1,model=?1 WHERE battle_id='blackwake' AND revision=?2 RETURNING revision").bind(json,row.revision):
    db.prepare("INSERT OR IGNORE INTO rift_shared_flight(battle_id,revision,model) VALUES('blackwake',1,?1) RETURNING revision").bind(json);
   if(await stmt.first())return true;
  }
 }catch{/* Existing scheduled jobs must continue on storage trouble. */}
 return false;
}
const corsairTestPath='/api/multiplayer/battles/corsair-test';
const corsairTestRead='SELECT revision,model FROM rift_corsair_test WHERE vessel_id=?1';
const corsairTestBerthCheck='EXISTS (SELECT 1 FROM rift_fighter_parking WHERE vessel_id=?1 AND namespace_hash=?3 AND hull_id=?4)';
const corsairTestInsert='INSERT OR IGNORE INTO rift_corsair_test(vessel_id,revision,model) SELECT ?1,1,?2 WHERE '+corsairTestBerthCheck+' RETURNING revision';
const corsairTestUpdate='UPDATE rift_corsair_test SET revision=revision+1,model=?2 WHERE vessel_id=?1 AND revision=?5 AND '+corsairTestBerthCheck+' RETURNING revision';
const corsairTestOpenMs=180000, corsairTestRoundMs=360000;
// Match local hull durability and keep the roles distinct in co-op.
// The co-op test still standardizes weapon damage regardless of loadout.
const corsairTestFighters={
 'rift-fighter':{hp:20,pace:1,handling:1},
 'stocky-light-fighter':{hp:26,pace:.88,handling:.92},
 'bastion-9':{hp:16,pace:1.12,handling:1.08}
};
function corsairTestNew(now){
 return {id:'corsair-test',instance:crypto.randomUUID(),status:'running',waiting:true,at:now,end:now+corsairTestOpenMs,
  tick:0,players:[],shots:[],shotId:0,wingmates:[],pirates:[
   sharedShip('pirate-core','pirate','blackwake','pirate-multicrew',900,1040,Math.PI/2,75),
   sharedShip('pirate-1','pirate','blackwake','pirate-multicrew',705,1160,Math.PI/2,45),
   sharedShip('pirate-2','pirate','blackwake','pirate-multicrew',1095,1160,Math.PI/2,45)]};
}
const corsairTestDead=(model,now)=>!model||now>=model.end||model.waiting&&now-model.players[0].touchedAt>=sharedIdleMs||
 model.status==='complete'&&now>=model.completedAt+sharedDebriefMs||
 !model.waiting&&model.players.every(p=>now-p.touchedAt>=sharedIdleMs);
async function handleCorsairTestFlight(request,env,clock){
 const url=new URL(request.url),action=url.pathname.slice(corsairTestPath.length+1);
 const send=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
 const fail=(error,status)=>send({error},status);
 if(url.search||!['status','join','step'].includes(action))return fail('INVALID_TEST_REQUEST',400);
 if(request.headers.get('origin')&&request.headers.get('origin')!==sharedWorker)return fail('ORIGIN_NOT_ALLOWED',403);
 if(request.method!=='POST')return fail('METHOD_NOT_ALLOWED',405);
 const secret=/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization')??'')?.[1];
 if(!secret)return fail('PARKING_TOKEN_REQUIRED',401);
 const db=env?.GALAXY_DB;
 if(!db?.prepare)return fail('TEST_UNAVAILABLE',503);
 try{
  const data=await sharedBody(request);
  if(!data||!sharedVessels.has(data.vessel)||!sharedHulls.has(data.hull))return fail('INVALID_TEST_REQUEST',400);
  const validId=id=>typeof id==='string'&&/^[\da-f-]{36}$/.test(id);
  const keys=Object.keys(data).length;
  if(action==='status'&&keys!==2||action==='join'&&(keys!==3||data.instance!==null&&!validId(data.instance))||
   action==='step'&&(!validId(data.instance)||!sharedValid(data,false)))return fail('INVALID_TEST_REQUEST',400);
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rift-runner:fighter-parking:v1:'+secret));
  const namespace=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  const {vessel,hull}=data;
  for(let i=0;i<6;i++){
   const berth=await db.prepare(sharedBerth).bind(namespace,hull).first();
   if(berth?.vessel!==vessel)return fail('PARKING_NOT_CONFIRMED',409);
   const row=await db.prepare(corsairTestRead).bind(vessel).first(),now=clock();
   let model=row?JSON.parse(row.model):null;
   if(corsairTestDead(model,now)){
    if(action==='status')return send({status:'open',instance:null,players:0});
    if(action==='join'&&data.instance===null)model=corsairTestNew(now);
    else if(action==='step'&&model?.instance===data.instance){
     const p=model.players.find(x=>x.namespace===namespace&&x.ship.hull===hull);
     if(p){model.waiting=false;model.status='complete';return send(sharedSnapshot(model,p));}
     return fail('TEST_JOIN_REQUIRED',403);
    }else return fail('TEST_INSTANCE_CHANGED',409);
   }else if(action!=='status'&&data.instance!==model.instance)return fail('TEST_INSTANCE_CHANGED',409);
   let p=model.players.find(x=>x.namespace===namespace);
   if(action==='status')return send({status:model.status==='complete'?'complete':p?.ship.hull===hull?'seated':model.waiting?'waiting':'running',
    instance:model.instance,players:model.players.length});
   if(p&&p.ship.hull!==hull)return fail('TEST_SLOT_CONFLICT',409);
   if(action==='join'&&!p){
    if(!model.waiting||model.status!=='running'||model.players.length>=2)return fail('TEST_NOT_JOINABLE',409);
    const slot=model.players.length;
    const {hp,pace,handling}=corsairTestFighters[hull];
    const ship=Object.assign(sharedShip(crypto.randomUUID(),'ally',vessel,hull,850+slot*100,1680,-Math.PI/2,hp),{pace,handling});
    model.players.push(p={namespace,ship,seq:0,touchedAt:now,inputAt:0,input:null});
    if(model.players.length===2){
     model.waiting=false;model.at=now;model.end=now+corsairTestRoundMs;
     for(const person of model.players){person.touchedAt=now;person.input=null;}
    }
   }
   if(!p)return fail('TEST_JOIN_REQUIRED',403);
   if(!model.waiting)sharedAdvance(model,now);
   if(action==='join')p.touchedAt=now;
   if(action==='step'&&model.status==='running'&&data.seq>p.seq&&data.seq<=p.seq+100&&now-p.inputAt>=sharedTickMs){
    const {turn,thrust,strafe,fire}=data;
    p.seq=data.seq;p.touchedAt=p.inputAt=now;
    p.input=model.waiting?null:{turn,thrust,strafe,fire};
   }
   const args=[vessel,JSON.stringify(model),namespace,hull];
   const stmt=row?db.prepare(corsairTestUpdate).bind(...args,row.revision):db.prepare(corsairTestInsert).bind(...args);
   if(await stmt.first())return send(sharedSnapshot(model,p));
  }
  return fail('TEST_BUSY',503);
 }catch{return fail('TEST_UNAVAILABLE',503);}
}
// Public stock and aggregate berth occupancy only; never serialize berth rows.
const carrierStatsPath=/^\/api\/multicrew\/vessels\/(rift-carrier|bifrost)\/stats$/;
const carrierStatsSite='https://rift-runner.boundlessghost16.chatgpt.site';
const carrierStatsWorker='https://rift-runner.gambizt3.workers.dev';
// Authored overworld formation, separate from reserve hulls and live berth counts.
const carrierStatsFormations={
 'rift-carrier':[
  {id:'rift-carrier',name:'Pegasus',vesselClass:'Pegasus-class carrier',role:'command',forward:0,lateral:0},
  {id:'RN:002',name:'002 Resolute Corvette',guildId:'federal-navy',vesselClass:'Corvette',hullModel:'Resolute',multicrew:true,commanderName:'Naomi Rook',commanderTitle:'Captain',role:'escort',forward:-55,lateral:42}
 ],
 bifrost:[
  {id:'bifrost',name:'Bifrost',vesselClass:'Bifrost-class carrier',role:'command',forward:0,lateral:0}
 ]
};
// Assigned reserve profiles are distinct from a player's fitted inventory.
const carrierReserveWingFit=Object.freeze({engine:'stock-thruster',core:'weifer-he3-core',battery:'kestrel-h20-reserve-cell',
 weapons:Object.freeze(['sparrow-s2','sparrow-s2'])});
const carrierFitsByHull=Object.freeze({'bastion-9':carrierReserveWingFit,'stocky-light-fighter':carrierReserveWingFit});
// Standard-volley damage: reserve Rift-4 uses the actual online NPC shot;
 // a Sparrow S2 does 2 per projectile in the fighter fitter and both mounted
 // Sparrows fire together. Burst/reload, preview turrets, and personal fits
 // are out of scope, as are player readiness and any unverified escort stores.
const carrierSparrowVolleyDamage=2;
const carrierReserveWeaponPower={
 'rift-fighter':sharedRiftReserveVolleyDamage,
 ...Object.fromEntries(Object.entries(carrierFitsByHull).map(([hull,fit])=>
  [hull,fit.weapons.reduce((sum,id)=>sum+(id==='sparrow-s2'?carrierSparrowVolleyDamage:0),0)]))
};
// Shared class rules, separate from carrier identity and persisted inventories.
const carrierClassRules=Object.freeze({
 carrier:Object.freeze({launchableHulls:Object.freeze(['rift-fighter'])})
});
function carrierArmadaPower(formation,carrierShipsByHull,npcPilots){
 const {launchableHulls}=carrierClassRules.carrier;
 const availableNpcPilots=npcPilots.available;
 const storedWeaponPower=Object.entries(carrierShipsByHull).reduce((total,[hull,count])=>
  total+count*(carrierReserveWeaponPower[hull]??0),0);
 // The shared battle service only assigns Rift-3s today. Do not present
 // the other stored airframes as deployable until that service can use them.
 const fighters=launchableHulls.reduce((total,hull)=>total+carrierShipsByHull[hull],0);
 const weaponPower=launchableHulls.reduce((total,hull)=>total+carrierShipsByHull[hull]*carrierReserveWeaponPower[hull],0);
 const launchReady={manpower:weaponPower*availableNpcPilots,weaponPower,fighters,
  availableNpcPilots,deployedNpcPilots:npcPilots.deployed,recoveringNpcPilots:npcPilots.replenishing,
  npcCapacity:npcPilots.capacity,
  heldSwift:carrierShipsByHull['bastion-9'],heldBison:carrierShipsByHull['stocky-light-fighter']};
 // The legacy stored-inventory score remains available for existing clients.
 return {launchReady,vesselCount:formation.length,vessels:formation,manpower:storedWeaponPower*availableNpcPilots,
  storedWeaponPower,availableNpcPilots,availablePlayerPilots:null,playerStoredWeaponPower:null,
  coverage:'verified-npc-only'};
}
const carrierStatsRead=`WITH battle AS (
 SELECT model FROM rift_shared_flight WHERE battle_id='blackwake'
 ), active_flights AS (
 SELECT json_extract(p.value,'$.namespace') AS owner, json_extract(p.value,'$.ship.hull') AS hull
 FROM battle,json_each(battle.model,'$.players') AS p
 WHERE json_extract(battle.model,'$.status')='running'
 AND json_extract(battle.model,'$.end')>?2
 AND json_extract(p.value,'$.touchedAt')>?2-30000
 AND json_extract(p.value,'$.ship.vessel')=?1
 ), stored AS (
 SELECT namespace_hash,hull_id FROM rift_fighter_parking AS berth
 WHERE berth.vessel_id=?1 AND berth.bay IN (1,2,4,6)
 AND berth.hull_id IN ('rift-fighter','bastion-9','stocky-light-fighter')
 AND NOT EXISTS(SELECT 1 FROM active_flights AS f WHERE f.owner=berth.namespace_hash AND f.hull=berth.hull_id)
 ), totals AS (
 SELECT COUNT(DISTINCT namespace_hash) AS owners,
 COUNT(CASE WHEN hull_id='rift-fighter' THEN 1 END) AS rift,
 COUNT(CASE WHEN hull_id='bastion-9' THEN 1 END) AS bastion,
 COUNT(CASE WHEN hull_id='stocky-light-fighter' THEN 1 END) AS stocky
 FROM stored
 )
 SELECT s.supply,totals.*,(SELECT model FROM battle) AS battleModel,r.he3,r.credits,r.metals
 FROM rift_carrier_supplies AS s CROSS JOIN totals
 LEFT JOIN rift_capital_resources AS r ON r.vessel_id=s.vessel_id WHERE s.vessel_id=?1`;
async function handleCarrierStats(request,env,clock=Date.now){
 const url=new URL(request.url),vesselId=carrierStatsPath.exec(url.pathname)?.[1];
 if(!vesselId)return null;
 const origin=request.headers.get('origin');
 const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store',
  'x-content-type-options':'nosniff',vary:'Origin'};
 if(origin===carrierStatsSite)headers['access-control-allow-origin']=carrierStatsSite;
 const send=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,...extra}});
 if(origin&&origin!==carrierStatsSite&&origin!==carrierStatsWorker)return send({error:'ORIGIN_NOT_ALLOWED'},403);
 if(request.method!=='GET')return send({error:'METHOD_NOT_ALLOWED'},405,{allow:'GET'});
 if(url.search)return send({error:'INVALID_STATS_REQUEST'},400);
 try{
  const now=clock(),row=await env.GALAXY_DB.prepare(carrierStatsRead).bind(vesselId,now).first();
  if(row&&[row.supply,row.owners,row.rift,row.bastion,row.stocky].every(n=>Number.isSafeInteger(n)&&n>=0)){
   const battle=row.battleModel?JSON.parse(row.battleModel):null;
   const npcPilots=sharedRosterSummary(battle,now)[vesselId];
   const availablePilots=npcPilots.available,{storedStock,availableShips}=sharedCarrierReserve(battle,vesselId,now);
   const formation=carrierStatsFormations[vesselId],carrierShipsByHull=sharedCarrierShipsInside(battle,vesselId,now);
   const {he3,credits,metals}=row;
   const capitalResources=[he3,credits,metals].every(n=>Number.isSafeInteger(n)&&n>=0)?{he3,credits,metals}:null;
   return send({version:1,vesselId,supply:row.supply,capitalResources,playerPilotsAboard:row.owners,
    armada:carrierArmadaPower(formation,carrierShipsByHull,npcPilots),
    playersWithInsideShips:row.owners,npcPilotsAboard:availablePilots,carrierRift4sInside:availableShips,
    carrierShipsByHull,carrierFitsByHull,
    playerShipsByHull:{'rift-fighter':row.rift,'bastion-9':row.bastion,'stocky-light-fighter':row.stocky},
    npcPilots,availableShips,availablePilots,carrierFighterStock:storedStock,manpower:availableShips*availablePilots},200,
    {'cache-control':'public, max-age=15'});
  }
 }catch{/* Fail closed without exposing query details. */}
 return send({error:'CARRIER_STATS_UNAVAILABLE'},503);
}

const fleetSpaceHandler=(()=>{
const shipDefinitions=(()=>{const window={};const module=undefined;
'use strict';
// Canonical hull geometry and installed weapon specs. Room state, camera
// zoom, UI scale, and simulator-only overrides do not belong in this catalog.
((root)=>{
 const freeze=Object.freeze;
 const pegasusPads=freeze([[229,537],[281,537],[229,607],[281,607]].map(freeze));
 const pegasusFrame=freeze([292,438]),crosswindFrame=freeze([350*211/777,350]);
 const rift3=freeze({id:'rift-fighter',class:'fighter',frame:freeze([87.36,58.24]),art:freeze([480,320]),visible:freeze([394,266])});
 const riftSize=freeze({width:rift3.frame[0]*rift3.visible[0]/rift3.art[0],length:rift3.frame[1]*rift3.visible[1]/rift3.art[1]});
 const docking=freeze({parkedFighterScale:.33,touchdownSeconds:1.35,liftOffSeconds:1.35});
 const hyperdrive=freeze({name:'Hyperdrive',spool:4,burst:1.2,cooldown:12,multiplier:2.85,minimumFraction:.42});
 const shieldRules=freeze({rechargeDelay:4,rechargeRate:16,collapseSeconds:1.44,reducedCollapseSeconds:.48,fullWaveSeconds:2.65,reducedWaveSeconds:1});
 const resoluteLength=rift3.frame[1]*4.6;
 const crosswindBroadside=freeze({id:'crosswind-broadside',damage:22,speed:400,effects:freeze({smokeSeconds:15,smokeCap:128})});
 const resoluteTwinGun=freeze({id:'resolute-twin',damage:6,speed:520,cycle:1.05,barrelGap:.13,spreadMin:.25,spreadMax:1.2,effects:freeze({muzzleRing:6})});
 const scaledHull=(id,name,shipClass,scale,chart,asset,alpha,frame,handling,shield,weapon=null)=>{
  const [aw,ah]=asset,[l,t,r,b]=alpha,[fw,fh]=frame;
  const width=scale*chart[1]/44*riftSize.width,length=scale*chart[0]/29*riftSize.length;
  return freeze({id,name,class:shipClass,scale,chart:freeze(chart),asset:freeze(asset),alpha:freeze(alpha),frame:freeze(frame),
   width,length,x:width/((r-l)*fw/aw),y:length/((b-t)*fh/ah),stern:(b/ah-.5)*fh,handling:freeze({name,...handling}),shield,weapon});
 };
 const pegasus=scaledHull('pegasus','Pegasus','carrier',.9,[605,278],[512,768],[97,7,416,733],pegasusFrame,{mass:85,max:91,accel:27,turn:.30},160);
 const crosswind=scaledHull('crosswind','Crosswind','frigate',1.875,[255,54],[215,780],[3,2,212,777],crosswindFrame,{mass:38,max:119,accel:38,turn:.47},110,crosswindBroadside);
 const resolute=scaledHull('resolute','Resolute','corvette',1.4,[137,37],[147,459],[0,0,147,459],[resoluteLength*147/459,resoluteLength],{mass:16,max:148,accel:53,turn:.68},75,resoluteTwinGun);
 const ships=freeze({[rift3.id]:freeze({...rift3,artUrl:'./fighter-winged.png?v=23'}),
  pegasus:freeze({...pegasus,artUrl:'./carrier-capital.webp?v=133',detailArt:'./carrier-top.webp',pads:pegasusPads}),
  crosswind:freeze({...crosswind,artUrl:'./blackwater-frigate.webp'}),
  resolute:freeze({...resolute,artUrl:'./corvette-rift4-scale-v6.webp',turretArt:'./corvette-twin-s4.svg?v=gunmetal-1'})});
 const catalog=freeze({ships,riftSize,docking,hyperdrive,shieldRules,capitalShips:freeze([ships.pegasus,ships.crosswind,ships.resolute]),get:id=>ships[id]});
 if(typeof module==='object'&&module.exports)module.exports=catalog;
 else root.RiftShipDefinitions=catalog;
})(typeof window==='object'?window:globalThis);

return window.RiftShipDefinitions;})();
// Stable Armada IDs, not display names or Galaxy coordinates. A cruiser
// with launch/docking facilities can use this same room model. Do not add
// a cruiser until it has its own real Armada ID, berths and pad layout.
const flightDeck=(name,hullClass,layout,recoveryPad)=>Object.freeze({
 name,hullClass,recoveryPad,
 pads:Object.freeze(layout.map(([x,y],id)=>Object.freeze({id,x:900+x*3,y:1540+y*3})))
});
const pegasusHull=shipDefinitions.get('pegasus'),[frameWidth,frameHeight]=pegasusHull.frame,[artWidth,artHeight]=pegasusHull.asset;
const pegasusShip=Object.freeze({id:pegasusHull.id,x:900,y:1320,heading:-Math.PI/2,
 width:frameWidth*pegasusHull.x,height:frameHeight*pegasusHull.y});
const pegasusRoom=Object.freeze({name:'Pegasus',hullClass:'carrier',recoveryPad:3,layoutVersion:2,carrier:pegasusShip,
 pads:Object.freeze(pegasusHull.pads.map(([x,y],id)=>Object.freeze({
  id,x:pegasusShip.x+(x/artWidth-.5)*pegasusShip.width,y:pegasusShip.y+(y/artHeight-.5)*pegasusShip.height})))});
const FLEET_SPACE_ROOMS=Object.freeze({
 'rift-carrier':pegasusRoom,
 bifrost:flightDeck('Bifrost','carrier',[[-77,71],[77,71],[-88,112],[88,112]],3)
});
// First shared-exterior slice. No combat, economy or writes to the parked berth.
const FLEET_SPACE_PATH='/api/fleet-space';
const rooms=FLEET_SPACE_ROOMS;
const hulls=new Set(['rift-fighter','bastion-9','stocky-light-fighter']);
const shapes={status:['hull'],enter:['hull'],launch:['hull'],step:['hull','seq','turn','thrust'],dock:['hull'],'cancel-dock':['hull'],store:['hull'],disconnect:['hull']};
const read='SELECT model, revision FROM rift_fleet_space WHERE armada_id=?1';
const berth='SELECT vessel_id AS vessel FROM rift_fighter_parking WHERE namespace_hash=?1 AND hull_id=?2';
const add=`INSERT OR IGNORE INTO rift_fleet_space(armada_id,revision,model)
 SELECT ?1,1,?2 WHERE EXISTS(SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?3 AND hull_id=?4 AND vessel_id=?1)
 RETURNING revision`;
const write=`UPDATE rift_fleet_space SET model=?2,revision=revision+1 WHERE armada_id=?1 AND revision=?5
 AND EXISTS(SELECT 1 FROM rift_fighter_parking WHERE namespace_hash=?3 AND hull_id=?4 AND vessel_id=?1)
 RETURNING revision`;
const width=1800,height=2400,leaseMs=12000,padGraceMs=30000,staleMs=30*60*1000,maxSeats=16;
const dockingRange=170,captureRange=38,departureClearance=34,requestTimeoutMs=20000;
const gap=(ship,pad)=>Math.hypot(ship.x-pad.x,ship.y-pad.y);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const closedInput={turn:0,thrust:0};
function advance(player,now){
 if(player.phase!=='airborne')return;
 const maxTime=Math.min(now,player.inputAt+400);
 let remaining=Math.max(0,maxTime-player.movedAt);
 while(remaining>0){
  const dt=Math.min(remaining,50)/1000;remaining-=dt*1000;
  player.heading+=player.input.turn*2.6*dt;
  const a=player.heading,pace=player.input.thrust*145;
  player.x=clamp(player.x+Math.cos(a)*pace*dt,24,width-24);
  player.y=clamp(player.y+Math.sin(a)*pace*dt,24,height-24);
 }
 player.movedAt=now;
}
function active(p,now){return p.connected&&now-p.seen<leaseMs;}
function serviceRecovery(room,players,now){
 const pad=room.pads.find(p=>p.id===room.recoveryPad);
 for(const p of players){
  if(p.dockOrder&&(!active(p,now)||p.phase!=='airborne'||now>=p.dockUntil||gap(p,pad)>dockingRange)){
   p.dockOrder=null;p.dockUntil=null;
  }
 }
 const queue=players.filter(p=>p.dockOrder).sort((a,b)=>a.dockOrder-b.dockOrder);
 const linedUp=p=>active(p,now)&&p.phase==='airborne'&&p.pad==null&&gap(p,pad)<=captureRange&&
  (now-p.inputAt>=400||p.input.thrust<=.15);
 // Radio requests keep priority. A slow unqueued arrival may land only
 // when there is neither an occupied pad nor another pilot waiting.
 const pilot=queue[0]??players.filter(linedUp).sort((a,b)=>gap(a,pad)-gap(b,pad))[0];
 if(pilot&&!players.some(p=>p.pad===pad.id)&&linedUp(pilot)){
  Object.assign(pilot,{phase:'pad',pad:pad.id,x:pad.x,y:pad.y,heading:-Math.PI/2,
   input:closedInput,inputAt:now,movedAt:now,dockOrder:null,dockUntil:null});
 }
 return queue.filter(p=>p.dockOrder);
}
function expose(p,now){
 return {id:p.id,hull:p.hull,x:p.x,y:p.y,heading:p.heading,phase:p.phase,pad:p.pad,connected:active(p,now)};
}
async function body(request){
 const reader=request.body?.getReader();if(!reader)return null;
 const decoder=new TextDecoder('utf-8',{fatal:true});let raw='',size=0;
 try{
  for(;;){
   const {done,value}=await reader.read();if(done)break;
   size+=value.byteLength;if(size>600){await reader.cancel();return null;}
   raw+=decoder.decode(value,{stream:true});
  }
  return JSON.parse(raw+decoder.decode());
 }catch{return null;}finally{reader.releaseLock();}
}
function valid(action,d){
 if(!d||Array.isArray(d)||typeof d!=='object'||!hulls.has(d.hull))return false;
 const shape=shapes[action];if(Object.keys(d).length!==shape.length||shape.some(k=>!Object.hasOwn(d,k)))return false;
 return action!=='step'||Number.isSafeInteger(d.seq)&&d.seq>0&&Number.isFinite(d.turn)&&Math.abs(d.turn)<=1&&
  Number.isFinite(d.thrust)&&d.thrust>=0&&d.thrust<=1;
}
async function handleFleetSpace(request,env,clock=Date.now){
 const url=new URL(request.url);
 if(!url.pathname.startsWith(FLEET_SPACE_PATH+'/'))return null;
 const response=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
 const error=(key,status)=>response({error:key},status);
 const [,armada,action]=new RegExp('^'+FLEET_SPACE_PATH+'/([a-z-]+)/([a-z-]+)$').exec(url.pathname)??[];
 if(!armada||!Object.hasOwn(rooms,armada)||!Object.hasOwn(shapes,action)||url.search)return error('UNKNOWN_FLEET_ACTION',404);
 if(request.method!=='POST')return error('METHOD_NOT_ALLOWED',405);
 // The prototype is same-origin only; its beta UI must be served by the Worker.
 const origin=request.headers.get('origin');
 if(origin&&origin!==url.origin)return error('ORIGIN_NOT_ALLOWED',403);
 const token=/^Bearer ([0-9a-f]{64})$/.exec(request.headers.get('authorization')??'')?.[1];
 if(!token)return error('BERTH_ACCESS_REQUIRED',401);
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))return error('INVALID_FLEET_REQUEST',400);
 const data=await body(request);
 if(!valid(action,data))return error('INVALID_FLEET_REQUEST',400);
 const db=env?.GALAXY_DB;if(!db?.prepare)return error('FLEET_UNAVAILABLE',503);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('rift-runner:fighter-parking:v1:'+token));
 const pilot=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
 const room=rooms[armada];
 try{
  const verified=await db.prepare(berth).bind(pilot,data.hull).first();
  if(verified?.vessel!==armada)return error('PARKING_NOT_CONFIRMED',409);
  if(action==='status'){
   const row=await db.prepare(read).bind(armada).first();
   const player=row?JSON.parse(row.model).players.find(p=>p.pilot===pilot&&p.hull===data.hull):null;
   // Personal hangar view: do not open a room, reserve a pad or expose its roster.
   return response({version:1,armada,name:room.name,hull:data.hull,shipId:player?.id??null,phase:player?.phase??'stored'});
  }
  for(let attempt=0;attempt<6;attempt++){
   const now=clock(),row=await db.prepare(read).bind(armada).first();
   const model=row?JSON.parse(row.model):{lastUpdated:0,players:[]};
   const at=Math.max(now,model.lastUpdated);
   const all=model.players.filter(p=>at-p.seen<=staleMs);
   model.players=all;
   if(room.layoutVersion&&model.layoutVersion!==room.layoutVersion){
    // Keep air traffic and pilot IDs where they are. Only craft physically
    // on a pad move with its updated deck point; the old runway is retired.
    for(const craft of all){
     if(craft.phase==='pad'){
      const pad=room.pads.find(candidate=>candidate.id===craft.pad);
      if(pad){craft.x=pad.x;craft.y=pad.y;}
     }else if(craft.phase==='airborne'&&craft.pad!=null)craft.pad=null;
    }
    model.layoutVersion=room.layoutVersion;
   }
   let player=all.find(p=>p.pilot===pilot);
   if(player&&player.hull!==data.hull)return error('SELECTED_SHIP_CHANGED',409);
   if(action!=='enter'&&(!player||!active(player,at)))return error('ENTER_FLEET_FIRST',409);
   for(const p of all){
    advance(p,at);
    if(p.phase==='pad'&&at-p.seen>=padGraceMs){p.phase='standby';p.pad=null;}
    if(p.phase==='airborne'&&p.pad!=null){
     const launchPad=room.pads.find(pad=>pad.id===p.pad);
     if(!launchPad||gap(p,launchPad)>=(p.pad===room.recoveryPad?captureRange+10:departureClearance))p.pad=null;
     else if(at-p.seen>=padGraceMs){p.phase='standby';p.pad=null;}
    }
   }
   if(action==='enter'){
    if(!player&&all.length>=maxSeats)return error('FLEET_IS_FULL',409);
    if(!player){
     player={pilot,id:crypto.randomUUID(),hull:data.hull,phase:'standby',pad:null,x:900,y:1900,heading:-Math.PI/2,seq:0,input:closedInput,inputAt:at,movedAt:at,connected:false,seen:at};
     all.push(player);
    }
    if(player.phase==='standby'||player.phase==='stored'){
     const pad=room.pads.find(candidate=>candidate.id!==room.recoveryPad&&!all.some(p=>p.pad===candidate.id));
     if(!pad)return error('LAUNCH_PADS_BUSY',409);
     Object.assign(player,{phase:'pad',pad:pad.id,x:pad.x,y:pad.y,heading:-Math.PI/2});
    }
    if(!active(player,at)){player.input=closedInput;player.inputAt=at;player.movedAt=at;}
    player.connected=true;
   }else if(action==='launch'){
    if(player.phase==='pad')Object.assign(player,{phase:'airborne',input:closedInput,inputAt:at,movedAt:at});
   }else if(action==='dock'){
    const recovery=room.pads.find(pad=>pad.id===room.recoveryPad);
    if(player.phase==='airborne'&&player.pad==null&&gap(player,recovery)<=dockingRange&&!player.dockOrder){
     model.dockSerial=(model.dockSerial??0)+1;
     player.dockOrder=model.dockSerial;player.dockUntil=at+requestTimeoutMs;
    }
   }else if(action==='cancel-dock'){
    player.dockOrder=null;player.dockUntil=null;
   }else if(action==='store'){
    if(player.phase==='pad')Object.assign(player,{phase:'stored',pad:null,connected:false,input:closedInput});
   }else if(action==='step'&&data.seq>player.seq&&data.seq<=player.seq+100){
    // Clients cannot set coordinates or reuse an old input sequence.
    player.seq=data.seq;player.input={turn:data.turn,thrust:data.thrust};player.inputAt=at;
   }else if(action==='disconnect'){
    player.connected=false;player.input=closedInput;player.inputAt=at;player.movedAt=at;
   }
   player.seen=at;model.lastUpdated=at;
   const queue=serviceRecovery(room,all,at);
   const place=queue.indexOf(player);
   const recovery=room.pads.find(pad=>pad.id===room.recoveryPad);
   const docking={place:place<0?null:place+1,inRange:player.phase==='airborne'&&player.pad==null&&gap(player,recovery)<=dockingRange};
   const args=[armada,JSON.stringify(model),pilot,data.hull];
   const saved=await (row?db.prepare(write).bind(...args,row.revision):db.prepare(add).bind(...args)).first();
   if(saved)return response({version:1,self:player.id,lastSeq:player.seq,docking,state:{armada,name:room.name,hullClass:room.hullClass,pads:room.pads,recoveryPad:room.recoveryPad,revision:saved.revision,width,height,...(room.carrier?{carrier:room.carrier}:{}),
    ships:all.filter(p=>p===player||active(p,at)).map(p=>expose(p,at))}});
  }
  return error('FLEET_BUSY',503);
 }catch{return error('FLEET_UNAVAILABLE',503);}
}

return handleFleetSpace;})();


async function pilotPairAction(data,db,now,request,send){
 const pubOk=s=>typeof s==='string'&&/^[A-Za-z0-9_-]{87}$/.test(s);
 const codeOk=s=>typeof s==='string'&&/^[0-9]{4}$/.test(s);
 const idOk=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const unavailable=()=>send({error:'That pairing code is not active. Check the four digits on your PC.'},404);
 if(data.op==='pair-open'){
  if(!pubOk(data.pub)||!idOk(data.id))return send({error:'Invalid pairing request.'},400);
  const seed='rift-pair:'+Math.floor(now/86400000)+':'+(request.headers.get('cf-connecting-ip')??'unknown');
  const bucket=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(seed))),n=>n.toString(16).padStart(2,'0')).join('');
  const quota=await db.prepare('SELECT COUNT(*) AS n FROM rift_pilot_pairs WHERE bucket=? AND expires_ms>?').bind(bucket,now).first();
  if(quota?.n>=6)return send({error:'Too many active codes. Try again in a few minutes.'},429);
  for(let i=0;i<8;i++){
   const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%10000).padStart(4,'0'),expires=now+300000;
   const r=await db.prepare('INSERT INTO rift_pilot_pairs(code,id,pub,expires_ms,bucket,envelope) SELECT ?1,?2,?3,?4,?5,NULL WHERE (SELECT COUNT(*) FROM rift_pilot_pairs WHERE bucket=?5 AND expires_ms>?6)<6 ON CONFLICT(code) DO UPDATE SET id=excluded.id,pub=excluded.pub,expires_ms=excluded.expires_ms,bucket=excluded.bucket,envelope=NULL WHERE rift_pilot_pairs.expires_ms<=?6').bind(code,data.id,data.pub,expires,bucket,now).run();
   if(r.meta?.changes===1)return send({code,expires},201);
  }
  return send({error:'Could not reserve a code. Try again.'},429);
 }
 if(data.op==='pair-key'){
  if(!codeOk(data.code))return unavailable();
  const row=await db.prepare('SELECT pub FROM rift_pilot_pairs WHERE code=? AND expires_ms>? AND envelope IS NULL').bind(data.code,now).first();
  return row?send({pub:row.pub}):unavailable();
 }
 if(data.op==='pair-send'){
  if(!codeOk(data.code)||!pubOk(data.pub)||typeof data.envelope!=='string'||!/^[A-Za-z0-9_-]{87}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,46500}$/.test(data.envelope))return send({error:'Invalid encrypted save.'},400);
  const r=await db.prepare('UPDATE rift_pilot_pairs SET envelope=? WHERE code=? AND pub=? AND expires_ms>? AND envelope IS NULL').bind(data.envelope,data.code,data.pub,now).run();
  return r.meta?.changes===1?send({sent:true}):unavailable();
 }
 if(data.op==='pair-receive'){
  if(!idOk(data.id))return unavailable();
  const row=await db.prepare('SELECT envelope FROM rift_pilot_pairs WHERE id=? AND expires_ms>?').bind(data.id,now).first();
  return row?send({envelope:row.envelope}):unavailable();
 }
 if(data.op==='pair-close'){
  if(idOk(data.id))await db.prepare('DELETE FROM rift_pilot_pairs WHERE id=?').bind(data.id).run();
  return send({closed:true});
 }
 return send({error:'Unknown pairing action.'},400);
}


async function pilotCloudAction(data,db,now,request,send){
 if(typeof data.token!=='string'||!/^[a-f0-9]{64}$/.test(data.token))return send({error:'Cloud sign-in is unavailable on this device.'},403);
 const digest=async input=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input))),n=>n.toString(16).padStart(2,'0')).join('');
 const id=await digest('Rift cloud record '+data.token);
 if(data.op==='cloud-read'){
  const row=await db.prepare('SELECT envelope,rev FROM rift_pilot_cloud WHERE id=?').bind(id).first();
  return row?send(row):send({error:'No cloud save is linked to this device.'},404);
 }
 if(data.op==='cloud-delete'){
  const result=await db.prepare('DELETE FROM rift_pilot_cloud WHERE id=? AND rev=?').bind(id,data.rev).run();
  return result.meta?.changes===1?send({deleted:true}):send({error:'Cloud save changed. Load the latest revision first.'},409);
 }
 if(typeof data.envelope!=='string'||!/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,47000}$/.test(data.envelope))return send({error:'Invalid cloud save.'},400);
 if(data.op==='cloud-create'){
  const bucket=await digest('Rift vault quota '+Math.floor(now/86400000)+':'+(request.headers.get('cf-connecting-ip')??'unknown'));
  const row=await db.prepare('INSERT OR IGNORE INTO rift_pilot_cloud(id,envelope,rev,updated_ms,bucket) SELECT ?1,?2,1,?3,?4 WHERE (SELECT COUNT(*) FROM rift_pilot_cloud WHERE bucket=?4)<8').bind(id,data.envelope,now,bucket).run();
  return row.meta?.changes===1?send({rev:1},201):send({error:'Could not create a new cloud save. Try again later.'},429);
 }
 if(data.op==='cloud-save'&&Number.isSafeInteger(data.rev)&&data.rev>0){
  const row=await db.prepare('UPDATE rift_pilot_cloud SET envelope=?,rev=rev+1,updated_ms=? WHERE id=? AND rev=?').bind(data.envelope,now,id,data.rev).run();
  return row.meta?.changes===1?send({rev:data.rev+1}):send({error:'Another device has a newer save. Continue from it before saving here.'},409);
 }
 return send({error:'Invalid cloud action.'},400);
}

async function handlePilotTransfer(request,env){
 if(new URL(request.url).pathname!=='/api/pilot-transfer')return null;
 const send=(value,status=200)=>Response.json(value,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
 if(request.method!=='POST')return send({error:'Method not allowed.'},405);
 if(request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('sec-fetch-site')==='cross-site')return send({error:'Open this from the Rift Runner website.'},403);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')??''))return send({error:'Invalid request.'},415);
 try{
  const body=request.body?.getReader();if(!body)return send({error:'Missing request.'},400);
  const dec=new TextDecoder('utf-8',{fatal:true});let size=0,raw='';
  for(;;){const {done,value}=await body.read();if(done)break;size+=value.byteLength;if(size>50000){await body.cancel();return send({error:'Save is too large.'},413);}raw+=dec.decode(value,{stream:true});}
  let data;try{data=JSON.parse(raw+dec.decode());}catch{return send({error:'Invalid request.'},400);}
  if(typeof data?.op==='string'&&data.op.startsWith('cloud-'))return await pilotCloudAction(data,env.GALAXY_DB,Date.now(),request,send);
  if(typeof data?.op==='string'&&data.op.startsWith('pair-'))return await pilotPairAction(data,env.GALAXY_DB,Date.now(),request,send);
  if(!/^[a-f0-9]{64}$/.test(data?.id??''))return send({error:'Invalid request.'},400);
  const db=env.GALAXY_DB,now=Date.now();
  if(data.op==='read'){
   const row=await db.prepare('SELECT envelope FROM rift_pilot_transfers WHERE id=? AND expires_ms>?').bind(data.id,now).first();
   return row?send({envelope:row.envelope}):send({error:'Code not found or expired. Make a new code on the original device.'},404);
  }
  if(data.op!=='create'||typeof data.envelope!=='string'||!/^[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,47000}$/.test(data.envelope))return send({error:'Invalid encrypted save.'},400);
  const ip=request.headers.get('cf-connecting-ip')??'other',day=Math.floor(now/86400000);
  const bucket=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('pilot-transfer:'+day+':'+ip))),v=>v.toString(16).padStart(2,'0')).join('');
  const expires=now+86400000;
  const result=await db.prepare('INSERT OR IGNORE INTO rift_pilot_transfers (id,envelope,expires_ms,bucket) SELECT ?1,?2,?3,?4 WHERE (SELECT COUNT(*) FROM rift_pilot_transfers WHERE bucket=?4 AND expires_ms>?5)<8').bind(data.id,data.envelope,expires,bucket,now).run();
  return result.meta?.changes===1?send({expires},201):send({error:'Too many transfers. Try again later.'},429);
 }catch{return send({error:'Cloud save is temporarily unavailable.'},503);}
}

async function handleHoldLine(request,env){
 const url=new URL(request.url);
 if(url.pathname!=='/api/hold-line')return null;
 const send=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 const db=env.GALAXY_DB;
 try{
  if(request.method==='GET'){
   const {results}=await db.prepare('SELECT name, wave FROM rift_hold_line_scores ORDER BY wave DESC, recorded_ms ASC, id ASC LIMIT 25').all();
   return send({scores:results});
  }
  if(request.method!=='POST')return send({error:'Method not allowed.'},405);
  if(request.headers.get('origin')!==url.origin||request.headers.get('sec-fetch-site')==='cross-site')return send({error:'Open the leaderboard from the game.'},403);
  if(!/^application\/json(?:;|$)/i.test(request.headers.get('content-type')||''))return send({error:'Invalid request.'},415);
  const reader=request.body?.getReader();
  if(!reader)return send({error:'Missing score.'},400);
  let bytes=0,raw='',data;
  const dec=new TextDecoder('utf-8',{fatal:true});
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;
    if(bytes>1024){await reader.cancel();return send({error:'Score entry too large.'},413);}
    raw+=dec.decode(value,{stream:true});}
   data=JSON.parse(raw+dec.decode());
  }catch{return send({error:'Invalid score.'},400);}
  const name=typeof data?.name==='string'?data.name.trim().normalize('NFC'):'';
  if(!/^[a-f0-9]{48}$/.test(data?.id??'')||!Number.isSafeInteger(data.wave)||data.wave<1||data.wave>1e6)return send({error:'Invalid score.'},400);
  if(!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,19}$/u.test(name))return send({error:'Use 1–20 letters or numbers, with optional spaces, hyphens or underscores.'},400);
  const now=Date.now(),digest=async(value)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
  const [id,bucket]=await Promise.all([digest('hold-line-device:'+data.id),digest('hold-line-quota:'+Math.floor(now/86400000)+':'+(request.headers.get('cf-connecting-ip')||'other'))]);
  const entry=await db.prepare(`INSERT INTO rift_hold_line_scores(id,name,wave,recorded_ms,bucket)
   SELECT ?1,?2,?3,?4,?5 WHERE EXISTS(SELECT 1 FROM rift_hold_line_scores WHERE id=?1)
    OR (SELECT COUNT(*) FROM rift_hold_line_scores WHERE bucket=?5)<12
   ON CONFLICT(id) DO UPDATE SET name=excluded.name,wave=excluded.wave,recorded_ms=excluded.recorded_ms
   WHERE excluded.wave>rift_hold_line_scores.wave`).bind(id,name,data.wave,now,bucket).run();
  if(!entry.meta.changes&&!(await db.prepare('SELECT 1 AS ok FROM rift_hold_line_scores WHERE id=?').bind(id).first()))return send({error:'Posting limit reached for today.'},429);
  return send({saved:true});
 }catch{return send({error:'Leaderboard temporarily unavailable.'},503);}
}

export default {
 async fetch(request,env,ctx){return (await handleHoldLine(request,env))??(await handlePilotTransfer(request,env))??(await fleetSpaceHandler(request,env))??(await handleCarrierStats(request,env))??(await handleSharedFlight(request,env))??(await handleCrossBattle(request,env))??(await handleFighterParking(request,env))??(await handleMulticrew(request,env))??(await handleGalaxyCarrier(request,env,ctx))??(await handleBifrost(request,env,ctx))??serve(request);},
 async scheduled(event,env,ctx){
  ctx.waitUntil(env.GALAXY_DB.prepare("DELETE FROM rift_pilot_transfers WHERE expires_ms<=?").bind(Date.now()).run().catch(()=>{}));
  ctx.waitUntil(env.GALAXY_DB.prepare("DELETE FROM rift_pilot_pairs WHERE expires_ms<=?").bind(Date.now()).run().catch(()=>{}));
  await tickGalaxyPortOrders(env,event.scheduledTime,sharedRosterSummary);
  const [pegasus,bifrost]=await Promise.all([handleGalaxyCarrier(new Request('https://internal.invalid'+GALAXY_PATH),env,ctx),handleBifrost(new Request('https://internal.invalid'+BIFROST_PATH),env,ctx)]);
  const ports={};
  for(const [id,reply] of [[GALAXY_ID,pegasus],[BIFROST_ID,bifrost]])if(reply?.ok){const visit=(await reply.json()).resupply;if(visit)ports[id]=visit;}
  ctx.waitUntil(tickSharedFlightRoster(env,event.scheduledTime,ports));
  if(!pegasus?.ok||!bifrost?.ok)throw Error('Galaxy checkpoint unavailable');
 }
};
