'use strict';
(() => {
 const data=[
  ['home','Pegasus','Carrier position','E–04',563,476,null,'Your squadron’s home berth in the Outer Reach.'],
  ['serein','Serein','Ocean planet','C–02',228,-213,'ocean','Temperate seas surround a broken chain of emerald islands.'],
  ['talven','Talven','Rocky planet','D–03',545,500,'rust','Rust-colored uplands and long canyons mark this rocky world.'],
  ['marrow','Marrow','Ringed giant','F–03',851,158,'rings','Broad amber rings surround a banded gas giant.'],
  ['nacre','Nacre','Ice planet','H–02',1085,-562,'ice','Glacial shelves glow pale blue over an icebound surface.'],
  ['sable','Sable','Storm world','I–04',1280,611,'violet','Violet clouds hide the surface beneath restless storms.'],
  ['caldera','Caldera','Volcanic planet','G–05',848,871,'lava','A dark crust splits into glowing rivers of stone.'],
  ['brine','Brine','Ocean planet','C–06',303,755,'ocean','Shallow turquoise water covers most of this quiet world.'],
  ['tallow','Tallow','Rocky planet','K–03',1530,-152,'rust','Broad rust plains and steep crater walls dominate the horizon.'],
  ['vesper','Vesper','Ringed giant','N–02',1925,-472,'rings','One narrow arc of warm rings catches light from the sector’s edge.'],
  ['morren','Morren','Ice planet','M–06',1620,965,'ice','A remote, blue-white world with long glacial fissures.'],
  ['hearth','Hearth','Volcanic planet','I–09',1120,1470,'lava','Crimson seams trace the breaks in weathered volcanic rock.'],
  ['iren','Iren','Ocean planet','M–10',1660,1840,'ocean','Wide ocean basins echo the deep teal of the neighboring stars.'],
  ['hollow','Hollow','Rocky planet','O–09',2060,1200,'rust','A plain of low craters ends in a broken grey escarpment.'],
  ['nyx','Nyx','Storm world','Q–05',2160,480,'violet','Purple storms band the dayside of this distant world.'],
  ['kel','Kel','Ice planet','S–03',2455,-560,'ice','The eastern edge of the chart holds this pale frozen planet.'],
  ['crook','Crook','Ringed giant','R–11',2290,2250,'rings','A gold-rimmed giant at the southern limit of the mapped Reach.'],
  ['lyren','Lyren','Ringed ice giant','F–N6',595,-623,'azure-rings','An ice-blue giant with thin rings that glow where they cross its shadow.'],
  ['verdan','Verdan','Forest planet','U–02',2510,110,'forest','An emerald canopy covers the lowlands. Pale river deltas are visible from orbit.'],
  ['siroc','Siroc','Desert planet','F–S7',518,2380,'dune','Sunlit dune seas hide long channels cut into ancient rock.'],
  ['kiva','Kiva','Ice moon','P–N6',2120,-213,'ice-moon','A small ice moon threaded with bright faults. It travels outside Vesper’s rings.'],
  ['cinder','Cinder','Volcanic moon','T–S7',2550,1915,'cinder-moon','A dark moon with red-hot fractures, far out on Crook’s southern chart.'],
  ['ironwake','Ironwake','Planet-sized asteroid','L–S8',1450,2380,'iron-body','A lopsided iron-and-stone body large enough to appear beside planets on the chart. Its longest ridge is bright with exposed metal.']
 ].map(([id,name,type,code,x,y,art,copy])=>({id,name,type,code,x,y,art,copy}));
 data.push({id:'pirates',name:'Corsair Cluster',type:'Pirate signal',code:'C–10',x:365,y:1160,poi:true,
  copy:'An intermittent signal flickers among a cluster of derelicts. The crew can survey it as the carrier passes.',
  survey:'Survey complete: The derelicts conceal an abandoned pirate relay. A cold beacon still repeats the old call sign: Blackwake.'});
 data.push({id:'south-moon',name:'Uncharted Moon',type:'Uncharted moon',code:'E–15',x:805,y:1920,art:'chart-moon',big:true,
  copy:'A large, cratered moon in the far south. Its radio band is silent and its charts carry no name.'});
 const meridian={id:'meridian',name:'Meridian',type:'Resource planet',code:'Central Reach',x:1375,y:905,art:'resource-world',resourceWorld:true,
  copy:'The largest world in the Reach. Its mineral belts make it the sector’s main resource landmark. Meridian Resupply is one tile east.'};
 data.push(meridian);
 // Match the visible chart grid: one neighboring cell is 120 world units.
 const cell=120;
 for(const [id,dx,dy] of [['meridian',1,0],['lyren',1,0],['serein',0,1],['verdan',0,1],['siroc',1,0]]){
  const planet=data.find(w=>w.id===id);
  data.push({id:id+'-resupply',name:planet.name+' Resupply',type:'Resupply station',code:'Adjacent to '+planet.name,
   x:planet.x+dx*cell,y:planet.y+dy*cell,resupplyFor:id,
   copy:'Free carrier resupply. Stay docked at least five minutes to replace basic NPC pilots and Rift-3 reserves.'});
 }
 const frames={ocean:[0,0],lava:[50,0],rings:[100,0],ice:[0,100],violet:[50,100],rust:[100,100]};
 // Portrait cells are reused as atmospheric backdrops. Exclude nonplanet
 // signals, asteroids and moons; blank neighboring sectors remain blank.
 const flightArt=Object.freeze({forest:'ocean',dune:'rust','azure-rings':'ice','resource-world':'rust'});
 function nearPlanet(pos,priorId){
  if(pos?.sector!=='reach'||!Number.isFinite(pos.x)||!Number.isFinite(pos.y))return null;
  let closest=null;
  for(const world of data){
   const art=frames[world.art]?world.art:flightArt[world.art];
   if(!art)continue;
   const dx=world.x-pos.x,dy=world.y-pos.y,distance=Math.hypot(dx,dy);
   if(distance>390)continue;
   const score=distance-(world.id===priorId?40:0);
   if(!closest||score<closest.score)closest={world,frame:frames[art],dx,dy,distance,score};
  }
  return closest;
 }
 for(const world of data)Object.freeze(world);
 for(const cell of Object.values(frames))Object.freeze(cell);
 window.RiftGalaxyCatalog=Object.freeze({worlds:Object.freeze(data),frames:Object.freeze(frames),nearPlanet});
 const worker='https://rift-runner.gambizt3.workers.dev';
 const paths=new Map([['rift-carrier','/api/galaxy/carrier'],['bifrost','/api/galaxy/vessels/bifrost']]);
 const now=()=>window.performance.now();
 const destinations=new Set(['Rift Rendezvous','Corsair Cluster','Uncharted Moon','Uncharted Frontier']);
 const bifrostDestinations=new Set(['Uncharted Frontier','Frontier Survey Arc','Outer Reach Sweep']);
 const target=(name,id)=>name===undefined||data.some(p=>p.resupplyFor&&p.name===name)||(id==='bifrost'?bifrostDestinations:destinations).has(name);
 const sector=id=>id==='reach'||id==='frontier';
 const num=(value,lo,hi)=>Number.isFinite(value)&&value>=lo&&value<=hi;
 const epoch=n=>Number.isSafeInteger(n)&&n>=0;
 const xy=(x,y)=>num(x,0,2750)&&num(y,-850,2660);
 function validate(data,id='rift-carrier'){
  const ship=data?.carrier,legs=data?.trajectory;
  if(data?.version!==1||!paths.has(id)||!epoch(data.serverTime)||ship?.id!==id||!sector(ship.sector)||
    !xy(ship.x,ship.y)||!num(ship.heading,0,360)||!num(ship.speed,0,123)||
    !['holding','cruising'].includes(ship.phase)||!target(ship.destination,id)||typeof ship.corsairSurveyed!=='boolean'||!Array.isArray(legs)||legs.length<1||legs.length>100)return null;
  let previous=null;
  for(const p of legs){
   if(!p||!sector(p.sector)||!epoch(p.startAt)||!epoch(p.endAt)||(previous!==null&&p.startAt!==previous)||p.endAt<=p.startAt||
    !target(p.destination,id)||!num(p.rampMs,0,(p.endAt-p.startAt)/2)||!num(p.heading,0,360)||!xy(p.fromX,p.fromY)||!xy(p.toX,p.toY))return null;
   const legLength=Math.hypot(p.toX-p.fromX,p.toY-p.fromY),legTime=p.endAt-p.startAt-p.rampMs;
   if(!p.rampMs?legLength!==0:1000*legLength/legTime>123)return null;
   previous=p.endAt;
  }
  const active=legs.find(p=>p.startAt<=data.serverTime&&p.endAt>data.serverTime);
  if(!active||active.sector!==ship.sector)return null;
  const exact=at(active,data.serverTime,ship.corsairSurveyed,false,id);
  if(Math.hypot(exact.x-ship.x,exact.y-ship.y)>.001||Math.abs(exact.speed-ship.speed)>.001)return null;
  return data;
 }
 function at(p,serverTime,corsairSurveyed,stale,id){
  const len=p.endAt-p.startAt,r=p.rampMs,t=Math.max(0,Math.min(len,serverTime-p.startAt));
  const area=r===0?0:t<r?t*t/(2*r):t>len-r?len-r-(len-t)**2/(2*r):t-r/2;
  const fraction=r?area/(len-r):0,d=Math.hypot(p.toX-p.fromX,p.toY-p.fromY);
  return {id,sector:p.sector,x:p.fromX+(p.toX-p.fromX)*fraction,y:p.fromY+(p.toY-p.fromY)*fraction,
   heading:p.heading,destination:p.destination,next:r&&!stale?{x:p.toX,y:p.toY}:null,phase:stale?'stale':r&&d?(p.toX<=0||p.toX>=2750?'transit':'cruising'):'holding',
   speed:r&&!stale?1000*d*Math.min(1,t/r,(len-t)/r)/(len-r):0,corsairSurveyed};
 }
 function watch(id='rift-carrier'){
  const path=paths.get(id);if(!path)return null;
  const url=(window.location?.hostname==='rift-runner.boundlessghost16.chatgpt.site'?worker:'.')+path;
  let state=null,mark=0,anchor=0,failed=false,pending=null,timer=null,closed=false;
  function schedule(ms){
   window.clearTimeout(timer);
   if(!document.hidden&&!closed)timer=window.setTimeout(refresh,ms);
  }
  async function refresh(){
   if(document.hidden||pending||closed)return;
   const request=new AbortController(),started=now();
   pending=request;
   const timeout=window.setTimeout(()=>request.abort(),6500);
   try{
    const reply=await window.fetch(url,{cache:'no-store',credentials:'omit',signal:request.signal});
    if(!reply.ok)throw Error('Galaxy unavailable');
    const data=validate(await reply.json(),id);
    if(!data)throw Error('Invalid carrier snapshot');
    if(closed||document.hidden||pending!==request||state&&data.serverTime<state.serverTime)return;
    mark=now();
    anchor=data.serverTime+Math.min(1200,(mark-started)/2);
    state=data;failed=false;
   }catch{if(!document.hidden)failed=true;}
   finally{
    window.clearTimeout(timeout);
    if(pending===request)pending=null;
    if(!document.hidden)schedule(failed?5000:16000);
   }
  }
  function wake(){
   if(closed)return;
   if(document.hidden){window.clearTimeout(timer);return;}
   const age=now()-mark;
   if(!state||age>2500){window.clearTimeout(timer);refresh();}
   else if(!pending)schedule(Math.max(1000,16000-age));
  }
  document.addEventListener('visibilitychange',wake);
  window.addEventListener('pageshow',wake);
  refresh();
  return Object.freeze({
   close(){
    closed=true;window.clearTimeout(timer);pending?.abort();
    document.removeEventListener?.('visibilitychange',wake);
    window.removeEventListener?.('pageshow',wake);
   },
   sample(time=now()){
    if(!state)return {phase:failed?'unavailable':'connecting'};
    const t=anchor+Math.max(0,time-mark),legs=state.trajectory,tail=legs.at(-1);
    const leg=legs.find(p=>p.startAt<=t&&t<p.endAt);
    if(leg){
     const result=at(leg,t,state.carrier.corsairSurveyed,false,id),port=state.resupply;
     if(data.some(p=>p.resupplyFor&&p.id===port?.stationId)&&Number.isSafeInteger(port.readyAt)&&Number.isSafeInteger(port.departAt)&&t>=port.arrivedAt&&t<port.departAt)result.resupply={...port,secondsLeft:Math.max(0,Math.ceil((port.readyAt-t)/1000))};
     return result;
    }
    if(t>=tail.endAt)return at(tail,tail.endAt,state.carrier.corsairSurveyed,true,id);
    return state.carrier;
   }
  });
 }

 const GALAXY_ID='rift-carrier',BIFROST_ID='bifrost',GALAXY_W=2750,GALAXY_NORTH=-850,GALAXY_SOUTH=2660,GALAXY_CRUISE=76;
 const GALAXY_HOME={sector:'reach',x:563,y:476},GALAXY_CORSAIR={x:365,y:1160},GALAXY_MOON={x:805,y:1920};
 const GALAXY_DESTINATIONS={rendezvous:'Rift Rendezvous',corsair:'Corsair Cluster',moon:'Uncharted Moon',frontier:'Uncharted Frontier'};
 const galaxyClamp=(n,min,max)=>Math.min(max,Math.max(min,n));
 const soloTimeScale=5;
 function soloWorld(){
  if(soloWorld.value)return soloWorld.value;
  const fallback=()=>({version:1,epoch:Date.now(),seed:Math.floor(Math.random()*0x100000000)});
  let result=fallback();
  try{
   const storage=window.localStorage;
   let pilot=null;
   try{pilot=JSON.parse(storage.getItem('rift-runner.pilot-profile.v1'));}catch{}
   const generation=storage.getItem('rift-runner.character-generation.v1');
   const id=pilot?.version===2&&/^[a-f0-9]{32}$/.test(pilot.salt)?(generation||'pilot')+'.'+pilot.salt:'guest.'+(generation||'original');
   const key='rift-runner.solo-galaxy.v1.'+id;
   let saved=null;
   try{saved=JSON.parse(storage.getItem(key));}catch{}
   if(saved?.version===1&&epoch(saved.epoch)&&num(saved.seed,0,0xffffffff)&&Number.isInteger(saved.seed))result=saved;
   else storage.setItem(key,JSON.stringify(result));
  }catch{/* Storage off: still allow a private session. */}
  return soloWorld.value=result;
 }
 function soloElapsed(){return Math.max(0,Date.now()-soloWorld().epoch);}
 const BIFROST_HOME={sector:'reach',x:1700,y:-340};
function soloPlan(seed,id=GALAXY_ID){
 const bifrost=id===BIFROST_ID,start=bifrost?BIFROST_HOME:GALAXY_HOME;
 let state=seed>>>0,at=0,pos={...start},heading=0,surveyAt=0;
 const segments=[];
 const ports=data.filter(world=>world.resupplyFor);
 function resupply(trip){
  const port=ports[(trip+(bifrost?2:0))%ports.length];
  fly(port.x,port.y,port.name);
  hold(port.name,120000,port.id);
 }
 const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 function segment(x,y,dt,rampMs,destination,nextHeading=heading){
  segments.push({sector:pos.sector,fromX:pos.x,fromY:pos.y,toX:x,toY:y,startAt:at,endAt:at+dt,rampMs,heading:nextHeading,destination});
  at+=dt;heading=nextHeading;pos={sector:pos.sector,x,y};
 }
 function hold(destination,duration,stationId){
  segment(pos.x,pos.y,duration??(680+Math.floor(rand()*780)),0,destination);
  if(stationId)segments.at(-1).stationId=stationId;
 }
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
   resupply(trip);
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
  resupply(trip);
  fly(GALAXY_HOME.x,GALAXY_HOME.y,rendezvous);
 }
 return {duration:at,surveyAt,segments};
}
 const supplyStation=id=>data.find(w=>w.id===id&&w.resupplyFor);
 const supplySpeed=GALAXY_CRUISE/soloTimeScale;
 function planSupply(stationId,from,now=Date.now()){
  const port=supplyStation(stationId);
  if(!port||!from||!['reach','frontier'].includes(from.sector)||!Number.isFinite(from.x)||!Number.isFinite(from.y)||!Number.isSafeInteger(now))return null;
  const x=from.x+(from.sector==='frontier'?GALAXY_W:0),y=from.y,dist=Math.hypot(x-port.x,y-port.y);
  const duration=dist<1?0:Math.max(1000,Math.ceil(dist/supplySpeed*1000)+500);
  return {version:1,fromX:x,fromY:y,departAt:now,arrivesAt:now+duration};
 }
 function supplyVoyage(order,now=Date.now()){
  const nav=order?.voyage,port=supplyStation(order?.stationId);
  if(!port||nav?.version!==1||!Number.isFinite(nav.fromX)||!Number.isFinite(nav.fromY)||
   !Number.isSafeInteger(nav.departAt)||!Number.isSafeInteger(nav.arrivesAt)||nav.arrivesAt<nav.departAt)return null;
  const dur=nav.arrivesAt-nav.departAt,t=Math.max(0,Math.min(dur,now-nav.departAt)),r=Math.min(500,dur/2);
  const area=r===0?t:t<r?t*t/(2*r):t>dur-r?dur-r-(dur-t)**2/(2*r):t-r/2;
  const ratio=dur?area/(dur-r):1,dx=port.x-nav.fromX,dy=port.y-nav.fromY;
  const globalX=nav.fromX+dx*ratio,y=nav.fromY+dy*ratio,frontier=globalX>GALAXY_W,arrived=t>=dur;
  const speed=!arrived&&r?1000*Math.hypot(dx,dy)*Math.min(1,t/r,(dur-t)/r)/(dur-r):0;
  const crossing=frontier&&nav.fromX>GALAXY_W&&dx<0;
  return {arrived,seconds:Math.max(0,Math.ceil((nav.arrivesAt-now)/1000)),stationId:port.id,name:port.name,
   pose:{id:order.vessel===BIFROST_ID?BIFROST_ID:GALAXY_ID,sector:frontier?'frontier':'reach',x:frontier?globalX-GALAXY_W:globalX,y,heading:(450+Math.atan2(dy,dx)*180/Math.PI)%360,
   speed,phase:arrived?'holding':crossing?'transit':'cruising',destination:port.name,
   next:arrived?null:crossing?{x:0,y:nav.fromY+dy*(GALAXY_W-nav.fromX)/dx}:{x:port.x,y:port.y}}};
 }
 function watchSolo(id=GALAXY_ID){
  if(!paths.has(id))return null;
  const world=soloWorld(),plan=soloPlan((world.seed^(id===BIFROST_ID?0x4f3c:0x7531))>>>0,id);
  return Object.freeze({close(){},sample(){
   const age=soloElapsed()/soloTimeScale,local=age%plan.duration;
   const p=plan.segments.find(segment=>local<segment.endAt)??plan.segments[0];
   const result=at(p,local,age>=plan.surveyAt,false,id);
   result.speed/=soloTimeScale;
   if(p.stationId){
    const elapsed=(local-p.startAt)*soloTimeScale,arrivedAt=world.epoch+(Math.floor(age/plan.duration)*plan.duration+p.startAt)*soloTimeScale;
    result.resupply={stationId:p.stationId,arrivedAt,readyAt:arrivedAt+300000,departAt:arrivedAt+(p.endAt-p.startAt)*soloTimeScale,
     secondsLeft:Math.max(0,Math.ceil((300000-elapsed)/1000))};
   }
   const order=window.RiftMissions?.getSupply?.();
   if(id===(order?.vessel===BIFROST_ID?BIFROST_ID:GALAXY_ID)){
    const now=Date.now(),trip=supplyVoyage(order,now);
    if(trip&&!order.lodgedAt)return {...trip.pose,corsairSurveyed:result.corsairSurveyed,supplyVoyage:{stationId:trip.stationId,arrived:trip.arrived,seconds:trip.seconds}};
    if(trip&&order.lodgedAt&&now-order.lodgedAt<45000&&result.sector==='reach'){
     const a=galaxyClamp((now-order.lodgedAt)/45000,0,1),u=a*a*(3-2*a);
     return {...result,x:trip.pose.x+(result.x-trip.pose.x)*u,y:trip.pose.y+(result.y-trip.pose.y)*u};
    }
   }
   return result;
  }});
 }
 window.RiftGalaxyState=Object.freeze({watch:(id,options)=>options?.shared===true?watch(id):watchSolo(id),validate,elapsed:soloElapsed,planSupply,supplyVoyage});
 const maxRange=390,columns={reach:0,frontier:1};
 function distance(origin,target){
  const valid=p=>p&&Object.hasOwn(columns,p.sector)&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&!['stale','unavailable','connecting'].includes(p.phase);
  if(!valid(origin)||!valid(target))return null;
  return Math.hypot(target.x-origin.x+2750*(columns[target.sector]-columns[origin.sector]),target.y-origin.y);
 }
 window.RiftShortFlight=Object.freeze({distance,maxRange});
})();
