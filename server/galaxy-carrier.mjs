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
export {tickGalaxyPortOrders,galaxyReactivePortOrder,galaxyOrderedSample,galaxyPortSample,blackwakeWindow,galaxyBifrostSample,handleGalaxyCarrier,handleBifrost,BIFROST_PATH,BIFROST_ID,makeGalaxyCarrierHandler,galaxyPlan,galaxyPose,galaxySample,galaxySlowdownBoundary,GALAXY_SLOWDOWN_NOT_BEFORE_MS,GALAXY_PATH};
